const { CosmosClient } = require('@azure/cosmos');

// Load environment variables
require('dotenv').config();

const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

if (!endpoint || !key || !databaseId) {
  console.error('❌ Missing required environment variables:');
  console.error('- COSMOS_DB_ENDPOINT:', endpoint ? 'Set' : 'Missing');
  console.error('- COSMOS_DB_KEY:', key ? 'Set' : 'Missing');
  console.error('- COSMOS_DB_DATABASE:', databaseId ? 'Set' : 'Missing');
  process.exit(1);
}

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('users');

async function updateUserToAdmin() {
  try {
    console.log('🔧 Starting user update to admin...');
    
    // Find the specific user by email
    const { resources: users } = await container.items.query(
      `SELECT * FROM c WHERE c.email = "ecgprojectops@gmail.com"`
    ).fetchAll();
    
    if (users.length === 0) {
      console.log('❌ User with email ecgprojectops@gmail.com not found');
      return;
    }
    
    const user = users[0];
    console.log(`\n👤 Found user: ${user.email} (ID: ${user.id})`);
    console.log(`   Current status: ${user.status}`);
    console.log(`   Current role: ${user.role}`);
    console.log(`   Created at: ${user.createdAt}`);
    console.log(`   Updated at: ${user.updatedAt || 'Not set'}`);
    
    // Update user to system admin
    const updatedUser = {
      ...user,
      role: 'system_admin',
      status: 'active',
      updatedAt: new Date().toISOString()
    };
    
    console.log(`\n🔄 Updating user...`);
    console.log(`   New role: ${updatedUser.role}`);
    console.log(`   New status: ${updatedUser.status}`);
    
    await container.item(user.id, user.id).replace(updatedUser);
    
    console.log(`\n✅ User updated successfully!`);
    console.log(`   Email: ${updatedUser.email}`);
    console.log(`   Role: ${updatedUser.role}`);
    console.log(`   Status: ${updatedUser.status}`);
    console.log(`   Updated at: ${updatedUser.updatedAt}`);
    
  } catch (error) {
    console.error('❌ Error updating user:', error);
    process.exit(1);
  }
}

// Run the update
updateUserToAdmin().then(() => {
  console.log('\n✅ User update completed');
  process.exit(0);
}).catch((error) => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});
