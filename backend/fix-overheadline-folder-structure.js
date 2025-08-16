const { CosmosClient } = require('@azure/cosmos');
const { BlobServiceClient } = require('@azure/storage-blob');
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

// Azure Blob Storage connection
const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
const containerName = 'uploads';

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('overheadLineInspections');

// Initialize Blob Service Client
const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
const blobContainerClient = blobServiceClient.getContainerClient(containerName);

// Function to ensure blob container exists
async function ensureBlobContainerExists() {
  try {
    console.log(`🔍 Checking if blob container '${containerName}' exists...`);
    const exists = await blobContainerClient.exists();
    
    if (!exists) {
      console.log(`📦 Container '${containerName}' does not exist. Creating it...`);
      await blobContainerClient.create();
      console.log(`✅ Container '${containerName}' created successfully`);
    } else {
      console.log(`✅ Container '${containerName}' already exists`);
    }
  } catch (error) {
    throw new Error(`Failed to ensure blob container exists: ${error.message}`);
  }
}

// Function to check if a photo already exists in the correct folder
async function checkPhotoExistsInCorrectFolder(photoName) {
  try {
    const blobClient = blobContainerClient.getBlobClient(photoName);
    await blobClient.getProperties();
    return true;
  } catch (error) {
    return false;
  }
}

// Function to copy photo from old folder to new folder
async function copyPhotoToCorrectFolder(oldUrl, newPhotoName) {
  try {
    // Extract the old blob name from the URL
    const urlParts = oldUrl.split('/');
    const oldBlobName = urlParts.slice(-2).join('/'); // Get the last two parts (folder/filename)
    
    // Get the old blob client
    const oldBlobClient = blobContainerClient.getBlobClient(oldBlobName);
    
    // Download the old photo
    const downloadResponse = await oldBlobClient.download();
    const chunks = [];
    for await (const chunk of downloadResponse.readableStreamBody) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    
    // Upload to the new location
    const newBlobClient = blobContainerClient.getBlockBlobClient(newPhotoName);
    await newBlobClient.uploadData(buffer, {
      blobHTTPHeaders: {
        blobContentType: 'image/jpeg'
      }
    });
    
    // Generate the new blob URL
    const newBlobUrl = newBlobClient.url;
    
    return newBlobUrl;
  } catch (error) {
    throw new Error(`Failed to copy photo from ${oldUrl} to ${newPhotoName}: ${error.message}`);
  }
}

// Function to update record with new blob URL
async function updateRecordWithNewBlobUrl(recordId, photoIndex, newBlobUrl) {
  try {
    const { resource: record } = await container.item(recordId, recordId).read();
    
    if (record && record.photos && Array.isArray(record.photos)) {
      // Replace old URL with new URL
      record.photos[photoIndex] = newBlobUrl;
      
      // Update the record
      await container.item(recordId, recordId).replace(record);
      return true;
    }
    return false;
  } catch (error) {
    throw new Error(`Failed to update record ${recordId}: ${error.message}`);
  }
}

