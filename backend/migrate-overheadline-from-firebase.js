const { CosmosClient } = require('@azure/cosmos');
const admin = require('firebase-admin');
require('dotenv').config();

// Initialize Firebase Admin
const serviceAccount = require('../secure/serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const client = new CosmosClient({ endpoint: process.env.COSMOS_DB_ENDPOINT, key: process.env.COSMOS_DB_KEY });
const database = client.database(process.env.COSMOS_DB_DATABASE);
const container = database.container('overheadLineInspections');

function convertFirebaseTimestamp(timestamp) {
  if (!timestamp) {
    return new Date().toISOString();
  }
  if (timestamp._seconds) {
    return new Date(timestamp._seconds * 1000).toISOString();
  }
  if (timestamp.__time__) {
    return timestamp.__time__;
  }
  return new Date().toISOString();
}

function structureOverheadLineData(firebaseData, inspectionId) {
  return {
    id: inspectionId,
    lineName: firebaseData.lineName || firebaseData.line_name || 'Unknown',
    location: firebaseData.location || '',
    district: firebaseData.district || '',
    districtId: firebaseData.districtId || firebaseData.district_id || '',
    region: firebaseData.region || '',
    regionId: firebaseData.regionId || firebaseData.region_id || '',
    gpsLocation: firebaseData.gpsLocation || firebaseData.gps_location || '',
    inspectionDate: firebaseData.inspectionDate || firebaseData.inspection_date || new Date().toISOString().split('T')[0],
    
    // Add the missing required fields from Firebase
    feederName: firebaseData.feederName || firebaseData.feeder_name || 'Unknown Feeder',
    voltageLevel: firebaseData.voltageLevel || firebaseData.voltage_level || '11kV',
    referencePole: firebaseData.referencePole || firebaseData.reference_pole || 'P001',
    estimatedLength: firebaseData.estimatedLength || firebaseData.estimated_length || 1.0,
    
    inspector: firebaseData.inspector || {
      id: firebaseData.inspectorId || '',
      name: firebaseData.inspectorName || '',
      email: firebaseData.inspectorEmail || ''
    },
    inspectorId: firebaseData.inspectorId || firebaseData.inspector_id || '',
    weather: firebaseData.weather || 'Unknown',
    temperature: firebaseData.temperature || 0,
    humidity: firebaseData.humidity || 0,
    windSpeed: firebaseData.windSpeed || firebaseData.wind_speed || 0,
    visibility: firebaseData.visibility || 'Good',
    lineCondition: firebaseData.lineCondition || firebaseData.line_condition || 'Unknown',
    poleCondition: firebaseData.poleCondition || firebaseData.pole_condition || {
      tilted: false,
      rotten: false,
      burnt: false,
      substandard: false,
      conflictWithLV: false,
      notes: ''
    },
    insulatorCondition: firebaseData.insulatorCondition || firebaseData.insulator_condition || {
      insulatorType: '',
      brokenOrCracked: false,
      burntOrFlashOver: false,
      shattered: false,
      defectiveBinding: false,
      notes: ''
    },
    conductorCondition: firebaseData.conductorCondition || firebaseData.conductor_condition || {
      looseConnectors: false,
      weakJumpers: false,
      burntLugs: false,
      saggedLine: false,
      undersized: false,
      notes: ''
    },
    crossarmCondition: firebaseData.crossarmCondition || firebaseData.crossarm_condition || 'Unknown',
    guyWireCondition: firebaseData.guyWireCondition || firebaseData.guy_wire_condition || 'Unknown',
    vegetationClearance: firebaseData.vegetationClearance || firebaseData.vegetation_clearance || 'Unknown',
    rightOfWay: firebaseData.rightOfWay || firebaseData.right_of_way || 'Unknown',
    safetyIssues: firebaseData.safetyIssues || firebaseData.safety_issues || [],
    recommendations: firebaseData.recommendations || [],
    photos: firebaseData.photos || [],
    notes: firebaseData.notes || '',
    priority: firebaseData.priority || 'medium',
    status: firebaseData.status || 'pending',
    createdAt: convertFirebaseTimestamp(firebaseData.createdAt),
    updatedAt: convertFirebaseTimestamp(firebaseData.updatedAt),
    createdBy: firebaseData.createdBy || firebaseData.created_by || {
      id: '',
      name: '',
      email: ''
    },
    updatedBy: firebaseData.updatedBy || firebaseData.updated_by || {
      id: '',
      name: '',
      email: ''
    }
  };
}

async function migrateOverheadLineInspections() {
  try {
    console.log('🔥 Fetching overhead line inspections from Firebase...');
    const db = admin.firestore();
    const snapshot = await db.collection('overheadLineInspections').get();
    
    console.log(`📊 Found ${snapshot.docs.length} inspections in Firebase`);
    
    if (snapshot.docs.length === 0) {
      console.log('❌ No inspections found in Firebase');
      return;
    }
    
    // Clear existing data in Cosmos DB
    console.log('🗑️  Clearing existing data in Cosmos DB...');
    const { resources: existingData } = await container.items.readAll().fetchAll();
    for (const item of existingData) {
      try {
        await container.item(item.id, item._rid).delete();
      } catch (error) {
        console.log(`  ⚠️  Could not delete ${item.id}: ${error.message}`);
      }
    }
    console.log(`✅ Cleared ${existingData.length} existing records`);
    
    // Migrate data in batches
    let totalMigrated = 0;
    let totalErrors = 0;
    const batchSize = 10;
    const totalBatches = Math.ceil(snapshot.docs.length / batchSize);
    
    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const startIndex = batchIndex * batchSize;
      const endIndex = Math.min(startIndex + batchSize, snapshot.docs.length);
      const batch = snapshot.docs.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing batch ${batchIndex + 1}/${totalBatches} (records ${startIndex + 1}-${endIndex})`);
      
      for (const doc of batch) {
        try {
          const firebaseData = doc.data();
          const inspectionId = doc.id;
          
          const structuredData = structureOverheadLineData(firebaseData, inspectionId);
          
          await container.items.create(structuredData);
          totalMigrated++;
          console.log(`  ✅ Migrated inspection ${inspectionId}`);
          
        } catch (error) {
          totalErrors++;
          console.error(`  ❌ Error migrating inspection ${doc.id}:`, error.message);
        }
      }
      
      console.log(`📊 Progress: ${endIndex}/${snapshot.docs.length} records processed, ${totalMigrated} migrated, ${totalErrors} errors`);
      
      // Take a break between batches
      if (batchIndex < totalBatches - 1) {
        console.log(`⏳ Taking a 2-second break before next batch...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    console.log(`\n🎉 Migration completed!`);
    console.log(`   Total from Firebase: ${snapshot.docs.length}`);
    console.log(`   Total migrated: ${totalMigrated}`);
    console.log(`   Total errors: ${totalErrors}`);
    
    return { totalMigrated, totalErrors };
    
  } catch (error) {
    console.error('❌ Error migrating overhead line inspections:', error.message);
    throw error;
  }
}

// Function to check current status
async function checkStatus() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    let missingFieldsCount = 0;
    let completeCount = 0;
    
    resources.forEach(inspection => {
      const hasFeederName = inspection.feederName || inspection.feeder_name;
      const hasVoltageLevel = inspection.voltageLevel || inspection.voltage_level;
      const hasReferencePole = inspection.referencePole || inspection.reference_pole;
      const hasEstimatedLength = inspection.estimatedLength || inspection.estimated_length;
      
      if (!hasFeederName || !hasVoltageLevel || !hasReferencePole || !hasEstimatedLength) {
        missingFieldsCount++;
      } else {
        completeCount++;
      }
    });
    
    console.log(`📊 Status Check:`);
    console.log(`   Total inspections: ${resources.length}`);
    console.log(`   Complete (all fields): ${completeCount}`);
    console.log(`   Missing fields: ${missingFieldsCount}`);
    
    if (resources.length > 0) {
      console.log('\n📋 Sample inspection structure:');
      const sample = resources[0];
      console.log(JSON.stringify(sample, null, 2));
    }
    
    return { total: resources.length, complete: completeCount, missing: missingFieldsCount };
  } catch (error) {
    console.error('❌ Error checking status:', error.message);
    throw error;
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    if (command === 'check') {
      await checkStatus();
    } else if (command === 'migrate') {
      await migrateOverheadLineInspections();
    } else {
      console.log('Usage:');
      console.log('  node migrate-overheadline-from-firebase.js check    - Check current status');
      console.log('  node migrate-overheadline-from-firebase.js migrate  - Migrate from Firebase');
    }
  } catch (error) {
    console.error('❌ Script failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
