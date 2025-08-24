const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

async function debugQuery() {
  try {
    console.log('🔍 Debugging Cosmos DB query for fiifi role...');
    
    const endpoint = process.env.COSMOS_DB_ENDPOINT;
    const key = process.env.COSMOS_DB_KEY;
    const databaseId = process.env.COSMOS_DB_DATABASE;
    
    console.log('📊 Environment variables:');
    console.log('  - Endpoint:', endpoint ? 'Set' : 'Not Set');
    console.log('  - Key:', key ? 'Set' : 'Not Set');
    console.log('  - Database:', databaseId);
    
    const client = new CosmosClient({ endpoint, key });
    const database = client.database(databaseId);
    const container = database.container('roles');
    
    console.log('\n1️⃣ Testing basic query: SELECT * FROM c');
    const { resources: allRoles } = await container.items.query('SELECT * FROM c').fetchAll();
    console.log(`✅ Found ${allRoles.length} total roles`);
    
    if (allRoles.length > 0) {
      console.log('📋 First few roles:');
      allRoles.slice(0, 3).forEach((role, index) => {
        console.log(`  ${index + 1}. ID: "${role.id}", Name: "${role.name}"`);
      });
    }
    
    console.log('\n2️⃣ Testing ID query: SELECT * FROM c WHERE c.id = @id');
    const { resources: byId } = await container.items.query(
      'SELECT * FROM c WHERE c.id = @id',
      [{ name: '@id', value: 'fiifi' }]
    ).fetchAll();
    console.log(`🔍 ID query result: ${byId.length} roles found`);
    
    if (byId.length > 0) {
      console.log('✅ Found by ID:', byId[0]);
    }
    
    console.log('\n3️⃣ Testing name query: SELECT * FROM c WHERE c.name = @name');
    const { resources: byName } = await container.items.query(
      'SELECT * FROM c WHERE c.name = @name',
      [{ name: '@name', value: 'fiifi' }]
    ).fetchAll();
    console.log(`🔍 Name query result: ${byName.length} roles found`);
    
    if (byName.length > 0) {
      console.log('✅ Found by name:', byName[0]);
    }
    
    console.log('\n4️⃣ Testing exact match query: SELECT * FROM c WHERE c.id = "fiifi"');
    const { resources: exactMatch } = await container.items.query(
      'SELECT * FROM c WHERE c.id = "fiifi"'
    ).fetchAll();
    console.log(`🔍 Exact match query result: ${exactMatch.length} roles found`);
    
    if (exactMatch.length > 0) {
      console.log('✅ Found by exact match:', exactMatch[0]);
    }
    
    console.log('\n5️⃣ Testing contains query: SELECT * FROM c WHERE CONTAINS(c.id, "fiifi")');
    const { resources: contains } = await container.items.query(
      'SELECT * FROM c WHERE CONTAINS(c.id, "fiifi")'
    ).fetchAll();
    console.log(`🔍 Contains query result: ${contains.length} roles found`);
    
    if (contains.length > 0) {
      console.log('✅ Found by contains:', contains[0]);
    }
    
  } catch (error) {
    console.error('❌ Script error:', error);
    console.error('❌ Error details:', error.details);
    console.error('❌ Error code:', error.code);
  }
}

debugQuery();
