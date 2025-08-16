const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

// Azure Cosmos DB connection
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;

const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container('overheadLineInspections');

async function checkOverheadlineData() {
  console.log('🔍 Checking overhead line inspection data structure...');
  
  try {
    // Get a few sample records
    const query = 'SELECT c.id, c.photos FROM c WHERE ARRAY_LENGTH(c.photos) > 0';
    const { resources: records } = await container.items.query(query).fetchAll();
    
    console.log(`📊 Found ${records.length} records with photos`);
    
    // Check first 3 records in detail
    for (let i = 0; i < Math.min(3, records.length); i++) {
      const record = records[i];
      console.log(`\n📄 Record ${i + 1}: ${record.id}`);
      console.log(`   Photos array length: ${record.photos.length}`);
      
      // Check first photo in detail
      if (record.photos.length > 0) {
        const firstPhoto = record.photos[0];
        console.log(`   First photo type: ${typeof firstPhoto}`);
        console.log(`   First photo length: ${firstPhoto ? firstPhoto.length : 'N/A'}`);
        
        if (typeof firstPhoto === 'string') {
          if (firstPhoto.startsWith('http')) {
            console.log(`   First photo: URL (${firstPhoto.substring(0, 100)}...)`);
          } else if (firstPhoto.startsWith('data:image')) {
            console.log(`   First photo: Base64 data (${firstPhoto.substring(0, 100)}...)`);
          } else {
            console.log(`   First photo: Other string (${firstPhoto.substring(0, 100)}...)`);
          }
        } else {
          console.log(`   First photo: ${firstPhoto}`);
        }
      }
    }
    
    // Check if any records still have base64 data
    let urlCount = 0;
    let base64Count = 0;
    let otherCount = 0;
    
    for (const record of records) {
      for (const photo of record.photos) {
        if (typeof photo === 'string') {
          if (photo.startsWith('http')) {
            urlCount++;
          } else if (photo.startsWith('data:image')) {
            base64Count++;
          } else {
            otherCount++;
          }
        } else {
          otherCount++;
        }
      }
    }
    
    console.log(`\n📊 Data Type Summary:`);
    console.log(`   URL photos: ${urlCount}`);
    console.log(`   Base64 photos: ${base64Count}`);
    console.log(`   Other: ${otherCount}`);
    
    if (base64Count > 0) {
      console.log(`\n🎯 Good news! ${base64Count} photos still have base64 data.`);
      console.log(`   We can re-run the migration with the correct folder name.`);
    } else {
      console.log(`\n⚠️  No base64 data found. All photos are URLs but may be invalid.`);
      console.log(`   We need to check if the URLs actually work.`);
    }
    
  } catch (error) {
    console.error('❌ Error checking data:', error.message);
  }
}

// Run the script
if (require.main === module) {
  checkOverheadlineData();
}

module.exports = {
  checkOverheadlineData
};
