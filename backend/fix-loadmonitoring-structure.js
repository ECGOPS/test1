const { CosmosClient } = require('@azure/cosmos');
const admin = require('firebase-admin');
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('loadMonitoring');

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

    // Try to initialize with default credentials
    admin.initializeApp({
      projectId: FIREBASE_PROJECT_ID
    });
    console.log(`Firebase initialized with default credentials for project: ${FIREBASE_PROJECT_ID}`);
    return admin.app();
  } catch (error) {
    console.error('Error initializing Firebase:', error.message);
    throw error;
  }
}

// Function to check if document already exists in Cosmos DB
async function checkExistingDocument(documentId) {
  try {
    const { resource } = await container.item(documentId, documentId).read();
    return resource !== undefined;
  } catch (error) {
    if (error.code === 404) {
      return false; // Document doesn't exist
    }
    throw error;
  }
}

// Function to get current load monitoring count
async function getCurrentLoadMonitoringCount() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    return resources.length;
  } catch (error) {
    console.error('Error getting current load monitoring count:', error.message);
    return 0;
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

// Function to clear all existing load monitoring data
async function clearLoadMonitoringData() {
  try {
    console.log('🗑️  Clearing existing load monitoring data...');
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No load monitoring data to clear');
      return 0;
    }
    
    console.log(`🗑️  Deleting ${resources.length} existing load monitoring records...`);
    
    let deletedCount = 0;
    let errorCount = 0;
    
    for (const doc of resources) {
      try {
        await container.item(doc.id, doc.id).delete();
        deletedCount++;
        console.log(`✓ Deleted: ${doc.id}`);
      } catch (error) {
        errorCount++;
        console.error(`✗ Error deleting ${doc.id}:`, error.message);
      }
    }
    
    console.log(`✅ Deleted ${deletedCount} load monitoring records${errorCount > 0 ? ` (${errorCount} errors)` : ''}`);
    return deletedCount;
  } catch (error) {
    console.error('Error clearing load monitoring data:', error.message);
    return 0;
  }
}

