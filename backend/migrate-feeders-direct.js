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

    // Try to initialize with service account key from environment
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: FIREBASE_PROJECT_ID
      });
      console.log(`Firebase initialized with service account for project: ${FIREBASE_PROJECT_ID}`);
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
      console.log('Service account file not found in root folder, trying other methods...');
    }

    // Try to initialize with service account file from environment
    if (process.env.FIREBASE_SERVICE_ACCOUNT_FILE) {
      const serviceAccount = require(process.env.FIREBASE_SERVICE_ACCOUNT_FILE);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: FIREBASE_PROJECT_ID
      });
      console.log(`Firebase initialized with service account file for project: ${FIREBASE_PROJECT_ID}`);
      return admin.app();
    }

    // Try to initialize with default credentials (Firebase CLI)
    try {
      admin.initializeApp({
        projectId: FIREBASE_PROJECT_ID
      });
      console.log(`Firebase initialized with default credentials for project: ${FIREBASE_PROJECT_ID}`);
      return admin.app();
    } catch (defaultError) {
      console.error('Failed to initialize Firebase with default credentials:', defaultError.message);
    }

    throw new Error('Could not initialize Firebase. Please check your configuration.');
  } catch (error) {
    console.error('Firebase initialization error:', error.message);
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

// Function to structure feeder data for Cosmos DB
function structureFeederData(firebaseData, feederId) {
  return {
    id: feederId,
    name: firebaseData.name || '',
    bsp: firebaseData.bspPss || '', // Map bspPss to bsp
    bspPss: firebaseData.bspPss || '', // Keep bspPss for backward compatibility
    regionId: firebaseData.regionId || '',
    districtId: firebaseData.districtId || '',
    region: firebaseData.region || '',
    district: firebaseData.district || '',
    voltageLevel: firebaseData.voltageLevel || '',
    status: firebaseData.status || 'active',
    createdAt: convertFirebaseTimestamp(firebaseData.createdAt),
    updatedAt: convertFirebaseTimestamp(firebaseData.updatedAt),
    
    // Additional fields
    feederType: firebaseData.feederType || '',
    capacity: firebaseData.capacity || null,
    currentLoad: firebaseData.currentLoad || null,
    location: firebaseData.location || '',
    coordinates: firebaseData.coordinates || null,
    description: firebaseData.description || '',
    notes: firebaseData.notes || '',
    isActive: firebaseData.isActive !== undefined ? firebaseData.isActive : true
  };
}

// Function to migrate feeders from Firebase to Cosmos DB
async function migrateFeeders() {
  console.log('🚀 Starting Feeder Migration from Firebase to Cosmos DB...');
  
  try {
    // Initialize Firebase
    const firebaseApp = initializeFirebase();
    const firestore = admin.firestore();
    
    // Get feeders collection from Firebase
    const snapshot = await firestore.collection('feeders').get();
    
    if (snapshot.empty) {
      console.log('No feeders found in Firebase');
      return 0;
    }
    
    console.log(`📊 Found ${snapshot.size} feeders in Firebase`);
    
    let totalProcessed = 0;
    let totalCreated = 0;
    let totalSkipped = 0;
    let totalErrors = 0;
    
    // Process in chunks of 20 records
    const chunkSize = 20;
    const feeders = snapshot.docs;
    const totalChunks = Math.ceil(feeders.length / chunkSize);
    
    console.log(`🔄 Processing in ${totalChunks} chunks of ${chunkSize} feeders each`);
    
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const startIndex = chunkIndex * chunkSize;
      const endIndex = Math.min(startIndex + chunkSize, feeders.length);
      const chunkFeeders = feeders.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing chunk ${chunkIndex + 1}/${totalChunks} (feeders ${startIndex + 1}-${endIndex})`);
      
      for (const feederDoc of chunkFeeders) {
        try {
          totalProcessed++;
          const feederId = feederDoc.id;
          const firebaseData = feederDoc.data();
          
          console.log(`  📄 Processing feeder: ${feederId} (${totalProcessed}/${feeders.length})`);
          
          // Check if feeder already exists in Cosmos DB
          try {
            const existingFeeder = await container.item(feederId, feederId).read();
            if (existingFeeder.resource) {
              console.log(`    ⚠️  Feeder ${feederId} already exists, skipping`);
              totalSkipped++;
              continue;
            }
          } catch (error) {
            // Feeder doesn't exist, we can create it
          }
          
          // Structure the data for Cosmos DB
          const structuredData = structureFeederData(firebaseData, feederId);
          
          // Create the feeder record in Cosmos DB
          await container.items.create(structuredData);
          
          console.log(`    ✅ Successfully created feeder: ${feederId}`);
          totalCreated++;
          
        } catch (feederError) {
          console.error(`  ❌ Error processing feeder ${feederDoc.id}: ${feederError.message}`);
          totalErrors++;
        }
      }
      
      // Take a break between chunks
      if (chunkIndex < totalChunks - 1) {
        console.log(`\n⏳ Chunk ${chunkIndex + 1} completed. Taking a break before next chunk...`);
        console.log(`📊 Progress: ${totalProcessed}/${feeders.length} feeders processed, ${totalCreated} created`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    // Final summary
    console.log('\n🎯 Feeder Migration Summary');
    console.log('============================');
    console.log(`📊 Total feeders processed: ${totalProcessed}`);
    console.log(`🆕 Total new feeders created: ${totalCreated}`);
    console.log(`⏭️  Total feeders skipped: ${totalSkipped}`);
    console.log(`❌ Total errors: ${totalErrors}`);
    
    if (totalCreated > 0) {
      console.log('\n🎉 Feeder migration completed successfully!');
      console.log('All feeders now have the correct structure for your application.');
      console.log('\n📋 Structure created:');
      console.log('   - Each feeder is a separate document');
      console.log('   - Required fields: id, name, bsp, bspPss, regionId, districtId');
      console.log('   - Optional fields: region, district, voltageLevel, status');
      console.log('   - Timestamps: createdAt, updatedAt');
    } else {
      console.log('\n⚠️  No feeders were created. Check the logs above for details.');
    }
    
    return totalCreated;
    
  } catch (error) {
    console.error('❌ Feeder migration failed:', error.message);
    throw error;
  }
}

// Function to check current feeder status
async function checkFeederStatus() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    console.log(`📊 Current feeders in Cosmos DB: ${resources.length}`);
    
    if (resources.length > 0) {
      console.log('\n📋 Sample feeder structure:');
      const sample = resources[0];
      console.log(JSON.stringify(sample, null, 2));
      
      // Check structure compliance
      console.log('\n🔍 Structure Compliance Check:');
      const hasRequiredFields = sample.bsp && sample.regionId && sample.districtId;
      const hasOptionalFields = sample.region || sample.district || sample.voltageLevel || sample.status;
      const hasTimestamps = sample.createdAt && sample.updatedAt;
      
      console.log(`   Has required fields (bsp, regionId, districtId): ${hasRequiredFields ? '✅ Yes' : '❌ No'}`);
      console.log(`   Has optional fields (region, district, voltageLevel, status): ${hasOptionalFields ? '✅ Yes' : '❌ No'}`);
      console.log(`   Has timestamps (createdAt, updatedAt): ${hasTimestamps ? '✅ Yes' : '❌ No'}`);
      
      if (hasRequiredFields && hasTimestamps) {
        console.log('\n✅ Feeder structure matches application requirements!');
      } else {
        console.log('\n⚠️  Feeder structure needs fixing!');
      }
    }
    
    return resources.length;
  } catch (error) {
    console.error('❌ Error checking feeder status:', error.message);
    return 0;
  }
}

// Function to clean feeders container
async function cleanFeedersContainer() {
  try {
    console.log('🧹 Cleaning feeders container...');
    
    const { resources } = await container.items.readAll().fetchAll();
    console.log(`📊 Found ${resources.length} documents to delete`);
    
    let deletedCount = 0;
    for (const doc of resources) {
      try {
        await container.item(doc.id, doc.id).delete();
        deletedCount++;
        console.log(`  ✅ Deleted: ${doc.id}`);
      } catch (error) {
        console.error(`  ❌ Error deleting ${doc.id}: ${error.message}`);
      }
    }
    
    console.log(`\n🎯 Cleanup completed: ${deletedCount}/${resources.length} documents deleted`);
    return deletedCount;
    
  } catch (error) {
    console.error('❌ Cleanup failed:', error.message);
    throw error;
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
      case 'check':
        await checkFeederStatus();
        break;
      case 'clean':
        await cleanFeedersContainer();
        break;
      default:
        console.log('Feeder Migration Tool (Direct Firebase Admin)');
        console.log('\nUsage:');
        console.log('  node migrate-feeders-direct.js migrate  - Migrate feeders from Firebase to Cosmos DB');
        console.log('  node migrate-feeders-direct.js check    - Check current feeder status');
        console.log('  node migrate-feeders-direct.js clean    - Clean feeders container');
        console.log('\nWhat this tool does:');
        console.log('  🚀 Migrates feeders from Firebase to Cosmos DB using Firebase Admin SDK');
        console.log('  📱 Creates individual feeder records with proper structure');
        console.log('  ⏰ Converts Firebase timestamps to ISO strings');
        console.log('  🔄 Skips existing feeders (duplicate prevention)');
        console.log('  ✅ Ensures proper structure for your application');
        console.log('\n📋 Expected structure:');
        console.log('   - Each feeder becomes a separate document');
        console.log('   - Required: id, name, bsp, bspPss, regionId, districtId');
        console.log('   - Optional: region, district, voltageLevel, status, createdAt, updatedAt');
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
  checkFeederStatus,
  cleanFeedersContainer
};
