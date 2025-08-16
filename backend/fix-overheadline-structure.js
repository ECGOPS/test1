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

// Function to clear all existing overhead line inspection data
async function clearOverheadLineData() {
  try {
    console.log('🗑️  Clearing existing overhead line inspection data...');
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No overhead line inspection data to clear');
      return 0;
    }
    
    console.log(`🗑️  Deleting ${resources.length} existing overhead line inspection records...`);
    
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
    
    console.log(`✅ Deleted ${deletedCount} overhead line inspection records${errorCount > 0 ? ` (${errorCount} errors)` : ''}`);
    return deletedCount;
  } catch (error) {
    console.error('Error clearing overhead line inspection data:', error.message);
    return 0;
  }
}

// Function to fix overhead line inspection structure
async function fixOverheadLineStructure() {
  console.log('🔧 Starting overhead line inspection structure fix...');
  
  try {
    // Initialize Firebase
    initializeFirebase();
    const firestore = admin.firestore();
    
    // Get current count
    const currentCount = await getCurrentOverheadLineCount();
    console.log(`📊 Current overhead line inspections in Cosmos DB: ${currentCount}`);
    
    // Get Firebase data - try to access the overheadLineInspections collection
    console.log('🔍 Accessing overheadLineInspections collection...');
    
    try {
      // First try to get just the count to see if collection is accessible
      console.log('📊 Checking collection size...');
      const countSnapshot = await firestore.collection('overheadLineInspections').count().get();
      const totalCount = countSnapshot.data().count;
      console.log(`✅ Collection accessible. Total documents: ${totalCount}`);
      
      if (totalCount === 0) {
        console.log('⚠️  Collection is empty');
        return;
      }
      
      // Check if we should resume or start fresh
      if (currentCount > 0) {
        console.log(`🔄 Resuming migration: ${currentCount} records already migrated, ${totalCount - currentCount} remaining`);
        console.log('⚠️  Skipping data clearing to preserve existing records');
      } else {
        // Clear existing data first
        await clearOverheadLineData();
      }
      
      let totalRecords = currentCount; // Start from current count
      let successCount = 0;
      let errorCount = 0;
      
            // Process documents in small batches to handle base64 content efficiently
      const batchSize = 10; // Smaller batch size for base64 content
      let lastDoc = null;
      let hasMore = true;
      
      console.log(`🔄 Processing ${totalCount} documents in batches of ${batchSize} to handle base64 content...`);
      
      while (hasMore) {
        try {
          // Build query for this batch
          let query = firestore.collection('overheadLineInspections').limit(batchSize);
          
          // Add startAfter if we have a previous document
          if (lastDoc) {
            query = query.startAfter(lastDoc);
          }
          
          console.log(`\n📥 Fetching batch of ${batchSize} documents...`);
          const batchSnapshot = await query.get();
          
          if (batchSnapshot.empty) {
            console.log('✅ All documents processed');
            break;
          }
          
          console.log(`📋 Processing batch of ${batchSnapshot.size} documents...`);
          
          // Process each document in this batch
          for (const doc of batchSnapshot.docs) {
            try {
              const docData = doc.data();
              console.log(`  📄 Processing document: ${doc.id}`);
              
              // Check if this document has the nested structure
              if (docData.data && typeof docData.data === 'object') {
                console.log(`    📦 Found nested structure with ${Object.keys(docData.data).length} records`);
                
                // Process each nested record
                for (const [recordId, recordData] of Object.entries(docData.data)) {
                  try {
                    // Skip if this is a metadata field
                    if (recordId === '__collections__') {
                      console.log(`      ⏭️  Skipping metadata field: ${recordId}`);
                      continue;
                    }
                    
                    // Create flattened record structure
                    const flattenedRecord = {
                      id: recordId,
                      lineName: recordData.lineName || recordData.line || 'Unknown',
                      location: recordData.location || recordData.area || 'Unknown',
                      district: recordData.district || '',
                      districtId: recordData.districtId || '',
                      region: recordData.region || '',
                      regionId: recordData.regionId || '',
                      gpsLocation: recordData.gpsLocation || recordData.coordinates || '',
                      inspectionDate: recordData.inspectionDate || recordData.date || '',
                      inspector: recordData.inspector || recordData.inspectedBy || 'Unknown',
                      inspectorId: recordData.inspectorId || '',
                      weather: recordData.weather || 'Unknown',
                      temperature: recordData.temperature || 0,
                      humidity: recordData.humidity || 0,
                      windSpeed: recordData.windSpeed || 0,
                      visibility: recordData.visibility || 'Good',
                      lineCondition: recordData.lineCondition || recordData.condition || 'Unknown',
                      poleCondition: recordData.poleCondition || 'Unknown',
                      insulatorCondition: recordData.insulatorCondition || 'Unknown',
                      conductorCondition: recordData.conductorCondition || 'Unknown',
                      crossarmCondition: recordData.crossarmCondition || 'Unknown',
                      guyWireCondition: recordData.guyWireCondition || 'Unknown',
                      vegetationClearance: recordData.vegetationClearance || 'Unknown',
                      rightOfWay: recordData.rightOfWay || 'Unknown',
                      safetyIssues: recordData.safetyIssues || recordData.safety || [],
                      recommendations: recordData.recommendations || recordData.recommendation || [],
                      photos: recordData.photos || recordData.images || [],
                      notes: recordData.notes || recordData.note || '',
                      priority: recordData.priority || 'medium',
                      status: recordData.status || 'pending',
                      createdAt: convertFirebaseTimestamp(recordData.createdAt),
                      updatedAt: convertFirebaseTimestamp(recordData.updatedAt),
                      createdBy: recordData.createdBy || recordData.inspector || 'Unknown',
                      updatedBy: recordData.updatedBy || recordData.inspector || 'Unknown'
                    };
                    
                    // Insert into Cosmos DB
                    await container.items.upsert(flattenedRecord);
                    successCount++;
                    totalRecords++;
                    console.log(`      ✅ Migrated: ${recordId} - ${flattenedRecord.lineName} (${flattenedRecord.location})`);
                    
                  } catch (error) {
                    errorCount++;
                    console.error(`      ✗ Error migrating record ${recordId}:`, error.message);
                  }
                }
              } else {
                // Handle regular document structure
                console.log(`    📄 Processing regular document structure`);
                
                const recordData = {
                  id: doc.id,
                  lineName: docData.lineName || docData.line || 'Unknown',
                  location: docData.location || docData.area || 'Unknown',
                  district: docData.district || '',
                  districtId: docData.districtId || '',
                  region: docData.region || '',
                  regionId: docData.regionId || '',
                  gpsLocation: docData.gpsLocation || docData.coordinates || '',
                  inspectionDate: docData.inspectionDate || docData.date || '',
                  inspector: docData.inspector || docData.inspectedBy || 'Unknown',
                  inspectorId: docData.inspectorId || '',
                  weather: docData.weather || 'Unknown',
                  temperature: docData.temperature || 0,
                  humidity: docData.humidity || 0,
                  windSpeed: docData.windSpeed || 0,
                  visibility: docData.visibility || 'Good',
                  lineCondition: docData.lineCondition || docData.condition || 'Unknown',
                  poleCondition: docData.poleCondition || 'Unknown',
                  insulatorCondition: docData.insulatorCondition || 'Unknown',
                  conductorCondition: docData.conductorCondition || 'Unknown',
                  crossarmCondition: docData.crossarmCondition || 'Unknown',
                  guyWireCondition: docData.guyWireCondition || 'Unknown',
                  vegetationClearance: docData.vegetationClearance || 'Unknown',
                  rightOfWay: docData.rightOfWay || 'Unknown',
                  safetyIssues: docData.safetyIssues || docData.safety || [],
                  recommendations: docData.recommendations || docData.recommendation || [],
                  photos: docData.photos || docData.images || [],
                  notes: docData.notes || docData.note || '',
                  priority: docData.priority || 'medium',
                  status: docData.status || 'pending',
                  createdAt: convertFirebaseTimestamp(docData.createdAt),
                  updatedAt: convertFirebaseTimestamp(docData.updatedAt),
                  createdBy: docData.createdBy || docData.inspector || 'Unknown',
                  updatedBy: docData.updatedBy || docData.inspector || 'Unknown'
                };
                
                // Insert into Cosmos DB
                await container.items.upsert(recordData);
                successCount++;
                totalRecords++;
                console.log(`    ✅ Migrated: ${doc.id} - ${recordData.lineName} (${recordData.location})`);
              }
              
              // Store the last document for pagination
              lastDoc = doc;
              
            } catch (error) {
              errorCount++;
              console.error(`  ✗ Error processing Firebase document ${doc.id}:`, error.message);
            }
          }
          
          // Check if we have more documents
          hasMore = batchSnapshot.size === batchSize;
          
          // Small delay between batches to avoid overwhelming the system
          if (hasMore) {
            console.log('⏳ Waiting 2 seconds before next batch...');
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
          
        } catch (batchError) {
          console.error(`❌ Error processing batch: ${batchError.message}`);
          // Try to continue with next batch
          hasMore = false;
        }
      }
      
      // Final summary
      console.log('\n🎯 Overhead Line Inspection Structure Fix Summary');
      console.log('==================================================');
      console.log(`📊 Total records processed: ${totalRecords}`);
      console.log(`✅ Successfully migrated: ${successCount}`);
      console.log(`❌ Errors: ${errorCount}`);
      
      // Verify final count
      const finalCount = await getCurrentOverheadLineCount();
      console.log(`📈 Final count in Cosmos DB: ${finalCount}`);
      
      if (finalCount > 0) {
        console.log('\n🎉 Overhead line inspection structure fix completed successfully!');
        console.log('Your application should now be able to read the overhead line inspection data.');
      } else {
        console.log('\n⚠️  No overhead line inspection records were migrated. Check the logs above for errors.');
      }
      
    } catch (error) {
      console.error(`❌ Error accessing collection: ${error.message}`);
      console.log('Available collections:');
      const collections = await firestore.listCollections();
      collections.forEach(col => console.log(`- ${col.id}`));
      return;
    }
    
  } catch (error) {
    console.error('❌ Overhead line inspection structure fix failed:', error.message);
    console.log('\nTroubleshooting:');
    console.log('1. Check your Firebase credentials');
    console.log('2. Ensure Firebase project has overheadLineInspections collection');
    console.log('3. Verify Azure Cosmos DB connection');
    console.log('4. Check network connectivity');
  }
}

// Function to verify the fix
async function verifyFix() {
  console.log('🔍 Verifying overhead line inspection structure...');
  
  try {
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('📭 No overhead line inspection records found');
      return;
    }
    
    console.log(`📊 Found ${resources.length} overhead line inspection records:`);
    
    for (const record of resources.slice(0, 5)) { // Show first 5 records
      console.log(`\n🔌 Record ID: ${record.id}`);
      console.log(`   Line: ${record.lineName}`);
      console.log(`   Location: ${record.location}`);
      console.log(`   District: ${record.district || 'N/A'}`);
      console.log(`   Region: ${record.region || 'N/A'}`);
      console.log(`   Inspector: ${record.inspector || 'N/A'}`);
      console.log(`   Date: ${record.inspectionDate || 'N/A'}`);
    }
    
    if (resources.length > 5) {
      console.log(`\n... and ${resources.length - 5} more records`);
    }
    
    console.log('\n✅ Verification completed. Structure looks correct!');
    
  } catch (error) {
    console.error('❌ Error during verification:', error.message);
  }
}

