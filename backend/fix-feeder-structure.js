const { CosmosClient } = require('@azure/cosmos');
const admin = require('firebase-admin');
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('feeders');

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

// Function to convert Firebase timestamp to ISO string
function convertFirebaseTimestamp(timestamp) {
  if (!timestamp) {
    return new Date().toISOString();
  }
  
  // Handle Firebase timestamp object
  if (timestamp._seconds) {
    return new Date(timestamp._seconds * 1000).toISOString();
  }
  
  // Handle Firebase timestamp with __time__ field
  if (timestamp.__time__) {
    return timestamp.__time__;
  }
  
  // Handle regular date string
  if (typeof timestamp === 'string') {
    return timestamp;
  }
  
  // Handle Date object
  if (timestamp instanceof Date) {
    return timestamp.toISOString();
  }
  
  // Default fallback
  return new Date().toISOString();
}

// Function to flatten nested Firebase data
function flattenFeederData(firebaseData) {
  const flattened = {
    id: firebaseData.id || firebaseData.__key__?.path?.segments?.pop() || generateId(),
    name: firebaseData.name || '',
    code: firebaseData.code || '',
    region: firebaseData.region || '',
    district: firebaseData.district || '',
    voltage: firebaseData.voltage || '',
    capacity: firebaseData.capacity || '',
    status: firebaseData.status || 'active',
    location: firebaseData.location || '',
    coordinates: firebaseData.coordinates || null,
    description: firebaseData.description || '',
    maintenanceHistory: firebaseData.maintenanceHistory || [],
    lastInspection: convertFirebaseTimestamp(firebaseData.lastInspection),
    nextInspection: convertFirebaseTimestamp(firebaseData.nextInspection),
    createdAt: convertFirebaseTimestamp(firebaseData.createdAt),
    updatedAt: convertFirebaseTimestamp(firebaseData.updatedAt),
    createdBy: firebaseData.createdBy || '',
    updatedBy: firebaseData.updatedBy || '',
    isActive: firebaseData.isActive !== undefined ? firebaseData.isActive : true,
    notes: firebaseData.notes || '',
    // Add any other fields that exist in your feeder data
    ...firebaseData
  };

  // Remove Firebase-specific fields
  delete flattened.__key__;
  delete flattened.__time__;
  
  return flattened;
}

// Function to generate ID if none exists
function generateId() {
  return 'feeder_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
}

// Function to check if a document already exists in Cosmos DB
async function checkExistingDocument(documentId) {
  try {
    const { resource } = await container.item(documentId, documentId).read();
    return resource !== undefined;
  } catch (error) {
    // If document doesn't exist, read() will throw an error
    return false;
  }
}

// Function to migrate feeders from Firebase to Cosmos DB
async function migrateFeeders() {
  console.log('🔄 Starting feeder data migration from Firebase to Cosmos DB...');
  
  try {
    const app = initializeFirebase();
    const db = app.firestore();
    
    // Get all feeders from Firebase
    const snapshot = await db.collection('feeders').get();
    
    if (snapshot.empty) {
      console.log('No feeders found in Firebase');
      return 0;
    }
    
    console.log(`📊 Found ${snapshot.size} feeders in Firebase`);
    
    let totalProcessed = 0;
    let totalMigrated = 0;
    let totalSkipped = 0;
    let totalErrors = 0;
    
    // Process in chunks of 20 records
    const chunkSize = 20;
    const totalChunks = Math.ceil(snapshot.docs.length / chunkSize);
    
    console.log(`🔄 Processing in ${totalChunks} chunks of ${chunkSize} records each`);
    
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const startIndex = chunkIndex * chunkSize;
      const endIndex = Math.min(startIndex + chunkSize, snapshot.docs.length);
      const chunkDocs = snapshot.docs.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing chunk ${chunkIndex + 1}/${totalChunks} (records ${startIndex + 1}-${endIndex})`);
      
      for (const doc of chunkDocs) {
        try {
          totalProcessed++;
          
          const firebaseData = doc.data();
          const recordId = doc.id;
          
          console.log(`  📄 Processing feeder: ${recordId} (${totalProcessed}/${snapshot.size})`);
          
          // Check if document already exists in Cosmos DB
          const exists = await checkExistingDocument(recordId);
          if (exists) {
            console.log(`    ⏭️  Feeder ${recordId} already exists in Cosmos DB, skipping`);
            totalSkipped++;
            continue;
          }
          
          // Flatten and structure the data
          const structuredData = flattenFeederData({
            ...firebaseData,
            id: recordId
          });
          
          // Insert into Cosmos DB
          await container.items.create(structuredData);
          
          console.log(`    ✅ Successfully migrated feeder: ${recordId}`);
          totalMigrated++;
          
        } catch (recordError) {
          console.error(`  ❌ Error processing feeder ${doc.id}: ${recordError.message}`);
          totalErrors++;
        }
      }
      
      // Take a break between chunks
      if (chunkIndex < totalChunks - 1) {
        console.log(`\n⏳ Chunk ${chunkIndex + 1} completed. Taking a break before next chunk...`);
        console.log(`📊 Progress: ${totalProcessed}/${snapshot.size} feeders processed, ${totalMigrated} migrated`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    // Final summary
    console.log('\n🎯 Feeder Migration Summary');
    console.log('============================');
    console.log(`📊 Total feeders processed: ${totalProcessed}`);
    console.log(`✅ Total feeders migrated: ${totalMigrated}`);
    console.log(`⏭️  Total feeders skipped: ${totalSkipped}`);
    console.log(`❌ Total errors: ${totalErrors}`);
    
    if (totalMigrated > 0) {
      console.log('\n🎉 Feeder migration completed successfully!');
      console.log('All feeder data is now properly structured in Cosmos DB.');
    } else {
      console.log('\n⚠️  No feeders were migrated. Check the logs above for details.');
    }
    
    return totalMigrated;
    
  } catch (error) {
    console.error('❌ Feeder migration failed:', error.message);
    throw error;
  }
}

// Function to count current feeders in Cosmos DB
async function countCurrentFeeders() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    console.log(`📊 Current feeders in Cosmos DB: ${resources.length}`);
    
    if (resources.length > 0) {
      console.log('\n📋 Sample feeder structure:');
      const sample = resources[0];
      console.log(JSON.stringify(sample, null, 2));
    }
    
    return resources.length;
  } catch (error) {
    console.error('❌ Error counting current feeders:', error.message);
    return 0;
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'migrate':
        await migrateFeeders();
        break;
      case 'count':
        await countCurrentFeeders();
        break;
      default:
        console.log('Feeder Structure Fix Tool');
        console.log('\nUsage:');
        console.log('  node fix-feeder-structure.js migrate  - Migrate feeders from Firebase');
        console.log('  node fix-feeder-structure.js count    - Count current feeders');
        console.log('\nWhat this tool does:');
        console.log('  🔄 Migrates feeder data from Firebase to Cosmos DB');
        console.log('  📊 Flattens nested Firebase data structure');
        console.log('  ⏰ Converts Firebase timestamps to ISO strings');
        console.log('  ✅ Ensures proper data structure for your application');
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
  migrateFeeders,
  countCurrentFeeders
};
