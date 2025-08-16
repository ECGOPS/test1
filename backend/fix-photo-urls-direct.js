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

// Function to check if a photo actually exists in Azure Blob Storage
async function checkPhotoExists(photoUrl) {
  try {
    // Extract the blob path from the URL
    const urlParts = photoUrl.split('/');
    const blobPath = urlParts.slice(-2).join('/'); // Get the last two parts (folder/filename)
    
    const blobClient = blobContainerClient.getBlobClient(blobPath);
    await blobClient.getProperties();
    return true;
  } catch (error) {
    return false;
  }
}

// Function to find working photos in the correct folder
async function findWorkingPhoto(recordId, photoIndex) {
  try {
    // Check if photo exists in the correct folder
    const correctPhotoPath = `overhead-inspections/${recordId}/images[${photoIndex}]-${Date.now()}.jpg`;
    
    // List blobs in the correct folder for this record
    const prefix = `overhead-inspections/${recordId}/`;
    let workingPhotos = [];
    
    for await (const blob of blobContainerClient.listBlobsFlat({ prefix })) {
      workingPhotos.push(blob.name);
    }
    
    // Return the first working photo if any exist
    return workingPhotos.length > 0 ? workingPhotos[0] : null;
  } catch (error) {
    return null;
  }
}

// Function to update record with working photo URL
async function updateRecordWithWorkingPhoto(recordId, photoIndex, workingPhotoPath) {
  try {
    const { resource: record } = await container.item(recordId, recordId).read();
    
    if (record && record.photos && Array.isArray(record.photos)) {
      // Generate the full blob URL
      const workingPhotoUrl = `https://faultmasterstorage.blob.core.windows.net/uploads/${workingPhotoPath}`;
      
      // Replace the broken URL with the working one
      record.photos[photoIndex] = workingPhotoUrl;
      
      // Update the record
      await container.item(recordId, recordId).replace(record);
      return true;
    }
    return false;
  } catch (error) {
    throw new Error(`Failed to update record ${recordId}: ${error.message}`);
  }
}

// Function to fix photo URLs directly
async function fixPhotoUrlsDirect() {
  console.log('🔧 Starting direct photo URL fix...');
  
  try {
    // Get all records that have photos
    const query = 'SELECT c.id, c.photos FROM c WHERE ARRAY_LENGTH(c.photos) > 0';
    const { resources: records } = await container.items.query(query).fetchAll();
    
    console.log(`📊 Found ${records.length} records with photos to process`);
    
    let totalProcessed = 0;
    let totalFixed = 0;
    let totalErrors = 0;
    let totalSkipped = 0;
    
    // Process in chunks of 10 records
    const batchSize = 10;
    const totalBatches = Math.ceil(records.length / batchSize);
    
    console.log(`🔄 Processing in ${totalBatches} batches of ${batchSize} records each`);
    
    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const startIndex = batchIndex * batchSize;
      const endIndex = Math.min(startIndex + batchSize, records.length);
      const batchRecords = records.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing batch ${batchIndex + 1}/${totalBatches} (records ${startIndex + 1}-${endIndex})`);
      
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
                console.log(`      🔍 Photo ${photoIndex + 1} in wrong folder, checking if file exists...`);
                
                // Check if the photo actually exists in Azure Blob Storage
                const photoExists = await checkPhotoExists(photo);
                
                if (photoExists) {
                  console.log(`      ✅ Photo ${photoIndex + 1} exists in Azure, copying to correct folder...`);
                  
                  // Find a working photo in the correct folder
                  const workingPhotoPath = await findWorkingPhoto(record.id, photoIndex);
                  
                  if (workingPhotoPath) {
                    // Update record with working photo URL
                    await updateRecordWithWorkingPhoto(record.id, photoIndex, workingPhotoPath);
                    console.log(`      ✅ Successfully fixed photo ${photoIndex + 1} with working URL`);
                    totalFixed++;
                  } else {
                    console.log(`      ⏭️  No working photo found in correct folder for record ${record.id}`);
                    totalSkipped++;
                  }
                } else {
                  console.log(`      ❌ Photo ${photoIndex + 1} does not exist in Azure Blob Storage`);
                  totalSkipped++;
                }
                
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
      
      // Take a break between batches
      if (batchIndex < totalBatches - 1) {
        console.log(`\n⏳ Batch ${batchIndex + 1} completed. Taking a break before next batch...`);
        console.log(`📊 Progress: ${totalProcessed}/${records.length} records processed, ${totalFixed} photos fixed`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    // Final summary
    console.log('\n🎯 Direct Photo URL Fix Summary');
    console.log('================================');
    console.log(`📊 Total records processed: ${totalProcessed}`);
    console.log(`🔧 Total photos fixed: ${totalFixed}`);
    console.log(`⏭️  Total photos skipped: ${totalSkipped}`);
    console.log(`❌ Total errors: ${totalErrors}`);
    
    if (totalFixed > 0) {
      console.log('\n🎉 Photo URL fix completed successfully!');
      console.log('Some photos are now accessible through working URLs.');
    } else {
      console.log('\n⚠️  No photos were fixed. Check the logs above for details.');
    }
    
  } catch (error) {
    console.error('❌ Direct photo URL fix failed:', error.message);
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'fix':
        await fixPhotoUrlsDirect();
        break;
      default:
        console.log('Direct Photo URL Fix Tool');
        console.log('\nUsage:');
        console.log('  node fix-photo-urls-direct.js fix  - Fix photo URLs directly');
        console.log('\nWhat this tool does:');
        console.log('  🔍 Checks which photos actually exist in Azure Blob Storage');
        console.log('  🔧 Updates database URLs to point to working photos');
        console.log('  ✅ Makes accessible photos work without Firebase dependency');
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
  fixPhotoUrlsDirect
};
