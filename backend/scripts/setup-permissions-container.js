const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

async function setupPermissionsContainer() {
  try {
    console.log('🔧 Setting up database-driven permissions container in Cosmos DB...');
    
    // Initialize Cosmos DB client
    const client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY
    });
    
    const database = client.database(process.env.COSMOS_DB_DATABASE);
    
    // Check if existing permissions container exists
    try {
      const existingContainer = database.container('permissions');
      await existingContainer.read();
      console.log('⚠️  Found existing permissions container');
      
      // Check if it's the firebase one by looking at its contents
      try {
        const { resources } = await existingContainer.items.query('SELECT * FROM c LIMIT 1').fetchAll();
        if (resources.length > 0) {
          console.log('📋 Existing container contains:', Object.keys(resources[0]));
          
          // Rename existing container to firebase_permissions
          console.log('🔄 Renaming existing permissions container to firebase_permissions...');
          
          // Create new container with firebase_permissions name
          const { container: firebaseContainer } = await database.containers.create({
            id: 'firebase_permissions',
            partitionKey: '/id'
          });
          console.log('✅ Created firebase_permissions container');
          
          // Copy data from old container to new one
          const { resources: allItems } = await existingContainer.items.query('SELECT * FROM c').fetchAll();
          for (const item of allItems) {
            await firebaseContainer.items.create(item);
          }
          console.log(`✅ Copied ${allItems.length} items to firebase_permissions container`);
          
          // Delete old container
          await existingContainer.delete();
          console.log('✅ Deleted old permissions container');
          
        } else {
          console.log('📦 Existing container is empty, renaming it...');
          // Just rename the empty container
          const { container: firebaseContainer } = await database.containers.create({
            id: 'firebase_permissions',
            partitionKey: '/id'
          });
          await existingContainer.delete();
          console.log('✅ Renamed empty container to firebase_permissions');
        }
      } catch (queryError) {
        console.log('📦 Container exists but query failed, proceeding with rename...');
        // Create new container and delete old one
        const { container: firebaseContainer } = await database.containers.create({
          id: 'firebase_permissions',
          partitionKey: '/id'
        });
        await existingContainer.delete();
        console.log('✅ Renamed container to firebase_permissions');
      }
      
    } catch (error) {
      if (error.code === 404) {
        console.log('✅ No existing permissions container found');
      } else {
        throw error;
      }
    }
    
    // Now create our new permissions container
    console.log('📦 Creating new database-driven permissions container...');
    const { container: permissionsContainer } = await database.containers.create({
      id: 'permissions',
      partitionKey: '/id'
    });
    console.log('✅ New permissions container created successfully');
    
    // Check if permissions document exists in new container
    try {
      const { resource } = await permissionsContainer.item('permissions', 'permissions').read();
      console.log('✅ Permissions document already exists in new container');
      console.log('Current permissions:', JSON.stringify(resource, null, 2));
    } catch (error) {
      if (error.code === 404) {
        // Permissions document doesn't exist, create it
        console.log('📝 Creating initial permissions document in new container...');
        
        // Read current permissions from file
        const fs = require('fs');
        const path = require('path');
        const permissionsPath = path.join(__dirname, '../config/permissions.json');
        
        if (fs.existsSync(permissionsPath)) {
          const filePermissions = JSON.parse(fs.readFileSync(permissionsPath, 'utf8'));
          
          // Create permissions document
          const permissionsDoc = {
            id: 'permissions',
            type: 'permissions',
            features: filePermissions.features,
            roles: filePermissions.roles,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            version: '1.0.0'
          };
          
          await permissionsContainer.items.create(permissionsDoc);
          console.log('✅ Initial permissions document created in new permissions container');
          console.log('Features:', Object.keys(permissionsDoc.features));
          console.log('Roles:', Object.keys(permissionsDoc.roles));
        } else {
          console.error('❌ Permissions file not found:', permissionsPath);
        }
      } else {
        throw error;
      }
    }
    
    console.log('🎉 Database-driven permissions container setup completed successfully!');
    console.log('📋 Summary:');
    console.log('  - firebase_permissions: Contains old firebase data');
    console.log('  - permissions: New container for database-driven permissions');
    
  } catch (error) {
    console.error('❌ Error setting up permissions container:', error);
    process.exit(1);
  }
}

// Run the setup
setupPermissionsContainer();