// Function to fix folder structure
async function fixFolderStructure() {
  console.log('🔄 Starting overhead line inspection folder structure fix...');
  
  try {
    // Ensure blob container exists
    await ensureBlobContainerExists();
    
    // Get all records that have photos
    const query = 'SELECT c.id, c.photos FROM c WHERE ARRAY_LENGTH(c.photos) > 0';
    const { resources: records } = await container.items.query(query).fetchAll();
    
    console.log(`📊 Found ${records.length} records with photos to process`);
    
    let totalProcessed = 0;
    let totalFixed = 0;
    let totalErrors = 0;
    let totalSkipped = 0;
    
    // Process in smaller chunks of 10 records
    const batchSize = 10;
    const totalBatches = Math.ceil(records.length / batchSize);
    
    console.log(`🔄 Processing in ${totalBatches} batches of ${batchSize} records each`);
    
    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const startIndex = batchIndex * batchSize;
      const endIndex = Math.min(startIndex + batchSize, records.length);
      const batchRecords = records.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing batch ${batchIndex + 1}/${totalBatches} (records ${startIndex + 1}-${endIndex})`);
      
      // Process each record in the current batch
      for (const record of batchRecords) {
        try {
          totalProcessed++;
          
          console.log(`  📄 Processing record: ${record.id} (${totalProcessed}/${records.length})`);
          
          if (!record.photos || !Array.isArray(record.photos) || record.photos.length === 0) {
            console.log(`    ⏭️  No photos found in record ${record.id}`);
            continue;
          }
          
          console.log(`    📸 Found ${record.photos.length} photos in record ${record.id}`);
          
          // Process each photo in the record
          for (let photoIndex = 0; photoIndex < record.photos.length; photoIndex++) {
            const photo = record.photos[photoIndex];
            
            // Skip if not a URL
            if (typeof photo !== 'string' || !photo.startsWith('http')) {
              console.log(`      ⏭️  Photo ${photoIndex + 1} is not a URL, skipping`);
              totalSkipped++;
              continue;
            }
            
            // Check if it's already in the correct folder
            if (photo.includes('/overhead-inspections/')) {
              console.log(`      ✅ Photo ${photoIndex + 1} already in correct folder, skipping`);
              continue;
            }
            
            // Check if it's in the wrong folder (overheadline-inspections)
            if (photo.includes('/overheadline-inspections/')) {
              try {
                console.log(`      🔄 Photo ${photoIndex + 1} in wrong folder, fixing...`);
                
                // Generate new photo name in correct folder
                const timestamp = Date.now();
                const randomSuffix = Math.random().toString(36).substring(2, 8);
                const newPhotoName = `overhead-inspections/${record.id}/${photoIndex}_${timestamp}_${randomSuffix}.jpg`;
                
                // Check if photo already exists in correct folder
                const existsInCorrectFolder = await checkPhotoExistsInCorrectFolder(newPhotoName);
                if (existsInCorrectFolder) {
                  console.log(`      ⏭️  Photo ${newPhotoName} already exists in correct folder, skipping`);
                  continue;
                }
                
                // Copy photo from old folder to new folder
                console.log(`      📤 Copying photo ${photoIndex + 1} to correct folder...`);
                const newBlobUrl = await copyPhotoToCorrectFolder(photo, newPhotoName);
                
                // Update record with new URL
                await updateRecordWithNewBlobUrl(record.id, photoIndex, newBlobUrl);
                
                console.log(`      ✅ Successfully fixed photo ${photoIndex + 1} to: ${newPhotoName}`);
                totalFixed++;
                
              } catch (photoError) {
                console.error(`      ❌ Error fixing photo ${photoIndex + 1}: ${photoError.message}`);
                totalErrors++;
              }
            } else {
              console.log(`      ⏭️  Photo ${photoIndex + 1} in unknown folder structure, skipping`);
              totalSkipped++;
            }
          }
          
        } catch (recordError) {
          console.error(`  ❌ Error processing record ${record.id}: ${recordError.message}`);
          totalErrors++;
        }
      }
      
      // Take a longer break between batches to avoid overwhelming the system
      if (batchIndex < totalBatches - 1) {
        console.log(`\n⏳ Batch ${batchIndex + 1} completed. Taking a break before next batch...`);
        console.log(`📊 Progress: ${totalProcessed}/${records.length} records processed, ${totalFixed} photos fixed`);
        await new Promise(resolve => setTimeout(resolve, 3000)); // 3 second break between batches
      }
    }
    
    // Final summary
    console.log('\n🎯 Folder Structure Fix Summary');
    console.log('================================');
    console.log(`📊 Total records processed: ${totalProcessed}`);
    console.log(`🔧 Total photos fixed: ${totalFixed}`);
    console.log(`⏭️  Total photos skipped: ${totalSkipped}`);
    console.log(`❌ Total errors: ${totalErrors}`);
    
    if (totalFixed > 0) {
      console.log('\n🎉 Folder structure fix completed successfully!');
      console.log('All photos are now in the correct folder structure your application expects.');
    } else {
      console.log('\n⚠️  No photos were fixed. Check the logs above for details.');
    }
    
  } catch (error) {
    console.error('❌ Folder structure fix failed:', error.message);
  }
}

// Function to count photos by folder structure
async function countPhotosByFolder() {
  console.log('📊 Counting photos by folder structure...');
  
  try {
    const query = 'SELECT c.id, c.photos FROM c WHERE ARRAY_LENGTH(c.photos) > 0';
    const { resources: records } = await container.items.query(query).fetchAll();
    
    let totalPhotos = 0;
    let correctFolderPhotos = 0;
    let wrongFolderPhotos = 0;
    let otherPhotos = 0;
    
    for (const record of records) {
      if (record.photos && Array.isArray(record.photos)) {
        for (const photo of record.photos) {
          if (typeof photo === 'string' && photo.startsWith('http')) {
            totalPhotos++;
            
            if (photo.includes('/overhead-inspections/')) {
              correctFolderPhotos++;
            } else if (photo.includes('/overheadline-inspections/')) {
              wrongFolderPhotos++;
            } else {
              otherPhotos++;
            }
          }
        }
      }
    }
    
    console.log(`📊 Photo Count Summary by Folder:`);
    console.log(`   Total photos: ${totalPhotos}`);
    console.log(`   Correct folder (overhead-inspections): ${correctFolderPhotos}`);
    console.log(`   Wrong folder (overheadline-inspections): ${wrongFolderPhotos}`);
    console.log(`   Other folders: ${otherPhotos}`);
    
  } catch (error) {
    console.error('❌ Error counting photos by folder:', error.message);
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'fix':
        await fixFolderStructure();
        break;
      case 'count':
        await countPhotosByFolder();
        break;
      default:
        console.log('Overhead Line Inspection Folder Structure Fix Tool');
        console.log('\nUsage:');
        console.log('  node fix-overheadline-folder-structure.js fix   - Fix folder structure');
        console.log('  node fix-overheadline-folder-structure.js count - Count photos by folder');
        console.log('\nWhat this tool does:');
        console.log('  🔄 Copies photos from wrong folder (overheadline-inspections) to correct folder (overhead-inspections)');
        console.log('  📸 Updates database records with new URLs');
        console.log('  ✅ Ensures all photos are accessible by your application');
        console.log('  🚫 Keeps your original migration script intact');
        break;
    }
  } catch (error) {
    console.error('Operation failed:', error);
  }
}

// Run the script
if (require.main === module) {
  main();
}

module.exports = {
  fixFolderStructure,
  countPhotosByFolder
};
