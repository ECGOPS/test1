const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

const client = new CosmosClient({ endpoint: process.env.COSMOS_DB_ENDPOINT, key: process.env.COSMOS_DB_KEY });
const database = client.database(process.env.COSMOS_DB_DATABASE);
const container = database.container('overheadLineInspections');

async function checkOverheadLineStructure() {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    console.log(`📊 Current overhead line inspections in Cosmos DB: ${resources.length}`);
    
    if (resources.length > 0) {
      console.log('\n📋 Sample inspection structure:');
      const sample = resources[0];
      console.log(JSON.stringify(sample, null, 2));
      
      // Check for required fields
      console.log('\n🔍 Required Fields Check:');
      const hasFeederName = sample.feederName || sample.feeder_name;
      const hasVoltageLevel = sample.voltageLevel || sample.voltage_level;
      const hasReferencePole = sample.referencePole || sample.reference_pole;
      const hasEstimatedLength = sample.estimatedLength || sample.estimated_length;
      const hasPhotos = sample.photos && sample.photos.length > 0;
      
      console.log(`   Feeder Name: ${hasFeederName ? '✅ Yes' : '❌ No'}`);
      console.log(`   Voltage Level: ${hasVoltageLevel ? '✅ Yes' : '❌ No'}`);
      console.log(`   Reference Pole: ${hasReferencePole ? '✅ Yes' : '❌ No'}`);
      console.log(`   Estimated Length: ${hasEstimatedLength ? '✅ Yes' : '❌ No'}`);
      console.log(`   Photos: ${hasPhotos ? '✅ Yes' : '❌ No'}`);
      
      if (hasPhotos) {
        console.log(`   Photo URLs: ${sample.photos.length} photos found`);
        sample.photos.slice(0, 3).forEach((photo, i) => {
          console.log(`     Photo ${i + 1}: ${photo}`);
        });
      }
      
      // Check for missing fields
      const missingFields = [];
      if (!hasFeederName) missingFields.push('feederName');
      if (!hasVoltageLevel) missingFields.push('voltageLevel');
      if (!hasReferencePole) missingFields.push('referencePole');
      if (!hasEstimatedLength) missingFields.push('estimatedLength');
      
      if (missingFields.length > 0) {
        console.log(`\n⚠️  Missing required fields: ${missingFields.join(', ')}`);
      } else {
        console.log('\n✅ All required fields are present!');
      }
    }
    
    return resources.length;
  } catch (error) {
    console.error('❌ Error checking overhead line structure:', error.message);
    return 0;
  }
}

checkOverheadLineStructure();
