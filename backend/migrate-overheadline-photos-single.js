const { CosmosClient } = require('@azure/cosmos');
const { BlobServiceClient } = require('@azure/storage-blob');
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

// Azure Blob Storage connection
const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
const containerName = 'uploads'; // Changed to a more standard name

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

// Function to check if a photo already exists in blob storage
async function checkPhotoExists(photoName) {
  try {
    const blobClient = blobContainerClient.getBlobClient(photoName);
    await blobClient.getProperties();
    return true;
  } catch (error) {
    return false;
  }
}

// Function to upload base64 photo to blob storage
async function uploadPhotoToBlob(photoName, base64Data) {
  try {
    // Remove data URL prefix if present
    let base64String = base64Data;
    if (base64Data.startsWith('data:image/')) {
      base64String = base64Data.split(',')[1];
    }

    // Convert base64 to buffer
    const buffer = Buffer.from(base64String, 'base64');
    
    // Create blob client
    const blockBlobClient = blobContainerClient.getBlockBlobClient(photoName);
    
    // Upload the blob using the correct method
    await blockBlobClient.uploadData(buffer, {
      blobHTTPHeaders: {
        blobContentType: 'image/jpeg'
      }
    });

    // Generate the blob URL
    const blobUrl = blockBlobClient.url;
    
    return blobUrl;
  } catch (error) {
    throw new Error(`Failed to upload photo ${photoName}: ${error.message}`);
  }
}

// Function to update record with blob URL instead of base64
async function updateRecordWithBlobUrl(recordId, photoIndex, blobUrl) {
  try {
    const { resource: record } = await container.item(recordId, recordId).read();
    
    if (record && record.photos && Array.isArray(record.photos)) {
      // Replace base64 with blob URL
      record.photos[photoIndex] = blobUrl;
      
      // Update the record
      await container.item(recordId, recordId).replace(record);
      return true;
    }
    return false;
  } catch (error) {
    throw new Error(`Failed to update record ${recordId}: ${error.message}`);
  }
}

