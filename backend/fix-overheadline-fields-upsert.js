const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

const client = new CosmosClient({ endpoint: process.env.COSMOS_DB_ENDPOINT, key: process.env.COSMOS_DB_KEY });
const database = client.database(process.env.COSMOS_DB_DATABASE);
const container = database.container('overheadLineInspections');

// Default values for missing fields
const DEFAULT_VALUES = {
  feederName: 'Unknown Feeder',
  voltageLevel: '11kV', // Default voltage level
  referencePole: 'P001', // Default reference pole
  estimatedLength: 1.0 // Default estimated length in km
};

async function fixOverheadLineMissingFields() {
  try {
    console.log('🔍 Fetching all overhead line inspections...');
    const { resources } = await container.items.readAll().fetchAll();
    console.log(`📊 Found ${resources.length} inspections to process`);
    
    let totalFixed = 0;
    let totalSkipped = 0;
    let totalErrors = 0;
    const batchSize = 5; // Smaller batch size to avoid timeouts
    const totalBatches = Math.ceil(resources.length / batchSize);
    
    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      const startIndex = batchIndex * batchSize;
      const endIndex = Math.min(startIndex + batchSize, resources.length);
      const batch = resources.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing batch ${batchIndex + 1}/${totalBatches} (records ${startIndex + 1}-${endIndex})`);
      
      for (const inspection of batch) {
        try {
          let needsUpdate = false;
          const updates = {};
          
          // Check and add missing fields
          if (!inspection.feederName && !inspection.feeder_name) {
            updates.feederName = DEFAULT_VALUES.feederName;
            needsUpdate = true;
          }
          
          if (!inspection.voltageLevel && !inspection.voltage_level) {
            updates.voltageLevel = DEFAULT_VALUES.voltageLevel;
            needsUpdate = true;
          }
          
          if (!inspection.referencePole && !inspection.reference_pole) {
            updates.referencePole = DEFAULT_VALUES.referencePole;
            needsUpdate = true;
          }
          
          if (!inspection.estimatedLength && !inspection.estimated_length) {
            updates.estimatedLength = DEFAULT_VALUES.estimatedLength;
            needsUpdate = true;
          }
          
          if (needsUpdate) {
            // Create updated document
            const updatedInspection = { ...inspection, ...updates };
            
            // Remove Cosmos DB metadata that might cause issues
            delete updatedInspection._rid;
            delete updatedInspection._self;
            delete updatedInspection._etag;
            delete updatedInspection._attachments;
            delete updatedInspection._ts;
            
            // Use upsert instead of replace to avoid 404 errors
            await container.items.upsert(updatedInspection);
            totalFixed++;
            console.log(`  ✅ Fixed inspection ${inspection.id}: ${Object.keys(updates).join(', ')}`);
          } else {
            totalSkipped++;
            console.log(`  ⏭️  Skipped inspection ${inspection.id}: already has all fields`);
          }
        } catch (error) {
          totalErrors++;
          console.error(`  ❌ Error updating inspection ${inspection.id}:`, error.message);
        }
      }
      
      // Progress update
      console.log(`📊 Progress: ${endIndex}/${resources.length} records processed, ${totalFixed} fixed, ${totalSkipped} skipped, ${totalErrors} errors`);
      
      // Take a longer break between batches to avoid rate limiting
      if (batchIndex < totalBatches - 1) {
        console.log(`⏳ Taking a 3-second break before next batch...`);
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
    }
    
    console.log(`\n🎉 Fix completed!`);
    console.log(`   Total processed: ${resources.length}`);
    console.log(`   Total fixed: ${totalFixed}`);
    console.log(`   Total skipped: ${totalSkipped}`);
    console.log(`   Total errors: ${totalErrors}`);
    
    return { totalFixed, totalSkipped, totalErrors };
    
  } catch (error) {
    console.error('❌ Error fixing overhead line inspections:', error.message);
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
    } else if (command === 'fix') {
      await fixOverheadLineMissingFields();
    } else {
      console.log('Usage:');
      console.log('  node fix-overheadline-fields-upsert.js check  - Check current status');
      console.log('  node fix-overheadline-fields-upsert.js fix   - Fix missing fields');
    }
  } catch (error) {
    console.error('❌ Script failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
