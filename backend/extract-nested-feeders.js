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

// Function to extract and structure individual feeder records
function extractFeederRecord(feederId, feederData) {
  return {
    id: feederId,
    name: feederData.name || '',
    bsp: feederData.bspPss || '', // Map bspPss to bsp
    bspPss: feederData.bspPss || '', // Keep bspPss for backward compatibility
    regionId: feederData.regionId || '',
    districtId: feederData.districtId || '',
    region: feederData.region || '',
    district: feederData.district || '',
    voltageLevel: feederData.voltageLevel || '',
    status: feederData.status || 'active',
    createdAt: convertFirebaseTimestamp(feederData.createdAt),
    updatedAt: convertFirebaseTimestamp(feederData.updatedAt),
    
    // Additional fields
    feederType: feederData.feederType || '',
    capacity: feederData.capacity || null,
    currentLoad: feederData.currentLoad || null,
    location: feederData.location || '',
    coordinates: feederData.coordinates || null,
    description: feederData.description || '',
    notes: feederData.notes || '',
    isActive: feederData.isActive !== undefined ? feederData.isActive : true
  };
}

// Function to extract nested feeders and create individual records
async function extractNestedFeeders() {
  console.log('🔧 Starting nested feeder extraction...');
  
  try {
    // Get the single document that contains nested feeders
    const { resources } = await container.items.readAll().fetchAll();
    
    if (resources.length === 0) {
      console.log('No feeder documents found in Cosmos DB container');
      return 0;
    }
    
    if (resources.length > 1) {
      console.log('⚠️  Multiple feeder documents found. This script expects a single document with nested feeders.');
      return 0;
    }
    
    const mainDocument = resources[0];
    console.log(`📊 Found main document with ID: ${mainDocument.id}`);
    
    // Extract all nested feeder objects (excluding Cosmos DB metadata fields)
    const nestedFeeders = {};
    const cosmosFields = ['id', '_rid', '_self', '_etag', '_attachments', '_ts'];
    
    for (const [key, value] of Object.entries(mainDocument)) {
      if (!cosmosFields.includes(key) && typeof value === 'object' && value !== null) {
        nestedFeeders[key] = value;
      }
    }
    
    console.log(`🔍 Found ${Object.keys(nestedFeeders).length} nested feeders to extract`);
    
    if (Object.keys(nestedFeeders).length === 0) {
      console.log('No nested feeders found in the document');
      return 0;
    }
    
    let totalProcessed = 0;
    let totalCreated = 0;
    let totalErrors = 0;
    
    // Process in chunks of 20 records
    const chunkSize = 20;
    const feederIds = Object.keys(nestedFeeders);
    const totalChunks = Math.ceil(feederIds.length / chunkSize);
    
    console.log(`🔄 Processing in ${totalChunks} chunks of ${chunkSize} feeders each`);
    
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const startIndex = chunkIndex * chunkSize;
      const endIndex = Math.min(startIndex + chunkSize, feederIds.length);
      const chunkFeederIds = feederIds.slice(startIndex, endIndex);
      
      console.log(`\n📦 Processing chunk ${chunkIndex + 1}/${totalChunks} (feeders ${startIndex + 1}-${endIndex})`);
      
      for (const feederId of chunkFeederIds) {
        try {
          totalProcessed++;
          const feederData = nestedFeeders[feederId];
          
          console.log(`  📄 Processing nested feeder: ${feederId} (${totalProcessed}/${feederIds.length})`);
          
          // Extract and structure the feeder record
          const extractedFeeder = extractFeederRecord(feederId, feederData);
          
          // Check if this feeder already exists as a separate record
          try {
            const existingFeeder = await container.item(feederId, feederId).read();
            if (existingFeeder.resource) {
              console.log(`    ⚠️  Feeder ${feederId} already exists as separate record, skipping`);
              continue;
            }
          } catch (error) {
            // Feeder doesn't exist, we can create it
          }
          
          // Create the new feeder record
          await container.items.create(extractedFeeder);
          
          console.log(`    ✅ Successfully created feeder: ${feederId}`);
          totalCreated++;
          
        } catch (feederError) {
          console.error(`  ❌ Error processing feeder ${feederId}: ${feederError.message}`);
          totalErrors++;
        }
      }
      
      // Take a break between chunks
      if (chunkIndex < totalChunks - 1) {
        console.log(`\n⏳ Chunk ${chunkIndex + 1} completed. Taking a break before next chunk...`);
        console.log(`📊 Progress: ${totalProcessed}/${feederIds.length} feeders processed, ${totalCreated} created`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    // After creating all individual feeders, delete the original nested document
    if (totalCreated > 0) {
      console.log('\n🗑️  Cleaning up original nested document...');
      try {
        await container.item(mainDocument.id, mainDocument.id).delete();
        console.log('✅ Original nested document deleted successfully');
      } catch (deleteError) {
        console.error('⚠️  Warning: Could not delete original nested document:', deleteError.message);
      }
    }
    
    // Final summary
    console.log('\n🎯 Nested Feeder Extraction Summary');
    console.log('===================================');
    console.log(`📊 Total nested feeders processed: ${totalProcessed}`);
    console.log(`🆕 Total new feeder records created: ${totalCreated}`);
    console.log(`❌ Total errors: ${totalErrors}`);
    
    if (totalCreated > 0) {
      console.log('\n🎉 Feeder extraction completed successfully!');
      console.log('All nested feeders have been extracted into individual records.');
      console.log('The original nested document has been cleaned up.');
      console.log('\n📋 New structure:');
      console.log('   - Each feeder is now a separate document');
      console.log('   - Proper fields: id, name, bsp, bspPss, regionId, districtId');
      console.log('   - Timestamps: createdAt, updatedAt');
      console.log('   - Application-compatible format');
    } else {
      console.log('\n⚠️  No feeders were extracted. Check the logs above for details.');
    }
    
    return totalCreated;
    
  } catch (error) {
    console.error('❌ Nested feeder extraction failed:', error.message);
    throw error;
  }
}

// Function to show current feeder structure
async function showCurrentFeederStructure() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    console.log(`📊 Current feeders in Cosmos DB: ${resources.length}`);
    
    if (resources.length > 0) {
      console.log('\n📋 Sample feeder structure:');
      const sample = resources[0];
      console.log(JSON.stringify(sample, null, 2));
      
      // Check if this is a nested structure or individual feeders
      const hasNestedFeeders = Object.keys(sample).some(key => 
        !['id', '_rid', '_self', '_etag', '_attachments', '_ts'].includes(key) &&
        typeof sample[key] === 'object' && sample[key] !== null
      );
      
      if (hasNestedFeeders) {
        console.log('\n🔍 Structure Analysis:');
        console.log('   ❌ This appears to be a nested feeder structure');
        console.log('   📋 Need to extract individual feeders from nested objects');
        console.log('   🚀 Run the extract command to fix this');
      } else {
        console.log('\n🔍 Structure Analysis:');
        console.log('   ✅ This appears to be individual feeder records');
        console.log('   📋 Check if fields match application interface requirements');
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
      case 'extract':
        await extractNestedFeeders();
        break;
      case 'check':
        await showCurrentFeederStructure();
        break;
      default:
        console.log('Nested Feeder Extraction Tool');
        console.log('\nUsage:');
        console.log('  node extract-nested-feeders.js extract  - Extract nested feeders into individual records');
        console.log('  node extract-nested-feeders.js check    - Check current feeder structure');
        console.log('\nWhat this tool does:');
        console.log('  🔧 Extracts nested feeders from a single document');
        console.log('  📱 Creates individual feeder records for each nested feeder');
        console.log('  ⏰ Converts Firebase timestamps to ISO strings');
        console.log('  🗑️  Cleans up the original nested document');
        console.log('  ✅ Ensures proper structure for your application');
        console.log('\n📋 Expected result:');
        console.log('   - Each feeder becomes a separate document');
        console.log('   - Proper fields: id, name, bsp, bspPss, regionId, districtId');
        console.log('   - Timestamps: createdAt, updatedAt');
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
  extractNestedFeeders,
  showCurrentFeederStructure
};
