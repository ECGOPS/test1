const { CosmosClient } = require('@azure/cosmos');
const admin = require('firebase-admin');
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('overheadLineInspections');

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

// Function to restore base64 photos from Firebase
async function restoreBase64PhotosFromFirebase() {
  console.log('🔄 Restoring base64 photos from Firebase...');
  
  try {
    const app = initializeFirebase();
    const db = app.firestore();
    
    // Get all overhead line inspections from Firebase
    const snapshot = await db.collection('overheadLineInspections').get();
    
    if (snapshot.empty) {
      console.log('No overhead line inspections found in Firebase');
      return 0;
    }
    
    console.log(`📊 Found ${snapshot.size} records in Firebase`);
    
    let restoredCount = 0;
    let errorCount = 0;
    
    // Process in chunks of 10 records
    const chunkSize = 10;
    const totalChunks = Math.ceil(snapshot.docs.length / chunkSize);
    
    console.log(`🔄 Processing in ${totalChunks} chunks of ${chunkSize} records each`);
    
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const startIndex = chunkIndex * chunkSize;
      const endIndex = Math.min(startIndex + chunkSize, snapshot.docs.length);
      const chunkDocs = snapshot.docs.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing chunk ${chunkIndex + 1}/${totalChunks} (records ${startIndex + 1}-${endIndex})`);
      
      // Process each document in the current chunk
      for (const doc of chunkDocs) {
        try {
          const firebaseData = doc.data();
          const recordId = doc.id;
          
          // Check if record exists in Cosmos DB
          const { resource: existingRecord } = await container.item(recordId, recordId).read();
          
          if (existingRecord && existingRecord.photos && Array.isArray(existingRecord.photos)) {
            // Check if photos are already base64 (not URLs)
            const hasBase64Photos = existingRecord.photos.some(photo => 
              typeof photo === 'string' && photo.startsWith('data:image/')
            );
            
            if (hasBase64Photos) {
              console.log(`  ✅ Record ${recordId} already has base64 photos, skipping`);
              continue;
            }
            
            // Check if photos are URLs pointing to wrong folder
            const hasWrongFolderUrls = existingRecord.photos.some(photo => 
              typeof photo === 'string' && photo.includes('/overheadline-inspections/')
            );
            
            if (hasWrongFolderUrls) {
              console.log(`  🔄 Record ${recordId} has wrong folder URLs, restoring base64...`);
              
              // Restore photos from Firebase
              if (firebaseData.photos && Array.isArray(firebaseData.photos)) {
                // Update the record with base64 photos from Firebase
                existingRecord.photos = firebaseData.photos;
                await container.item(recordId, recordId).replace(existingRecord);
                
                console.log(`    ✅ Restored ${firebaseData.photos.length} base64 photos for record ${recordId}`);
                restoredCount++;
              }
            } else {
              console.log(`  ⏭️  Record ${recordId} has correct URLs or no photos, skipping`);
            }
          } else {
            console.log(`  ⏭️  Record ${recordId} not found in Cosmos DB or has no photos, skipping`);
          }
          
        } catch (recordError) {
          console.error(`  ❌ Error processing record ${doc.id}: ${recordError.message}`);
          errorCount++;
        }
      }
      
      // Take a break between chunks to avoid overwhelming the system
      if (chunkIndex < totalChunks - 1) {
        console.log(`\n⏳ Chunk ${chunkIndex + 1} completed. Taking a break before next chunk...`);
        console.log(`📊 Progress: ${restoredCount} records restored, ${errorCount} errors`);
        await new Promise(resolve => setTimeout(resolve, 2000)); // 2 second break between chunks
      }
    }
    
    console.log(`\n📊 Base64 Photo Restoration Summary:`);
    console.log(`   Total records processed: ${snapshot.size}`);
    console.log(`   Records restored: ${restoredCount}`);
    console.log(`   Errors: ${errorCount}`);
    
    return restoredCount;
    
  } catch (error) {
    console.error('❌ Error restoring base64 photos from Firebase:', error.message);
    throw error;
  }
}

// Function to count photos by type after restoration
async function countPhotosAfterRestoration() {
  console.log('📊 Counting photos by type after restoration...');
  
  try {
    const query = 'SELECT c.id, c.photos FROM c WHERE ARRAY_LENGTH(c.photos) > 0';
    const { resources: records } = await container.items.query(query).fetchAll();
    
    let totalPhotos = 0;
    let base64Photos = 0;
    let urlPhotos = 0;
    let otherPhotos = 0;
    
    for (const record of records) {
      if (record.photos && Array.isArray(record.photos)) {
        for (const photo of record.photos) {
          totalPhotos++;
          
          if (typeof photo === 'string') {
            if (photo.startsWith('data:image/')) {
              base64Photos++;
            } else if (photo.startsWith('http')) {
              urlPhotos++;
            } else {
              otherPhotos++;
            }
          } else {
            otherPhotos++;
          }
        }
      }
    }
    
    console.log(`📊 Photo Count Summary after Restoration:`);
    console.log(`   Total photos: ${totalPhotos}`);
    console.log(`   Base64 photos: ${base64Photos}`);
    console.log(`   URL photos: ${urlPhotos}`);
    console.log(`   Other: ${otherPhotos}`);
    
    return { base64Photos, urlPhotos };
    
  } catch (error) {
    console.error('❌ Error counting photos after restoration:', error.message);
    return { base64Photos: 0, urlPhotos: 0 };
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'restore':
        console.log('🔄 Starting base64 photo restoration from Firebase...');
        const restoredCount = await restoreBase64PhotosFromFirebase();
        
        if (restoredCount > 0) {
          console.log(`\n🎉 Successfully restored ${restoredCount} records with base64 photos!`);
          console.log('Now you can run the photo migration script to upload them to the correct folder.');
          console.log('\nNext steps:');
          console.log('1. Run: node migrate-overheadline-photos-single.js count');
          console.log('2. Run: node migrate-overheadline-photos-single.js migrate');
        } else {
          console.log('\n⚠️  No records were restored. Check the logs above for details.');
        }
        break;
        
      case 'count':
        await countPhotosAfterRestoration();
        break;
        
      default:
        console.log('Overhead Line Inspection Photo Restoration and Fix Tool');
        console.log('\nUsage:');
        console.log('  node restore-and-fix-overheadline-photos.js restore  - Restore base64 photos from Firebase');
        console.log('  node restore-and-fix-overheadline-photos.js count    - Count photos by type');
        console.log('\nWhat this tool does:');
        console.log('  🔄 Restores base64 photos from Firebase to Cosmos DB');
        console.log('  📸 Replaces invalid URLs with original base64 data');
        console.log('  ✅ Prepares data for re-migration with correct folder name');
        console.log('  🎯 Solves the "photos not accessible" problem');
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
  restoreBase64PhotosFromFirebase,
  countPhotosAfterRestoration
};