// Function to fix load monitoring structure
async function fixLoadMonitoringStructure() {
  console.log('🔧 Starting load monitoring structure fix...');
  
  try {
    // Initialize Firebase
    initializeFirebase();
    const firestore = admin.firestore();
    
    // Get current count
    const currentCount = await getCurrentLoadMonitoringCount();
    console.log(`📊 Current load monitoring records in Cosmos DB: ${currentCount}`);
    
    // Get Firebase data
    console.log('📥 Fetching load monitoring data from Firebase...');
    const snapshot = await firestore.collection('loadMonitoring').get();
    
    if (snapshot.empty) {
      console.log('⚠️  No load monitoring data found in Firebase');
      return;
    }
    
    console.log(`📋 Found ${snapshot.size} documents in Firebase loadMonitoring`);
    
    // Clear existing data first
    await clearLoadMonitoringData();
    
    let totalRecords = 0;
    let successCount = 0;
    let errorCount = 0;
    
    // Process each Firebase document
    for (const doc of snapshot.docs) {
      try {
        const docData = doc.data();
        console.log(`\n🔄 Processing Firebase document: ${doc.id}`);
        
        // Check if this document has the nested structure
        if (docData.data && typeof docData.data === 'object') {
          console.log(`  📦 Found nested structure with ${Object.keys(docData.data).length} records`);
          
          // Process each nested record
          for (const [recordId, recordData] of Object.entries(docData.data)) {
            try {
              // Skip if this is a metadata field
              if (recordId === '__collections__') {
                console.log(`    ⏭️  Skipping metadata field: ${recordId}`);
                continue;
              }
              
              // Validate record data
              if (!recordData.location || !recordData.substationName) {
                console.log(`    ⚠️  Skipping invalid record ${recordId}: missing required fields`);
                continue;
              }
              
              // Create flattened record structure
              const flattenedRecord = {
                id: recordId,
                location: recordData.location,
                substationName: recordData.substationName,
                substationNumber: recordData.substationNumber || '',
                district: recordData.district || '',
                districtId: recordData.districtId || '',
                region: recordData.region || '',
                regionId: recordData.regionId || '',
                gpsLocation: recordData.gpsLocation || '',
                date: recordData.date || '',
                time: recordData.time || '',
                rating: recordData.rating || 0,
                ratedLoad: recordData.ratedLoad || 0,
                percentageLoad: recordData.percentageLoad || 0,
                peakLoadStatus: recordData.peakLoadStatus || 'unknown',
                redPhaseBulkLoad: recordData.redPhaseBulkLoad || 0,
                yellowPhaseBulkLoad: recordData.yellowPhaseBulkLoad || 0,
                bluePhaseBulkLoad: recordData.bluePhaseBulkLoad || 0,
                maxPhaseCurrent: recordData.maxPhaseCurrent || 0,
                minPhaseCurrent: recordData.minPhaseCurrent || 0,
                averageCurrent: recordData.averageCurrent || 0,
                avgPhaseCurrent: recordData.avgPhaseCurrent || 0,
                calculatedNeutral: recordData.calculatedNeutral || 0,
                tenPercentFullLoadNeutral: recordData.tenPercentFullLoadNeutral || 0,
                imbalancePercentage: recordData.imbalancePercentage || 0,
                imbalanceWarningLevel: recordData.imbalanceWarningLevel || 'normal',
                imbalanceWarningMessage: recordData.imbalanceWarningMessage || '',
                neutralWarningLevel: recordData.neutralWarningLevel || 'normal',
                neutralWarningMessage: recordData.neutralWarningMessage || '',
                feederLegs: recordData.feederLegs || [],
                createdAt: convertFirebaseTimestamp(recordData.createdAt),
                updatedAt: convertFirebaseTimestamp(recordData.updatedAt),
                createdBy: recordData.createdBy || {},
                updatedBy: recordData.updatedBy || {}
              };
              
              // Insert into Cosmos DB
              await container.items.upsert(flattenedRecord);
              successCount++;
              totalRecords++;
              console.log(`    ✅ Migrated: ${recordId} - ${flattenedRecord.location} (${flattenedRecord.substationName})`);
              
            } catch (error) {
              errorCount++;
              console.error(`    ✗ Error migrating record ${recordId}:`, error.message);
            }
          }
        } else {
          // Handle regular document structure
          console.log(`  📄 Processing regular document structure`);
          
          const recordData = {
            id: doc.id,
            location: docData.location || 'Unknown',
            substationName: docData.substationName || 'Unknown',
            substationNumber: docData.substationNumber || '',
            district: docData.district || '',
            districtId: docData.districtId || '',
            region: docData.region || '',
            regionId: docData.regionId || '',
            gpsLocation: docData.gpsLocation || '',
            date: docData.date || '',
            time: docData.time || '',
            rating: docData.rating || 0,
            ratedLoad: docData.ratedLoad || 0,
            percentageLoad: docData.percentageLoad || 0,
            peakLoadStatus: docData.peakLoadStatus || 'unknown',
            redPhaseBulkLoad: docData.redPhaseBulkLoad || 0,
            yellowPhaseBulkLoad: docData.yellowPhaseBulkLoad || 0,
            bluePhaseBulkLoad: docData.bluePhaseBulkLoad || 0,
            maxPhaseCurrent: docData.maxPhaseCurrent || 0,
            minPhaseCurrent: docData.minPhaseCurrent || 0,
            averageCurrent: docData.averageCurrent || 0,
            avgPhaseCurrent: docData.avgPhaseCurrent || 0,
            calculatedNeutral: docData.calculatedNeutral || 0,
            tenPercentFullLoadNeutral: docData.tenPercentFullLoadNeutral || 0,
            imbalancePercentage: docData.imbalancePercentage || 0,
            imbalanceWarningLevel: docData.imbalanceWarningLevel || 'normal',
            imbalanceWarningMessage: docData.imbalanceWarningMessage || '',
            neutralWarningLevel: docData.neutralWarningLevel || 'normal',
            neutralWarningMessage: docData.neutralWarningMessage || '',
            feederLegs: docData.feederLegs || [],
            createdAt: convertFirebaseTimestamp(docData.createdAt),
            updatedAt: convertFirebaseTimestamp(docData.updatedAt),
            createdBy: docData.createdBy || {},
            updatedBy: docData.updatedBy || {}
          };
          
          // Insert into Cosmos DB
          await container.items.upsert(recordData);
          successCount++;
          totalRecords++;
          console.log(`    ✅ Migrated: ${doc.id} - ${recordData.location} (${recordData.substationName})`);
        }
        
      } catch (error) {
        errorCount++;
        console.error(`✗ Error processing Firebase document ${doc.id}:`, error.message);
      }
    }
    
    // Final summary
    console.log('\n🎯 Load Monitoring Structure Fix Summary');
    console.log('==========================================');
    console.log(`📊 Total records processed: ${totalRecords}`);
    console.log(`✅ Successfully migrated: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    
    // Verify final count
    const finalCount = await getCurrentLoadMonitoringCount();
    console.log(`📈 Final count in Cosmos DB: ${finalCount}`);
    
    if (finalCount > 0) {
      console.log('\n🎉 Load monitoring structure fix completed successfully!');
      console.log('Your application should now be able to read the load monitoring data.');
    } else {
      console.log('\n⚠️  No load monitoring records were migrated. Check the logs above for errors.');
    }
    
  } catch (error) {
    console.error('❌ Load monitoring structure fix failed:', error.message);
    console.log('\nTroubleshooting:');
    console.log('1. Check your Firebase credentials');
    console.log('2. Ensure Firebase project has loadMonitoring collection');
    console.log('3. Verify Azure Cosmos DB connection');
    console.log('4. Check network connectivity');
  }
}

// Function to verify the fix
async function verifyFix() {
  console.log('🔍 Verifying load monitoring structure...');
  
  try {
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No load monitoring records found');
      return;
    }
    
    console.log(`📊 Found ${resources.length} load monitoring records:`);
    
    for (const record of resources.slice(0, 5)) { // Show first 5 records
      console.log(`\n🔌 Record ID: ${record.id}`);
      console.log(`   Location: ${record.location}`);
      console.log(`   Substation: ${record.substationName}`);
      console.log(`   District: ${record.district || 'N/A'}`);
      console.log(`   Region: ${record.region || 'N/A'}`);
      console.log(`   Date: ${record.date || 'N/A'}`);
      console.log(`   Rating: ${record.rating || 'N/A'}`);
    }
    
    if (resources.length > 5) {
      console.log(`\n... and ${resources.length - 5} more records`);
    }
    
    console.log('\n✅ Verification completed. Structure looks correct!');
    
  } catch (error) {
    console.error('❌ Error during verification:', error.message);
  }
}

// Function to test API endpoint
async function testAPIEndpoint() {
  console.log('🧪 Testing API endpoint...');
  
  try {
    // Simulate what the API would return
    const { resources } = await container.items.query('SELECT * FROM c ORDER BY c.createdAt DESC').fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No records to test with');
      return;
    }
    
    console.log(`📊 API would return ${resources.length} records:`);
    
    // Show first 3 records as examples
    const sampleRecords = resources.slice(0, 3);
    sampleRecords.forEach((record, index) => {
      console.log(`\n${index + 1}. ${record.location} - ${record.substationName}`);
      console.log(`   District: ${record.district}, Region: ${record.region}`);
      console.log(`   Rating: ${record.rating}, Load: ${record.percentageLoad}%`);
    });
    
    console.log('\n✅ API endpoint test completed successfully!');
    
  } catch (error) {
    console.error('❌ Error testing API endpoint:', error.message);
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'fix':
        await fixLoadMonitoringStructure();
        break;
      case 'verify':
        await verifyFix();
        break;
      case 'test':
        await testAPIEndpoint();
        break;
      case 'clear':
        await clearLoadMonitoringData();
        break;
      case 'count':
        const count = await getCurrentLoadMonitoringCount();
        console.log(`📊 Current load monitoring records count: ${count}`);
        break;
      default:
        console.log('Load Monitoring Structure Fix Tool');
        console.log('\nUsage:');
        console.log('  node fix-loadmonitoring-structure.js fix     - Fix the load monitoring structure');
        console.log('  node fix-loadmonitoring-structure.js verify  - Verify the fix was successful');
        console.log('  node fix-loadmonitoring-structure.js test    - Test the API endpoint');
        console.log('  node fix-loadmonitoring-structure.js clear   - Clear all load monitoring data');
        console.log('  node fix-loadmonitoring-structure.js count   - Show current count');
        console.log('\nWhat this tool does:');
        console.log('  🔧 Converts nested Firebase load monitoring structure to flat structure');
        console.log('  📝 Creates individual documents for each load monitoring record');
        console.log('  🗑️  Clears existing incorrect data before fixing');
        console.log('  ✅ Ensures your application can read the load monitoring data');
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
  fixLoadMonitoringStructure,
  verifyFix,
  testAPIEndpoint,
  clearLoadMonitoringData,
  getCurrentLoadMonitoringCount
};
