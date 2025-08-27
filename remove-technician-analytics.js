const { CosmosClient } = require('@azure/cosmos');

// Configuration
const endpoint = process.env.COSMOS_ENDPOINT || 'https://your-cosmos-account.documents.azure.com:443/';
const key = process.env.COSMOS_KEY || 'your-cosmos-key';
const databaseId = process.env.COSMOS_DATABASE || 'nms-database';
const containerId = process.env.COSMOS_CONTAINER || 'roles';

async function removeTechnicianAnalyticsAccess() {
  const client = new CosmosClient({ endpoint, key });
  const database = client.database(databaseId);
  const container = database.container(containerId);

  try {
    console.log('🔍 Finding technician role...');
    
    // Query for the technician role
    const query = "SELECT * FROM c WHERE c.name = 'technician'";
    const { resources: roles } = await container.items.query(query).fetchAll();
    
    if (roles.length === 0) {
      console.log('❌ Technician role not found in database');
      return;
    }
    
    const technicianRole = roles[0];
    console.log('✅ Found technician role:', technicianRole.name);
    console.log('📋 Current permissions:', technicianRole.assignedFeatures || []);
    
    // Remove analytics permissions
    const permissionsToRemove = ['analytics', 'control_system_analytics'];
    let hasChanges = false;
    
    permissionsToRemove.forEach(permission => {
      if (technicianRole.assignedFeatures && technicianRole.assignedFeatures.includes(permission)) {
        const index = technicianRole.assignedFeatures.indexOf(permission);
        technicianRole.assignedFeatures.splice(index, 1);
        console.log(`❌ Removed permission: ${permission}`);
        hasChanges = true;
      } else {
        console.log(`ℹ️ Permission ${permission} not found in role`);
      }
    });
    
    if (hasChanges) {
      // Update the role in the database
      await container.items.upsert(technicianRole);
      console.log('✅ Technician role updated successfully');
      console.log('📋 New permissions:', technicianRole.assignedFeatures);
    } else {
      console.log('ℹ️ No changes needed - permissions already removed');
    }
    
  } catch (error) {
    console.error('❌ Error updating technician role:', error);
  }
}

// Run the function
removeTechnicianAnalyticsAccess()
  .then(() => {
    console.log('🎯 Script completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Script failed:', error);
    process.exit(1);
  });