// Function to count photos by type (single record approach)
async function countPhotosSingle() {
  console.log('📊 Counting photos by type (single record approach)...');
  
  try {
    let totalPhotos = 0;
    let base64Photos = 0;
    let blobPhotos = 0;
    let otherPhotos = 0;
    let processedRecords = 0;
    
    // Get just the IDs first
    const idQuery = 'SELECT c.id FROM c';
    const { resources: idRecords } = await container.items.query(idQuery).fetchAll();
    
    console.log(`📋 Found ${idRecords.length} records to process`);
    
    for (const idRecord of idRecords) {
      try {
        processedRecords++;
        
        if (processedRecords % 10 === 0) {
          console.log(`📊 Processed ${processedRecords}/${idRecords.length} records...`);
        }
        
        // Read the full record one at a time
        const { resource: record } = await container.item(idRecord.id, idRecord.id).read();
        
        if (record && record.photos && Array.isArray(record.photos)) {
          totalPhotos += record.photos.length;
          
          for (const photo of record.photos) {
            if (typeof photo === 'string') {
              if (photo.startsWith('data:image/')) {
                base64Photos++;
              } else if (photo.startsWith('http://') || photo.startsWith('https://')) {
                blobPhotos++;
              } else {
                otherPhotos++;
              }
            } else {
              otherPhotos++;
            }
          }
        }
        
        // Small delay between records
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (recordError) {
        console.error(`  ❌ Error processing record ${idRecord.id}: ${recordError.message}`);
      }
    }
    
    console.log(`📊 Photo Count Summary:`);
    console.log(`   Total photos: ${totalPhotos}`);
    console.log(`   Base64 photos: ${base64Photos}`);
    console.log(`   Blob URL photos: ${blobPhotos}`);
    console.log(`   Other photos: ${otherPhotos}`);
    console.log(`   Total records processed: ${processedRecords}`);
    
  } catch (error) {
    console.error('❌ Error counting photos:', error.message);
  }
}

// Function to migrate photos (single record approach)
async function migratePhotosSingle() {
  console.log('🔄 Starting overhead line inspection photo migration (single record approach)...');
  
  try {
    // Ensure blob container exists
    await ensureBlobContainerExists();
    
    // Get just the IDs first
    const idQuery = 'SELECT c.id FROM c';
    const { resources: idRecords } = await container.items.query(idQuery).fetchAll();
    
    console.log(`📊 Found ${idRecords.length} records to process`);
    
    let totalProcessed = 0;
    let totalMigrated = 0;
    let totalErrors = 0;
    
    for (const idRecord of idRecords) {
      try {
        totalProcessed++;
        
        if (totalProcessed % 10 === 0) {
          console.log(`📊 Progress: ${totalProcessed}/${idRecords.length} records processed`);
        }
        
        console.log(`  📄 Processing record: ${idRecord.id}`);
        
        // Read the full record one at a time
        const { resource: record } = await container.item(idRecord.id, idRecord.id).read();
        
        if (!record || !record.photos || !Array.isArray(record.photos) || record.photos.length === 0) {
          console.log(`    ⏭️  No photos found in record ${idRecord.id}`);
          continue;
        }
        
        console.log(`    📸 Found ${record.photos.length} photos in record ${idRecord.id}`);
        
        // Process each photo in the record
        for (let photoIndex = 0; photoIndex < record.photos.length; photoIndex++) {
          const photo = record.photos[photoIndex];
          
          // Skip if already a URL
          if (typeof photo === 'string' && (photo.startsWith('http://') || photo.startsWith('https://'))) {
            console.log(`      ⏭️  Photo ${photoIndex + 1} already a URL, skipping`);
            continue;
          }
          
          // Skip if not base64
          if (typeof photo !== 'string' || !photo.startsWith('data:image/')) {
            console.log(`      ⏭️  Photo ${photoIndex + 1} not base64, skipping`);
            continue;
          }
          
          try {
            // Generate unique photo name
            const timestamp = Date.now();
            const randomSuffix = Math.random().toString(36).substring(2, 8);
            const photoName = `overhead-inspections/${idRecord.id}/${photoIndex}_${timestamp}_${randomSuffix}.jpg`;
            
            // Check if photo already exists in blob storage
            const blobExists = await checkPhotoExists(photoName);
            if (blobExists) {
              console.log(`      ⏭️  Photo ${photoName} already exists in blob storage, skipping`);
              continue;
            }
            
            // Upload to blob storage
            console.log(`      📤 Uploading photo ${photoIndex + 1} to blob storage...`);
            const blobUrl = await uploadPhotoToBlob(photoName, photo);
            
            // Update record with blob URL
            await updateRecordWithBlobUrl(idRecord.id, photoIndex, blobUrl);
            
            console.log(`      ✅ Successfully migrated photo ${photoIndex + 1} to: ${blobUrl}`);
            totalMigrated++;
            
          } catch (photoError) {
            console.error(`      ❌ Error migrating photo ${photoIndex + 1}: ${photoError.message}`);
            totalErrors++;
          }
        }
        
      } catch (recordError) {
        console.error(`  ❌ Error processing record ${idRecord.id}: ${recordError.message}`);
        totalErrors++;
      }
      
      // Small delay between records to avoid overwhelming the system
      if (totalProcessed % 5 === 0) {
        console.log('⏳ Taking a short break...');
        await new Promise(resolve => setTimeout(resolve, 2000));
      } else {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    
    // Final summary
    console.log('\n🎯 Photo Migration Summary');
    console.log('============================');
    console.log(`📊 Total records processed: ${totalProcessed}`);
    console.log(`📸 Total photos migrated: ${totalMigrated}`);
    console.log(`❌ Total errors: ${totalErrors}`);
    
    if (totalMigrated > 0) {
      console.log('\n🎉 Photo migration completed successfully!');
      console.log('Your application can now use blob URLs instead of base64 data.');
    } else {
      console.log('\n⚠️  No photos were migrated. Check the logs above for details.');
    }
    
  } catch (error) {
    console.error('❌ Photo migration failed:', error.message);
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'migrate':
        await migratePhotosSingle();
        break;
      case 'count':
        await countPhotosSingle();
        break;
      default:
        console.log('Overhead Line Inspection Photo Migration Tool (Single Record)');
        console.log('\nUsage:');
        console.log('  node migrate-overheadline-photos-single.js migrate  - Migrate photos');
        console.log('  node migrate-overheadline-photos-single.js count    - Count photos by type');
        console.log('\nWhat this tool does:');
        console.log('  🔄 Migrates base64 photos from overheadLineInspections to Azure Blob Storage');
        console.log('  📸 Converts base64 data to blob URLs for better performance');
        console.log('  ✅ Updates records to use blob URLs instead of base64');
        console.log('  📄 Processes one record at a time to avoid memory/timeout issues');
        console.log('  ⏳ Includes progress tracking and delays between records');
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
  migratePhotosSingle,
  countPhotosSingle
};
