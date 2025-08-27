const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

async function addSubstationStatusFeature() {
  try {
    console.log('🔧 Adding substation_status feature to features container...');
    
    // Initialize Cosmos DB client
    const client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY
    });
    
    const database = client.database(process.env.COSMOS_DB_DATABASE);
    const featuresContainer = database.container('features');
    
    // Create the substation_status feature
    const substationStatusFeature = {
      id: 'substation_status',
      name: 'substation_status',
      displayName: 'Substation Status',
      description: 'Manage substation status inspections and monitoring',
      category: 'fault_management',
      permissions: {
        access: ['system_admin', 'admin', 'global_engineer', 'regional_engineer', 'district_engineer', 'senior_technician', 'technician', 'assistant_technician'],
        create: ['system_admin', 'admin', 'global_engineer', 'regional_engineer', 'district_engineer', 'senior_technician', 'technician', 'assistant_technician'],
        update: ['system_admin', 'admin', 'global_engineer', 'regional_engineer', 'district_engineer', 'senior_technician', 'technician'],
        delete: ['system_admin', 'admin', 'global_engineer', 'regional_engineer', 'district_engineer']
      },
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: 'system',
      updatedBy: 'system'
    };
    
    // Add the feature to the container
    const { resource } = await featuresContainer.items.upsert(substationStatusFeature);
    
    console.log('✅ substation_status feature added successfully:');
    console.log('  ID:', resource.id);
    console.log('  Name:', resource.name);
    console.log('  Display Name:', resource.displayName);
    console.log('  Description:', resource.description);
    console.log('  Category:', resource.category);
    
    // Verify it was added
    const { resource: verifyFeature } = await featuresContainer.item('substation_status', 'substation_status').read();
    if (verifyFeature) {
      console.log('\n✅ Verification successful - feature exists in database');
    } else {
      console.log('\n❌ Verification failed - feature not found');
    }
    
  } catch (error) {
    console.error('❌ Error adding substation_status feature:', error);
  }
}

// Run the script
addSubstationStatusFeature();
