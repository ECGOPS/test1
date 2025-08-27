const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

// Initialize Cosmos DB client
const cosmosClient = new CosmosClient({
  endpoint: process.env.COSMOS_DB_ENDPOINT,
  key: process.env.COSMOS_DB_KEY
});

const database = cosmosClient.database(process.env.COSMOS_DB_DATABASE);

async function setupSubstationStatusContainer() {
  try {
    console.log('🔧 Setting up substationStatus container...');
    
    // Check if container already exists
    const { resource: existingContainer } = await database.container('substationStatus').read().catch(() => ({ resource: null }));
    
    if (existingContainer) {
      console.log('✅ substationStatus container already exists');
      console.log('📊 Container details:', {
        id: existingContainer.id,
        partitionKey: existingContainer.partitionKey,
        indexingPolicy: existingContainer.indexingPolicy
      });
      return;
    }
    
    // Create the container with /id as partition key
    const { container } = await database.containers.create({
      id: 'substationStatus',
      partitionKey: '/id',
      indexingPolicy: {
        indexingMode: 'consistent',
        automatic: true,
        includedPaths: [
          {
            path: '/*'
          }
        ],
        excludedPaths: [
          {
            path: '/"_etag"/?'
          }
        ]
      }
    });
    
    console.log('✅ substationStatus container created successfully!');
    console.log('📊 Container details:', {
      id: container.id,
      partitionKey: container.partitionKey,
      indexingPolicy: container.indexingPolicy
    });
    
    // Create some sample data to test the container
    console.log('🧪 Creating sample data for testing...');
    
    const sampleData = {
      id: 'sample-001',
      originalOfflineId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      
      // Offline properties
      isOffline: false,
      offlineId: null,
      syncStatus: 'synced',
      
      // Basic Information
      date: '2025-01-27',
      time: '10:00',
      region: 'sample-region',
      district: 'sample-district',
      latitude: 5.5600,
      longitude: -0.2057,
      location: 'Sample Location, Accra',
      status: 'pending',
      inspector: {
        id: 'sample-inspector-001',
        name: 'Sample Inspector',
        email: 'inspector@sample.com',
        phone: '+233123456789'
      },
      
      // Substation Information
      substationNumber: 'SS001',
      substationName: 'Sample Substation',
      rating: '33/11kV',
      transformerType: 'PMT',
      
      // Transformer Conditions
      transformerConditions: {
        namePlate: true,
        oilLeakage: 'no',
        bushing: 'intact',
        notes: 'Sample transformer in good condition'
      },
      
      // Fuse Conditions
      fuseConditions: {
        fuseType: 'linked',
        fuseHolder: 'intact',
        notes: 'Sample fuse conditions normal'
      },
      
      // Earthing Conditions
      earthingConditions: {
        earthingStatus: 'intact',
        notes: 'Sample earthing system working properly'
      },
      
      // General Notes
      generalNotes: 'This is a sample substation status record for testing purposes.',
      
      // Photos
      images: [],
      afterImages: []
    };
    
    const { resource: createdItem } = await container.items.create(sampleData);
    console.log('✅ Sample data created successfully!');
    console.log('📝 Sample record ID:', createdItem.id);
    
    // Verify the container has data
    const { resources } = await container.items.readAll().fetchAll();
    console.log(`📊 Container now contains ${resources.length} items`);
    
    console.log('🎉 substationStatus container setup completed successfully!');
    
  } catch (error) {
    console.error('❌ Error setting up substationStatus container:', error);
    throw error;
  }
}

// Run the setup
if (require.main === module) {
  setupSubstationStatusContainer()
    .then(() => {
      console.log('✅ Setup completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Setup failed:', error);
      process.exit(1);
    });
}

module.exports = { setupSubstationStatusContainer };
