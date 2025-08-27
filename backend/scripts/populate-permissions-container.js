const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

async function populatePermissionsContainer() {
  try {
    console.log('🔧 Populating new permissions container with current data...');
    
    // Initialize Cosmos DB client
    const client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY
    });
    
    const database = client.database(process.env.COSMOS_DB_DATABASE);
    const permissionsContainer = database.container('permissions');
    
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
    
    // Create permissions document for database
    const permissionsDoc = {
      id: 'permissions',
      type: 'permissions',
      features: filePermissions.features,
      roles: filePermissions.roles,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: '1.0.0'
    };
    
    // Check if document already exists
    try {
      const { resource: existingDoc } = await permissionsContainer.item('permissions', 'permissions').read();
      if (existingDoc) {
        console.log('📝 Updating existing permissions document...');
        await permissionsContainer.item('permissions', 'permissions').replace(permissionsDoc);
        console.log('✅ Permissions document updated successfully');
      }
    } catch (error) {
      if (error.code === 404) {
        console.log('📝 Creating new permissions document...');
        // Use upsert to handle partition key correctly
        await permissionsContainer.items.upsert(permissionsDoc);
        console.log('✅ Permissions document created successfully');
      } else {
        throw error;
      }
    }
    
    // Verify the document was created/updated
    try {
      const { resource: verifyDoc } = await permissionsContainer.item('permissions', 'permissions').read();
      console.log('✅ Verification successful!');
      console.log('📋 Database now contains:');
      if (verifyDoc && verifyDoc.features) {
        console.log('  Features:', Object.keys(verifyDoc.features));
      } else {
        console.log('  Features: Not found in document');
      }
      if (verifyDoc && verifyDoc.roles) {
        console.log('  Roles:', Object.keys(verifyDoc.roles));
      } else {
        console.log('  Roles: Not found in document');
      }
      console.log('  Version:', verifyDoc?.version || 'Not set');
      console.log('  Updated:', verifyDoc?.updatedAt || 'Not set');
    } catch (verifyError) {
      console.log('⚠️  Verification failed:', verifyError.message);
    }
    
    console.log('🎉 Permissions container populated successfully!');
    
  } catch (error) {
    console.error('❌ Error populating permissions container:', error);
    process.exit(1);
  }
}

// Run the population
populatePermissionsContainer();
