const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

async function debugPermissionsContainer() {
  try {
    console.log('🔍 Debugging permissions container...');
    
    // Initialize Cosmos DB client
    const client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY
    });
    
    const database = client.database(process.env.COSMOS_DB_DATABASE);
    const permissionsContainer = database.container('permissions');
    
    // List all items in the container
    console.log('📋 Listing all items in permissions container:');
    const { resources } = await permissionsContainer.items.query('SELECT * FROM c').fetchAll();
    
    if (resources.length === 0) {
      console.log('❌ Container is empty');
    } else {
      resources.forEach((item, index) => {
        console.log(`\n📄 Item ${index + 1}:`);
        console.log('  ID:', item.id);
        console.log('  Type:', item.type);
        console.log('  Keys:', Object.keys(item));
        if (item.features) {
          console.log('  Features:', Object.keys(item.features));
        }
        if (item.roles) {
          console.log('  Roles:', Object.keys(item.roles));
        }
        console.log('  Full item:', JSON.stringify(item, null, 2));
      });
    }
    
    // Check if specific document exists
    try {
      const { resource: permissionsDoc } = await permissionsContainer.item('permissions', 'permissions').read();
      if (permissionsDoc) {
        console.log('\n✅ Found permissions document:');
        console.log('  ID:', permissionsDoc.id);
        console.log('  Type:', permissionsDoc.type);
        console.log('  Keys:', Object.keys(permissionsDoc));
        console.log('  Full document:', JSON.stringify(permissionsDoc, null, 2));
      }
    } catch (error) {
      console.log('\n❌ Permissions document not found:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Error debugging permissions container:', error);
  }
}

// Run the debug
debugPermissionsContainer();
