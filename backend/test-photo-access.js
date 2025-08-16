const { BlobServiceClient } = require('@azure/storage-blob');
require('dotenv').config();

// Azure Blob Storage connection
const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
const containerName = 'uploads';

// Initialize Blob Service Client
const blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
const blobContainerClient = blobServiceClient.getContainerClient(containerName);

async function testPhotoAccess() {
  console.log('🔍 Testing photo access in Azure Blob Storage...');
  
  try {
    // Test the specific photo path you mentioned
    const testPhotoPath = 'overheadline-inspections/LpelKjO5q3QcpLKePIPl/0_1755116864399_a79hgw.jpg';
    
    console.log(`📸 Testing access to: ${testPhotoPath}`);
    
    const blobClient = blobContainerClient.getBlobClient(testPhotoPath);
    
    // Check if blob exists
    const exists = await blobClient.exists();
    if (exists) {
      console.log('✅ Photo exists in overheadline-inspections folder!');
      
      // Get blob properties
      const properties = await blobClient.getProperties();
      console.log(`   Size: ${properties.contentLength} bytes`);
      console.log(`   Content Type: ${properties.contentType}`);
      console.log(`   Last Modified: ${properties.lastModified}`);
      
      // Generate URL
      const url = blobClient.url;
      console.log(`   URL: ${url}`);
      
    } else {
      console.log('❌ Photo does not exist in overheadline-inspections folder');
    }
    
    // Also check if the correct folder exists
    const correctPhotoPath = 'overhead-inspections/LpelKjO5q3QcpLKePIPl/0_1755116864399_a79hgw.jpg';
    console.log(`\n📸 Checking if photo exists in correct folder: ${correctPhotoPath}`);
    
    const correctBlobClient = blobContainerClient.getBlobClient(correctPhotoPath);
    const correctExists = await correctBlobClient.exists();
    
    if (correctExists) {
      console.log('✅ Photo also exists in overhead-inspections folder!');
    } else {
      console.log('❌ Photo does not exist in overhead-inspections folder');
    }
    
    // List some blobs in both folders to see what's there
    console.log('\n📁 Listing blobs in overheadline-inspections folder:');
    let count = 0;
    for await (const blob of blobContainerClient.listBlobsFlat({ prefix: 'overheadline-inspections/' })) {
      if (count < 5) {
        console.log(`   ${blob.name}`);
        count++;
      } else {
        console.log(`   ... and ${count} more`);
        break;
      }
    }
    
    console.log('\n📁 Listing blobs in overhead-inspections folder:');
    count = 0;
    for await (const blob of blobContainerClient.listBlobsFlat({ prefix: 'overhead-inspections/' })) {
      if (count < 5) {
        console.log(`   ${blob.name}`);
        count++;
      } else {
        console.log(`   ... and ${count} more`);
        break;
      }
    }
    
  } catch (error) {
    console.error('❌ Error testing photo access:', error.message);
  }
}

// Run the script
if (require.main === module) {
  testPhotoAccess();
}

module.exports = {
  testPhotoAccess
};
