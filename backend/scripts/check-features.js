const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

async function checkFeaturesContainer() {
  try {
    console.log('🔍 Checking features container...');
    
    // Initialize Cosmos DB client
    const client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY
    });
    
    const database = client.database(process.env.COSMOS_DB_DATABASE);
    const featuresContainer = database.container('features');
    
    // List all items in the container
    console.log('📋 Listing all items in features container:');
    const { resources } = await featuresContainer.items.query('SELECT * FROM c').fetchAll();
    
    if (resources.length === 0) {
      console.log('❌ Features container is empty');
    } else {
      resources.forEach((item, index) => {
        console.log(`\n📄 Feature ${index + 1}:`);
        console.log('  ID:', item.id);
        console.log('  Name:', item.name);
        console.log('  Description:', item.description);
        console.log('  Keys:', Object.keys(item));
      });
    }
    
    // Check if specific feature exists
    try {
      const { resource: substationStatusFeature } = await featuresContainer.item('substation_status', 'substation_status').read();
      if (substationStatusFeature) {
        console.log('\n✅ Found substation_status feature:');
        console.log('  ID:', substationStatusFeature.id);
        console.log('  Name:', substationStatusFeature.name);
        console.log('  Description:', substationStatusFeature.description);
      } else {
        console.log('\n❌ substation_status feature not found');
      }
    } catch (error) {
      console.log('\n❌ substation_status feature not found:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Error checking features container:', error);
  }
}

// Run the check
checkFeaturesContainer();
