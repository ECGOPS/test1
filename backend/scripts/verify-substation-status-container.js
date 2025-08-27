const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

// Initialize Cosmos DB client
const cosmosClient = new CosmosClient({
  endpoint: process.env.COSMOS_DB_ENDPOINT,
  key: process.env.COSMOS_DB_KEY
});

const database = cosmosClient.database(process.env.COSMOS_DB_DATABASE);

async function verifySubstationStatusContainer() {
  try {
    console.log('🔍 Verifying substationStatus container...');
    
    // Check if container exists
    const { resource: container } = await database.container('substationStatus').read();
    
    if (!container) {
      console.log('❌ substationStatus container not found');
      return;
    }
    
    console.log('✅ substationStatus container found');
    console.log('📊 Container details:', {
      id: container.id,
      partitionKey: container.partitionKey,
      indexingPolicy: container.indexingPolicy
    });
    
    // Read all items from the container
    const { resources } = await database.container('substationStatus').items.readAll().fetchAll();
    
    console.log(`📝 Container contains ${resources.length} items:`);
    
    resources.forEach((item, index) => {
      console.log(`\n--- Item ${index + 1} ---`);
      console.log('ID:', item.id);
      console.log('Substation Name:', item.substationName);
      console.log('Substation Number:', item.substationNumber);
      console.log('Status:', item.status);
      console.log('Region:', item.region);
      console.log('District:', item.district);
      console.log('Inspector:', item.inspector?.name);
      console.log('Created:', item.createdAt);
      console.log('Updated:', item.updatedAt);
    });
    
    console.log('\n🎉 Verification completed successfully!');
    
  } catch (error) {
    console.error('❌ Error verifying substationStatus container:', error);
    throw error;
  }
}

// Run the verification
if (require.main === module) {
  verifySubstationStatusContainer()
    .then(() => {
      console.log('✅ Verification completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Verification failed:', error);
      process.exit(1);
    });
}

module.exports = { verifySubstationStatusContainer };
