const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

const client = new CosmosClient({ endpoint: process.env.COSMOS_DB_ENDPOINT, key: process.env.COSMOS_DB_KEY });
const database = client.database(process.env.COSMOS_DB_DATABASE);
const container = database.container('feeders');

async function checkContainer() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    console.log('Total documents in feeders container:', resources.length);
    
    resources.forEach((doc, i) => {
      console.log(`\nDocument ${i+1} ID: ${doc.id}`);
      console.log('Keys:', Object.keys(doc).filter(k => !k.startsWith('_')));
      
      // Show a few sample values
      const sampleKeys = Object.keys(doc).filter(k => !k.startsWith('_')).slice(0, 5);
      sampleKeys.forEach(key => {
        const value = doc[key];
        if (typeof value === 'string' && value.length > 0) {
          console.log(`  ${key}: "${value}"`);
        } else if (typeof value === 'object' && value !== null) {
          console.log(`  ${key}: [Object with ${Object.keys(value).length} keys]`);
        } else {
          console.log(`  ${key}: ${value}`);
        }
      });
    });
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkContainer();
