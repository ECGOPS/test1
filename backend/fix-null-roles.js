require('dotenv').config();
const { CosmosClient } = require('@azure/cosmos');

const client = new CosmosClient({ 
  endpoint: process.env.COSMOS_DB_ENDPOINT, 
  key: process.env.COSMOS_DB_KEY 
});
const database = client.database(process.env.COSMOS_DB_DATABASE);
const container = database.container('users');

async function fixNullRoles() {
  try {
    console.log('🔍 Finding users with null roles...');
    
    // Find users with null roles
    const { resources } = await container.items.query(
      `SELECT * FROM c WHERE c.role = null OR c.role = undefined OR NOT IS_DEFINED(c.role)`
    ).fetchAll();
    
    console.log(`Found ${resources.length} users with null/undefined roles:`);
    
    if (resources.length === 0) {
      console.log('✅ No users with null roles found');
      return;
    }
    
    let updatedCount = 0;
    
    for (const user of resources) {
      console.log(`\n--- User: ${user.email || user.name} ---`);
      console.log('Current role:', user.role);
      console.log('Current status:', user.status);
      console.log('User ID:', user.id);
      
      // Update user role to 'pending' and status to 'pre_registered'
      const updatedUser = {
        ...user,
        role: 'pending',
        status: 'pre_registered',
        updatedAt: new Date().toISOString()
      };
      
      try {
        await container.item(user.id, user.id).replace(updatedUser);
        console.log('✅ User updated: role -> pending, status -> pre_registered');
        updatedCount++;
      } catch (updateError) {
        console.error('❌ Failed to update user:', updateError);
      }
    }
    
    console.log(`\n📊 Summary:`);
    console.log(`Total users with null roles: ${resources.length}`);
    console.log(`Successfully updated: ${updatedCount} users`);
    console.log(`Failed to update: ${resources.length - updatedCount} users`);
    
    if (updatedCount > 0) {
      console.log('\n🎉 Users with null roles have been fixed!');
      console.log('They will now appear in the pending users section for admin approval.');
    }
    
  } catch (error) {
    console.error('❌ Error fixing null roles:', error);
    process.exit(1);
  }
}

// Run the fix
fixNullRoles().then(() => {
  console.log('\n✨ Script completed');
  process.exit(0);
}).catch((error) => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});
