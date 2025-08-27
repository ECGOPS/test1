const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

async function fixPermissionsContainer() {
  try {
    console.log('🔧 Fixing permissions container partition key issue...');
    
    // Initialize Cosmos DB client
    const client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY
    });
    
    const database = client.database(process.env.COSMOS_DB_DATABASE);
    
    // Delete the problematic container
    try {
      const oldContainer = database.container('permissions');
      await oldContainer.delete();
      console.log('✅ Deleted problematic permissions container');
    } catch (error) {
      console.log('ℹ️  Container already deleted or not found');
    }
    
    // Create new container with correct partition key
    console.log('📦 Creating new permissions container with correct partition key...');
    const { container: permissionsContainer } = await database.containers.create({
      id: 'permissions',
      partitionKey: '/type'  // Use /type as partition key
    });
    console.log('✅ New permissions container created with partition key /type');
    
    // Read current permissions from file
    const fs = require('fs');
    const path = require('path');
    const permissionsPath = path.join(__dirname, '../config/permissions.json');
    
    if (!fs.existsSync(permissionsPath)) {
      console.error('❌ Permissions file not found:', permissionsPath);
      process.exit(1);
    }
    
    const filePermissions = JSON.parse(fs.readFileSync(permissionsPath, 'utf8'));
    console.log('📋 Loaded permissions from file:');
    console.log('  Features:', Object.keys(filePermissions.features));
    console.log('  Roles:', Object.keys(filePermissions.roles));
    
    // Create permissions document with correct partition key
    const permissionsDoc = {
      id: 'permissions',
      type: 'permissions',  // This will be the partition key
      features: filePermissions.features,
      roles: filePermissions.roles,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: '1.0.0'
    };
    
    // Create the document
    console.log('📝 Creating permissions document...');
    await permissionsContainer.items.create(permissionsDoc);
    console.log('✅ Permissions document created successfully');
    
    // Verify the document was created
    try {
      const { resource: verifyDoc } = await permissionsContainer.item('permissions', 'permissions').read();
      console.log('✅ Verification successful!');
      console.log('📋 Database now contains:');
      console.log('  Features:', Object.keys(verifyDoc.features));
      console.log('  Roles:', Object.keys(verifyDoc.roles));
      console.log('  Version:', verifyDoc.version);
      console.log('  Updated:', verifyDoc.updatedAt);
    } catch (verifyError) {
      console.log('⚠️  Verification failed:', verifyError.message);
    }
    
    console.log('🎉 Permissions container fixed and populated successfully!');
    
  } catch (error) {
    console.error('❌ Error fixing permissions container:', error);
    process.exit(1);
  }
}

// Run the fix
fixPermissionsContainer();
