const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

async function checkFiifiRole() {
  try {
    console.log('🔍 Checking fiifi role in database...');
    
    const endpoint = process.env.COSMOS_DB_ENDPOINT;
    const key = process.env.COSMOS_DB_KEY;
    const databaseId = process.env.COSMOS_DB_DATABASE;
    
    const client = new CosmosClient({ endpoint, key });
    const database = client.database(databaseId);
    const container = database.container('roles');
    
    // Check by ID
    console.log('\n1️⃣ Searching by ID: fiifi');
    const { resources: byId } = await container.items.query(
      'SELECT * FROM c WHERE c.id = @id',
      [{ name: '@id', value: 'fiifi' }]
    ).fetchAll();
    
    if (byId.length > 0) {
      console.log('✅ Found by ID:', {
        id: byId[0].id,
        name: byId[0].name,
        displayName: byId[0].displayName
      });
    } else {
      console.log('❌ Not found by ID');
    }
    
    // Check by name
    console.log('\n2️⃣ Searching by name: fiifi');
    const { resources: byName } = await container.items.query(
      'SELECT * FROM c WHERE c.name = @name',
      [{ name: '@name', value: 'fiifi' }]
    ).fetchAll();
    
    if (byName.length > 0) {
      console.log('✅ Found by name:', {
        id: byName[0].id,
        name: byName[0].name,
        displayName: byName[0].displayName
      });
    } else {
      console.log('❌ Not found by name');
    }
    
    // Check all roles to see what's there
    console.log('\n3️⃣ All roles in database:');
    const { resources: allRoles } = await container.items.query('SELECT c.id, c.name, c.displayName FROM c').fetchAll();
    
    allRoles.forEach((role, index) => {
      console.log(`${index + 1}. ID: "${role.id}", Name: "${role.name}", Display: "${role.displayName}"`);
    });
    
  } catch (error) {
    console.error('❌ Script error:', error);
  }
}

checkFiifiRole();
