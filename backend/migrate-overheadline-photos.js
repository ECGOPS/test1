const { CosmosClient } = require('@azure/cosmos');
const { BlobServiceClient } = require('@azure/storage-blob');
const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs').promises;
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

// Azure Blob Storage connection
const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
const containerName = 'overheadline-photos';

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('overheadLineInspections');

// Initialize Blob Service Client
const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
const blobContainerClient = blobServiceClient.getContainerClient(containerName);

// Firebase project configuration
const FIREBASE_PROJECT_ID = 'omss-30595';

// Initialize Firebase Admin SDK
function initializeFirebase() {
  try {
    // Check if Firebase is already initialized
    if (admin.apps.length > 0) {
      console.log('Firebase already initialized');
      return admin.app();
    }

    // Try to initialize with service account file from root folder
    try {
      const serviceAccount = require('../service-account.json');
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: FIREBASE_PROJECT_ID
      });
      console.log(`Firebase initialized with service account file for project: ${FIREBASE_PROJECT_ID}`);
      return admin.app();
    } catch (fileError) {
      console.log('Service account file not found in root folder');
      throw new Error('Service account file not found');
    }
  } catch (error) {
    console.error('Error initializing Firebase:', error.message);
    throw error;
  }
}

// Function to get current overhead line inspections count
async function getCurrentOverheadLineCount() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    return resources.length;
  } catch (error) {
    console.error('Error getting current overhead line count:', error.message);
    return 0;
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

// Function to check if a photo exists in the upload folder
async function checkPhotoInUploadFolder(photoName) {
  try {
    const uploadPath = path.join(__dirname, '..', 'public', 'upload', photoName);
    await fs.access(uploadPath);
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
    const blobClient = blobContainerClient.getBlobClient(photoName);
    
    // Upload the blob
    await blobClient.upload(buffer, buffer.length, {
      blobHTTPHeaders: {
        blobContentType: 'image/jpeg' // Default to JPEG, can be enhanced to detect actual type
      }
    });

    // Generate the blob URL
    const blobUrl = blobClient.url;
    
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

// Function to migrate photos from base64 to blob storage
async function migratePhotos() {
  console.log('🔄 Starting overhead line inspection photo migration...');
  
  try {
    // Get current count
    const currentCount = await getCurrentOverheadLineCount();
    console.log(`📊 Current overhead line inspections in Cosmos DB: ${currentCount}`);
    
    if (currentCount === 0) {
      console.log('⚠️  No overhead line inspection records found');
      return;
    }

    // Process records in batches to handle large datasets
    const batchSize = 5; // Small batch size for photo processing
    let processedCount = 0;
    let successCount = 0;
    let errorCount = 0;
    let skippedCount = 0;
    let totalPhotosProcessed = 0;
    
    console.log(`🔄 Processing ${currentCount} records in batches of ${batchSize}...`);
    
    // Get all records
    const { resources: allRecords } = await container.items.readAll().fetchAll();
    
    // Process in batches
    for (let i = 0; i < allRecords.length; i += batchSize) {
      const batch = allRecords.slice(i, i + batchSize);
      console.log(`\n📥 Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(allRecords.length / batchSize)}...`);
      
      for (const record of batch) {
        try {
          console.log(`  📄 Processing record: ${record.id}`);
          
          if (!record.photos || !Array.isArray(record.photos) || record.photos.length === 0) {
            console.log(`    ⏭️  No photos found in record ${record.id}`);
            continue;
          }
          
          console.log(`    📸 Found ${record.photos.length} photos in record ${record.id}`);
          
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
            
            // Generate unique photo name
            const timestamp = Date.now();
            const randomSuffix = Math.random().toString(36).substring(2, 8);
            const photoName = `overheadline_${record.id}_${photoIndex}_${timestamp}_${randomSuffix}.jpg`;
            
            // Check if photo already exists in blob storage
            const blobExists = await checkPhotoExists(photoName);
            if (blobExists) {
              console.log(`      ⏭️  Photo ${photoName} already exists in blob storage, skipping`);
              continue;
            }
            
            // Check if photo exists in upload folder
            const uploadExists = await checkPhotoInUploadFolder(photoName);
            if (uploadExists) {
              console.log(`      ⏭️  Photo ${photoName} already exists in upload folder, skipping`);
              continue;
            }
            
            try {
              // Upload to blob storage
              console.log(`      📤 Uploading photo ${photoIndex + 1} to blob storage...`);
              const blobUrl = await uploadPhotoToBlob(photoName, photo);
              
              // Update record with blob URL
              await updateRecordWithBlobUrl(record.id, photoIndex, blobUrl);
              
              console.log(`      ✅ Successfully migrated photo ${photoIndex + 1} to: ${blobUrl}`);
              successCount++;
              totalPhotosProcessed++;
              
            } catch (photoError) {
              console.error(`      ❌ Error migrating photo ${photoIndex + 1}: ${photoError.message}`);
              errorCount++;
            }
          }
          
          processedCount++;
          
        } catch (recordError) {
          console.error(`  ❌ Error processing record ${record.id}: ${recordError.message}`);
          errorCount++;
        }
      }
      
      // Small delay between batches
      if (i + batchSize < allRecords.length) {
        console.log('⏳ Waiting 1 second before next batch...');
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    // Final summary
    console.log('\n🎯 Photo Migration Summary');
    console.log('============================');
    console.log(`📊 Records processed: ${processedCount}/${currentCount}`);
    console.log(`📸 Total photos processed: ${totalPhotosProcessed}`);
    console.log(`✅ Successfully migrated: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log(`⏭️  Skipped: ${skippedCount}`);
    
    if (successCount > 0) {
      console.log('\n🎉 Photo migration completed successfully!');
      console.log('Your application can now use blob URLs instead of base64 data.');
    } else {
      console.log('\n⚠️  No photos were migrated. Check the logs above for details.');
    }
    
  } catch (error) {
    console.error('❌ Photo migration failed:', error.message);
  }
}

// Function to resume photo migration from where it left off
async function resumePhotoMigration() {
  console.log('🔄 Starting overhead line inspection photo migration resume...');
  
  try {
    // Get current count
    const currentCount = await getCurrentOverheadLineCount();
    console.log(`📊 Current overhead line inspections in Cosmos DB: ${currentCount}`);
    
    if (currentCount === 0) {
      console.log('⚠️  No overhead line inspection records found');
      return;
    }

    // Process records in batches to handle large datasets
    const batchSize = 5; // Small batch size for photo processing
    let processedCount = 0;
    let successCount = 0;
    let errorCount = 0;
    let skippedCount = 0;
    let totalPhotosProcessed = 0;
    
    console.log(`🔄 Processing ${currentCount} records in batches of ${batchSize}...`);
    
    // Get all records
    const { resources: allRecords } = await container.items.readAll().fetchAll();
    
    // Process in batches
    for (let i = 0; i < allRecords.length; i += batchSize) {
      const batch = allRecords.slice(i, i + batchSize);
      console.log(`\n📥 Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(allRecords.length / batchSize)}...`);
      
      for (const record of batch) {
        try {
          console.log(`  📄 Processing record: ${record.id}`);
          
          if (!record.photos || !Array.isArray(record.photos) || record.photos.length === 0) {
            console.log(`    ⏭️  No photos found in record ${record.id}`);
            continue;
          }
          
          console.log(`    📸 Found ${record.photos.length} photos in record ${record.id}`);
          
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
            
            // Generate unique photo name
            const timestamp = Date.now();
            const randomSuffix = Math.random().toString(36).substring(2, 8);
            const photoName = `overheadline_${record.id}_${photoIndex}_${timestamp}_${randomSuffix}.jpg`;
            
            // Check if photo already exists in blob storage
            const blobExists = await checkPhotoExists(photoName);
            if (blobExists) {
              console.log(`      ⏭️  Photo ${photoName} already exists in blob storage, skipping`);
              continue;
            }
            
            // Check if photo exists in upload folder
            const uploadExists = await checkPhotoInUploadFolder(photoName);
            if (uploadExists) {
              console.log(`      ⏭️  Photo ${photoName} already exists in upload folder, skipping`);
              continue;
            }
            
            try {
              // Upload to blob storage
              console.log(`      📤 Uploading photo ${photoIndex + 1} to blob storage...`);
              const blobUrl = await uploadPhotoToBlob(photoName, photo);
              
              // Update record with blob URL
              await updateRecordWithBlobUrl(record.id, photoIndex, blobUrl);
              
              console.log(`      ✅ Successfully migrated photo ${photoIndex + 1} to: ${blobUrl}`);
              successCount++;
              totalPhotosProcessed++;
              
            } catch (photoError) {
              console.error(`      ❌ Error migrating photo ${photoIndex + 1}: ${photoError.message}`);
              errorCount++;
            }
          }
          
          processedCount++;
          
        } catch (recordError) {
          console.error(`  ❌ Error processing record ${record.id}: ${recordError.message}`);
          errorCount++;
        }
      }
      
      // Small delay between batches
      if (i + batchSize < allRecords.length) {
        console.log('⏳ Waiting 1 second before next batch...');
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    // Final summary
    console.log('\n🎯 Photo Migration Resume Summary');
    console.log('====================================');
    console.log(`📊 Records processed: ${processedCount}/${currentCount}`);
    console.log(`📸 Total photos processed: ${totalPhotosProcessed}`);
    console.log(`✅ Successfully migrated: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log(`⏭️  Skipped: ${skippedCount}`);
    
    if (successCount > 0) {
      console.log('\n🎉 Photo migration resume completed successfully!');
      console.log('Your application can now use blob URLs instead of base64 data.');
    } else {
      console.log('\n⚠️  No photos were migrated. Check the logs above for details.');
    }
    
  } catch (error) {
    console.error('❌ Photo migration resume failed:', error.message);
  }
}

// Function to verify photo migration
async function verifyPhotoMigration() {
  console.log('🔍 Verifying photo migration...');
  
  try {
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No overhead line inspection records found');
      return;
    }
    
    let totalPhotos = 0;
    let base64Photos = 0;
    let blobPhotos = 0;
    let otherPhotos = 0;
    
    for (const record of resources) {
      if (record.photos && Array.isArray(record.photos)) {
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
    }
    
    console.log(`📊 Photo Migration Verification Summary:`);
    console.log(`   Total photos: ${totalPhotos}`);
    console.log(`   Base64 photos: ${base64Photos}`);
    console.log(`   Blob URL photos: ${blobPhotos}`);
    console.log(`   Other photos: ${otherPhotos}`);
    
    if (base64Photos === 0) {
      console.log('\n✅ All photos have been migrated to blob storage!');
    } else {
      console.log(`\n⚠️  ${base64Photos} photos still need to be migrated.`);
    }
    
  } catch (error) {
    console.error('❌ Error during verification:', error.message);
  }
}

// Function to count photos by type
async function countPhotos() {
  console.log('📊 Counting photos by type...');
  
  try {
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No overhead line inspection records found');
      return;
    }
    
    let totalPhotos = 0;
    let base64Photos = 0;
    let blobPhotos = 0;
    let otherPhotos = 0;
    
    for (const record of resources) {
      if (record.photos && Array.isArray(record.photos)) {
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
    }
    
    console.log(`📊 Photo Count Summary:`);
    console.log(`   Total photos: ${totalPhotos}`);
    console.log(`   Base64 photos: ${base64Photos}`);
    console.log(`   Blob URL photos: ${blobPhotos}`);
    console.log(`   Other photos: ${otherPhotos}`);
    
  } catch (error) {
    console.error('❌ Error counting photos:', error.message);
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'migrate':
        await migratePhotos();
        break;
      case 'resume':
        await resumePhotoMigration();
        break;
      case 'verify':
        await verifyPhotoMigration();
        break;
      case 'count':
        await countPhotos();
        break;
      default:
        console.log('Overhead Line Inspection Photo Migration Tool');
        console.log('\nUsage:');
        console.log('  node migrate-overheadline-photos.js migrate  - Migrate base64 photos to blob storage');
        console.log('  node migrate-overheadline-photos.js resume   - Resume photo migration');
        console.log('  node migrate-overheadline-photos.js verify   - Verify photo migration status');
        console.log('  node migrate-overheadline-photos.js count    - Count photos by type');
        console.log('\nWhat this tool does:');
        console.log('  🔄 Migrates base64 photos from overheadLineInspections to Azure Blob Storage');
        console.log('  📸 Converts base64 data to blob URLs for better performance');
        console.log('  🔍 Checks for duplicates in both blob storage and upload folder');
        console.log('  📦 Processes records in batches to handle large datasets');
        console.log('  ✅ Updates records to use blob URLs instead of base64');
        console.log('\n🔄 Resume feature:');
        console.log('  Use "resume" to continue migration without losing progress');
        console.log('  Use "migrate" to start fresh migration');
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
  migratePhotos,
  resumePhotoMigration,
  verifyPhotoMigration,
  countPhotos
};
