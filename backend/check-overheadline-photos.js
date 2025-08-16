const { CosmosClient } = require('@azure/cosmos');
require('dotenv').config();

const client = new CosmosClient({ endpoint: process.env.COSMOS_DB_ENDPOINT, key: process.env.COSMOS_DB_KEY });
const database = client.database(process.env.COSMOS_DB_DATABASE);
const container = database.container('overheadLineInspections');

async function checkOverheadLinePhotos() {
  try {
    console.log('🔍 Checking overhead line inspections for photos in chunks...');
    
    // Get total count first
    const { resources: allResources } = await container.items.readAll().fetchAll();
    const totalRecords = allResources.length;
    console.log(`📊 Total records: ${totalRecords}`);
    
    let recordsWithPhotos = 0;
    let totalPhotos = 0;
    let base64Photos = 0;
    let urlPhotos = 0;
    
    // Process in chunks of 10
    const chunkSize = 10;
    const totalChunks = Math.ceil(totalRecords / chunkSize);
    
    console.log(`\n🔄 Processing in ${totalChunks} chunks of ${chunkSize} records...`);
    
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const startIndex = chunkIndex * chunkSize;
      const endIndex = Math.min(startIndex + chunkSize, totalRecords);
      
      console.log(`\n📦 Processing chunk ${chunkIndex + 1}/${totalChunks} (records ${startIndex + 1}-${endIndex})`);
      
      // Process this chunk
      for (let i = startIndex; i < endIndex; i++) {
        const record = allResources[i];
        
        if (record.photos && Array.isArray(record.photos)) {
          recordsWithPhotos++;
          totalPhotos += record.photos.length;
          
          // Check first photo type
          if (record.photos[0]) {
            const firstPhoto = record.photos[0];
            if (typeof firstPhoto === 'string') {
              if (firstPhoto.startsWith('data:image/')) {
                base64Photos++;
              } else if (firstPhoto.startsWith('http')) {
                urlPhotos++;
              }
            }
          }
          
          // Show details for first few records only
          if (i < 3) {
            console.log(`  📸 Record ${i + 1}: ${record.photos.length} photos`);
            if (record.photos[0]) {
              const firstPhoto = record.photos[0];
              if (typeof firstPhoto === 'string') {
                if (firstPhoto.startsWith('data:image/')) {
                  console.log(`    🔴 First photo: Base64 (${firstPhoto.length} chars)`);
                } else if (firstPhoto.startsWith('http')) {
                  console.log(`    🔵 First photo: URL`);
                }
              }
            }
          }
        }
      }
      
      // Progress update
      console.log(`  ✅ Chunk ${chunkIndex + 1} completed. Progress: ${endIndex}/${totalRecords}`);
      
      // Small delay between chunks to avoid overwhelming the system
      if (chunkIndex < totalChunks - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    console.log(`\n📊 Final Summary:`);
    console.log(`  Records with photos: ${recordsWithPhotos}/${totalRecords}`);
    console.log(`  Total photos: ${totalPhotos}`);
    console.log(`  Base64 photos: ${base64Photos}`);
    console.log(`  URL photos: ${urlPhotos}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

checkOverheadLinePhotos();