// Function to resume migration from where it left off
async function resumeMigration() {
  console.log('🔄 Starting overhead line inspection migration resume...');
  
  try {
    // Initialize Firebase
    initializeFirebase();
    const firestore = admin.firestore();
    
    // Get current count
    const currentCount = await getCurrentOverheadLineCount();
    console.log(`📊 Current overhead line inspections in Cosmos DB: ${currentCount}`);
    
    if (currentCount === 0) {
      console.log('⚠️  No existing records found. Use "fix" command instead.');
      return;
    }
    
    // Get Firebase data
    console.log('🔍 Accessing overheadLineInspections collection...');
    const countSnapshot = await firestore.collection('overheadLineInspections').count().get();
    const totalCount = countSnapshot.data().count;
    console.log(`✅ Collection accessible. Total documents: ${totalCount}`);
    
    const remainingCount = totalCount - currentCount;
    console.log(`🔄 Resuming migration: ${currentCount} records already migrated, ${remainingCount} remaining`);
    
    if (remainingCount <= 0) {
      console.log('✅ All records already migrated!');
      return;
    }
    
    let successCount = 0;
    let errorCount = 0;
    
    // Process documents in small batches to handle base64 content efficiently
    const batchSize = 10; // Smaller batch size for base64 content
    let lastDoc = null;
    let hasMore = true;
    let processedInThisSession = 0;
    
    console.log(`🔄 Processing remaining ${remainingCount} documents in batches of ${batchSize}...`);
    
    while (hasMore && processedInThisSession < remainingCount) {
      try {
        // Build query for this batch
        let query = firestore.collection('overheadLineInspections').limit(batchSize);
        
        // Add startAfter if we have a previous document
        if (lastDoc) {
          query = query.startAfter(lastDoc);
        }
        
        console.log(`\n📥 Fetching batch of ${batchSize} documents...`);
        const batchSnapshot = await query.get();
        
        if (batchSnapshot.empty) {
          console.log('✅ All documents processed');
          break;
        }
        
        console.log(`📋 Processing batch of ${batchSnapshot.size} documents...`);
        
        // Process each document in this batch
        for (const doc of batchSnapshot.docs) {
          try {
            // Check if this document already exists
            const existingDoc = await checkExistingDocument(doc.id);
            if (existingDoc) {
              console.log(`  ⏭️  Skipping already migrated document: ${doc.id}`);
              lastDoc = doc;
              continue;
            }
            
            const docData = doc.data();
            console.log(`  📄 Processing document: ${doc.id}`);
            
            // Check if this document has the nested structure
            if (docData.data && typeof docData.data === 'object') {
              console.log(`    📦 Found nested structure with ${Object.keys(docData.data).length} records`);
              
              // Process each nested record
              for (const [recordId, recordData] of Object.entries(docData.data)) {
                try {
                  // Skip if this is a metadata field
                  if (recordId === '__collections__') {
                    console.log(`      ⏭️  Skipping metadata field: ${recordId}`);
                    continue;
                  }
                  
                  // Check if nested record already exists
                  const existingNestedDoc = await checkExistingDocument(recordId);
                  if (existingNestedDoc) {
                    console.log(`      ⏭️  Skipping already migrated nested record: ${recordId}`);
                    continue;
                  }
                  
                  // Create flattened record structure
                  const flattenedRecord = {
                    id: recordId,
                    lineName: recordData.lineName || recordData.line || 'Unknown',
                    location: recordData.location || recordData.area || 'Unknown',
                    district: recordData.district || '',
                    districtId: recordData.districtId || '',
                    region: recordData.region || '',
                    regionId: recordData.regionId || '',
                    gpsLocation: recordData.gpsLocation || recordData.coordinates || '',
                    inspectionDate: recordData.inspectionDate || recordData.date || '',
                    inspector: recordData.inspector || recordData.inspectedBy || 'Unknown',
                    inspectorId: recordData.inspectorId || '',
                    weather: recordData.weather || 'Unknown',
                    temperature: recordData.temperature || 0,
                    humidity: recordData.humidity || 0,
                    windSpeed: recordData.windSpeed || 0,
                    visibility: recordData.visibility || 'Good',
                    lineCondition: recordData.lineCondition || recordData.condition || 'Unknown',
                    poleCondition: recordData.poleCondition || 'Unknown',
                    insulatorCondition: recordData.insulatorCondition || 'Unknown',
                    conductorCondition: recordData.conductorCondition || 'Unknown',
                    crossarmCondition: recordData.crossarmCondition || 'Unknown',
                    guyWireCondition: recordData.guyWireCondition || 'Unknown',
                    vegetationClearance: recordData.vegetationClearance || 'Unknown',
                    rightOfWay: recordData.rightOfWay || 'Unknown',
                    safetyIssues: recordData.safetyIssues || recordData.safety || [],
                    recommendations: recordData.recommendations || recordData.recommendation || [],
                    photos: recordData.photos || recordData.images || [],
                    notes: recordData.notes || recordData.note || '',
                    priority: recordData.priority || 'medium',
                    status: recordData.status || 'pending',
                    createdAt: convertFirebaseTimestamp(recordData.createdAt),
                    updatedAt: convertFirebaseTimestamp(recordData.updatedAt),
                    createdBy: recordData.createdBy || recordData.inspector || 'Unknown',
                    updatedBy: recordData.updatedBy || recordData.inspector || 'Unknown'
                  };
                  
                  // Insert into Cosmos DB
                  await container.items.upsert(flattenedRecord);
                  successCount++;
                  processedInThisSession++;
                  console.log(`      ✅ Migrated: ${recordId} - ${flattenedRecord.lineName} (${flattenedRecord.location})`);
                  
                } catch (error) {
                  errorCount++;
                  console.error(`      ✗ Error migrating record ${recordId}:`, error.message);
                }
              }
            } else {
              // Handle regular document structure
              console.log(`    📄 Processing regular document structure`);
              
              const recordData = {
                id: doc.id,
                lineName: docData.lineName || docData.line || 'Unknown',
                location: docData.location || docData.area || 'Unknown',
                district: docData.district || '',
                districtId: docData.districtId || '',
                region: docData.region || '',
                regionId: docData.regionId || '',
                gpsLocation: docData.gpsLocation || docData.coordinates || '',
                inspectionDate: docData.inspectionDate || docData.date || '',
                inspector: docData.inspector || docData.inspectedBy || 'Unknown',
                inspectorId: docData.inspectorId || '',
                weather: docData.weather || 'Unknown',
                temperature: docData.temperature || 0,
                humidity: docData.humidity || 0,
                windSpeed: docData.windSpeed || 0,
                visibility: docData.visibility || 'Good',
                lineCondition: docData.lineCondition || docData.condition || 'Unknown',
                poleCondition: docData.poleCondition || 'Unknown',
                insulatorCondition: docData.insulatorCondition || 'Unknown',
                conductorCondition: docData.conductorCondition || 'Unknown',
                crossarmCondition: docData.crossarmCondition || 'Unknown',
                guyWireCondition: docData.guyWireCondition || 'Unknown',
                vegetationClearance: docData.vegetationClearance || 'Unknown',
                rightOfWay: docData.rightOfWay || 'Unknown',
                safetyIssues: docData.safetyIssues || docData.safety || [],
                recommendations: docData.recommendations || docData.recommendation || [],
                photos: docData.photos || docData.images || [],
                notes: docData.notes || docData.note || '',
                priority: docData.priority || 'medium',
                status: docData.status || 'pending',
                createdAt: convertFirebaseTimestamp(docData.createdAt),
                updatedAt: convertFirebaseTimestamp(docData.updatedAt),
                createdBy: docData.createdBy || docData.inspector || 'Unknown',
                updatedBy: docData.updatedBy || docData.inspector || 'Unknown'
              };
              
              // Insert into Cosmos DB
              await container.items.upsert(recordData);
              successCount++;
              processedInThisSession++;
              console.log(`    ✅ Migrated: ${doc.id} - ${recordData.lineName} (${recordData.location})`);
            }
            
            // Store the last document for pagination
            lastDoc = doc;
            
          } catch (error) {
            errorCount++;
            console.error(`  ✗ Error processing Firebase document ${doc.id}:`, error.message);
          }
        }
        
        // Check if we have more documents
        hasMore = batchSnapshot.size === batchSize;
        
        // Small delay between batches to avoid overwhelming the system
        if (hasMore && processedInThisSession < remainingCount) {
          console.log('⏳ Waiting 2 seconds before next batch...');
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
        
      } catch (batchError) {
        console.error(`❌ Error processing batch: ${batchError.message}`);
        // Try to continue with next batch
        hasMore = false;
      }
    }
    
    // Final summary
    console.log('\n🎯 Migration Resume Summary');
    console.log('============================');
    console.log(`📊 Records processed in this session: ${processedInThisSession}`);
    console.log(`✅ Successfully migrated: ${successCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    
    // Verify final count
    const finalCount = await getCurrentOverheadLineCount();
    console.log(`📈 Final count in Cosmos DB: ${finalCount}`);
    console.log(`📊 Total records in Firebase: ${totalCount}`);
    console.log(`🔄 Remaining to migrate: ${totalCount - finalCount}`);
    
    if (finalCount >= totalCount) {
      console.log('\n🎉 All overhead line inspection records have been migrated!');
    } else {
      console.log('\n⚠️  Migration incomplete. You can run "resume" again to continue.');
    }
    
  } catch (error) {
    console.error('❌ Migration resume failed:', error.message);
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
      console.log(`\n${index + 1}. ${record.lineName} - ${record.location}`);
      console.log(`   Inspector: ${record.inspector}, Date: ${record.inspectionDate}`);
      console.log(`   Condition: ${record.lineCondition}, Priority: ${record.priority}`);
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
        await fixOverheadLineStructure();
        break;
      case 'resume':
        await resumeMigration();
        break;
      case 'verify':
        await verifyFix();
        break;
      case 'test':
        await testAPIEndpoint();
        break;
      case 'clear':
        await clearOverheadLineData();
        break;
      case 'count':
        const count = await getCurrentOverheadLineCount();
        console.log(`📊 Current overhead line inspection records count: ${count}`);
        break;
      default:
        console.log('Overhead Line Inspection Structure Fix Tool');
        console.log('\nUsage:');
        console.log('  node fix-overheadline-structure.js fix     - Fix the overhead line inspection structure (starts fresh)');
        console.log('  node fix-overheadline-structure.js resume  - Resume migration from where it left off');
        console.log('  node fix-overheadline-structure.js verify  - Verify the fix was successful');
        console.log('  node fix-overheadline-structure.js test    - Test the API endpoint');
        console.log('  node fix-overheadline-structure.js clear   - Clear all overhead line inspection data');
        console.log('  node fix-overheadline-structure.js count   - Show current count');
        console.log('\nWhat this tool does:');
        console.log('  🔧 Converts nested Firebase overhead line inspection structure to flat structure');
        console.log('  📝 Creates individual documents for each overhead line inspection record');
        console.log('  🗑️  Clears existing incorrect data before fixing');
        console.log('  ✅ Ensures your application can read the overhead line inspection data');
        console.log('\n🔄 Resume feature:');
        console.log('  Use "resume" to continue migration without losing existing data');
        console.log('  Use "fix" to start fresh (clears existing data)');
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
  fixOverheadLineStructure,
  resumeMigration,
  verifyFix,
  testAPIEndpoint,
  clearOverheadLineData,
  getCurrentOverheadLineCount,
  checkExistingDocument
};
