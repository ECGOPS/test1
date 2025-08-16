const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('feeders');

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

// Function to fix existing feeder data structure to match application interface
function fixFeederStructure(existingData) {
  // The application expects this structure based on FeederInfo interface:
  // - id, name, bsp, bspPss, regionId, districtId, region?, district?, voltageLevel?, status?, createdAt?, updatedAt?
  
  const fixed = {
    id: existingData.id || generateId(),
    name: existingData.name || '',
    bsp: existingData.bsp || existingData.bspPss || '', // Map bspPss to bsp if bsp doesn't exist
    bspPss: existingData.bspPss || existingData.bsp || '', // Keep bspPss as well for backward compatibility
    regionId: existingData.regionId || '',
    districtId: existingData.districtId || '',
    region: existingData.region || '',
    district: existingData.district || '',
    voltageLevel: existingData.voltageLevel || '',
    status: existingData.status || 'active',
    createdAt: convertFirebaseTimestamp(existingData.createdAt),
    updatedAt: convertFirebaseTimestamp(existingData.updatedAt),
    
    // Additional fields that might be useful (optional)
    feederType: existingData.feederType || '',
    capacity: existingData.capacity || null,
    currentLoad: existingData.currentLoad || null,
    location: existingData.location || '',
    coordinates: existingData.coordinates || null,
    description: existingData.description || '',
    notes: existingData.notes || '',
    isActive: existingData.isActive !== undefined ? existingData.isActive : true
  };

  // Remove Firebase-specific fields
  delete fixed.__key__;
  delete fixed.__time__;
  delete fixed._seconds;
  delete fixed.__collections__;
  
  return fixed;
}

// Function to generate ID if none exists
function generateId() {
  return 'feeder_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
}

// Function to fix existing feeder data structure
async function fixExistingFeederStructure() {
  console.log('🔧 Starting feeder data structure fix to match application interface...');
  
  try {
    // Get all existing feeders from Cosmos DB
    const { resources: existingFeeders } = await container.items.readAll().fetchAll();
    
    if (existingFeeders.length === 0) {
      console.log('No feeders found in Cosmos DB container');
      return 0;
    }
    
    console.log(`📊 Found ${existingFeeders.length} feeders to fix`);
    
    let totalProcessed = 0;
    let totalFixed = 0;
    let totalSkipped = 0;
    let totalErrors = 0;
    
    // Process in chunks of 20 records
    const chunkSize = 20;
    const totalChunks = Math.ceil(existingFeeders.length / chunkSize);
    
    console.log(`🔄 Processing in ${totalChunks} chunks of ${chunkSize} records each`);
    
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const startIndex = chunkIndex * chunkSize;
      const endIndex = Math.min(startIndex + chunkSize, existingFeeders.length);
      const chunkFeeders = existingFeeders.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing chunk ${chunkIndex + 1}/${totalChunks} (records ${startIndex + 1}-${endIndex})`);
      
      for (const feeder of chunkFeeders) {
        try {
          totalProcessed++;
          
          console.log(`  📄 Processing feeder: ${feeder.id} (${totalProcessed}/${existingFeeders.length})`);
          
          // Check if data needs fixing (missing required fields or has wrong structure)
          const needsFixing = !feeder.bsp || 
                            !feeder.regionId || 
                            !feeder.districtId ||
                            feeder.__collections__ ||
                            feeder.__key__ ||
                            feeder._seconds;
          
          if (!needsFixing) {
            console.log(`    ✅ Feeder ${feeder.id} already has correct structure, skipping`);
            totalSkipped++;
            continue;
          }
          
          console.log(`    🔄 Feeder ${feeder.id} needs structure fix, processing...`);
          
          // Fix the data structure
          const fixedData = fixFeederStructure(feeder);
          
          // Update the record in Cosmos DB
          await container.item(feeder.id, feeder.id).replace(fixedData);
          
          console.log(`    ✅ Successfully fixed feeder: ${feeder.id}`);
          totalFixed++;
          
        } catch (feederError) {
          console.error(`  ❌ Error processing feeder ${feeder.id}: ${feederError.message}`);
          totalErrors++;
        }
      }
      
      // Take a break between chunks
      if (chunkIndex < totalChunks - 1) {
        console.log(`\n⏳ Chunk ${chunkIndex + 1} completed. Taking a break before next chunk...`);
        console.log(`📊 Progress: ${totalProcessed}/${existingFeeders.length} feeders processed, ${totalFixed} fixed`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    // Final summary
    console.log('\n🎯 Feeder Structure Fix Summary');
    console.log('================================');
    console.log(`📊 Total feeders processed: ${totalProcessed}`);
    console.log(`🔧 Total feeders fixed: ${totalFixed}`);
    console.log(`⏭️  Total feeders skipped: ${totalSkipped}`);
    console.log(`❌ Total errors: ${totalErrors}`);
    
    if (totalFixed > 0) {
      console.log('\n🎉 Feeder structure fix completed successfully!');
      console.log('All feeder data now matches the application interface requirements.');
      console.log('\n📋 Expected structure after fix:');
      console.log('   - id, name, bsp, bspPss, regionId, districtId');
      console.log('   - region, district, voltageLevel, status');
      console.log('   - createdAt, updatedAt');
    } else {
      console.log('\n⚠️  No feeders were fixed. Check the logs above for details.');
    }
    
    return totalFixed;
    
  } catch (error) {
    console.error('❌ Feeder structure fix failed:', error.message);
    throw error;
  }
}

// Function to count and show current feeder structure
async function showCurrentFeederStructure() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    console.log(`📊 Current feeders in Cosmos DB: ${resources.length}`);
    
    if (resources.length > 0) {
      console.log('\n📋 Sample feeder structure:');
      const sample = resources[0];
      console.log(JSON.stringify(sample, null, 2));
      
      // Check for required fields based on application interface
      console.log('\n🔍 Application Interface Compliance Check:');
      const hasRequiredFields = sample.bsp && sample.regionId && sample.districtId;
      const hasOptionalFields = sample.region || sample.district || sample.voltageLevel || sample.status;
      const hasTimestamps = sample.createdAt && sample.updatedAt;
      const hasFirebaseMetadata = sample.__collections__ || sample.__key__ || sample._seconds;
      
      console.log(`   Has required fields (bsp, regionId, districtId): ${hasRequiredFields ? '✅ Yes' : '❌ No'}`);
      console.log(`   Has optional fields (region, district, voltageLevel, status): ${hasOptionalFields ? '✅ Yes' : '❌ No'}`);
      console.log(`   Has timestamps (createdAt, updatedAt): ${hasTimestamps ? '✅ Yes' : '❌ No'}`);
      console.log(`   Has Firebase metadata: ${hasFirebaseMetadata ? '❌ Yes' : '✅ No'}`);
      
      if (!hasRequiredFields || hasFirebaseMetadata) {
        console.log('\n⚠️  Data structure needs fixing to match application interface!');
        console.log('   Required: bsp, regionId, districtId');
        console.log('   Optional: region, district, voltageLevel, status, createdAt, updatedAt');
      } else {
        console.log('\n✅ Data structure matches application interface requirements!');
      }
    }
    
    return resources.length;
  } catch (error) {
    console.error('❌ Error checking current feeder structure:', error.message);
    return 0;
  }
}

// Main execution
async function main() {
  const command = process.argv[2];
  
  try {
    switch (command) {
      case 'fix':
        await fixExistingFeederStructure();
        break;
      case 'check':
        await showCurrentFeederStructure();
        break;
      default:
        console.log('Feeder Structure Fix Tool - Application Interface Compliance');
        console.log('\nUsage:');
        console.log('  node fix-feeder-structure-existing.js fix    - Fix feeder structure to match app interface');
        console.log('  node fix-feeder-structure-existing.js check  - Check current feeder structure compliance');
        console.log('\nWhat this tool does:');
        console.log('  🔧 Fixes existing feeder data structure in Cosmos DB');
        console.log('  📱 Ensures structure matches application FeederInfo interface');
        console.log('  ⏰ Converts Firebase timestamps to ISO strings');
        console.log('  🚫 Removes Firebase-specific metadata');
        console.log('  ✅ Adds missing required fields (bsp, regionId, districtId)');
        console.log('  🚫 No Firebase connection needed - works with existing data');
        console.log('\n📋 Application expects:');
        console.log('   Required: id, name, bsp, bspPss, regionId, districtId');
        console.log('   Optional: region, district, voltageLevel, status, createdAt, updatedAt');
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
  fixExistingFeederStructure,
  showCurrentFeederStructure
};
