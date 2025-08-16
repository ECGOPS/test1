#!/usr/bin/env node

/**
 * Auto-Detect Photo Serve Test Script
 * Automatically detects your environment and tests everything
 */

console.log('🚀 Auto-Detect Photo Serve Test Starting...\n');

// Auto-detect backend URL
let backendUrl = 'http://localhost:3000';
if (process.env.AZURE_WEBSITE_HOSTNAME) {
  backendUrl = `https://${process.env.AZURE_WEBSITE_HOSTNAME}`;
  console.log('🌐 Detected Azure environment');
} else if (process.env.BACKEND_URL) {
  backendUrl = process.env.BACKEND_URL;
  console.log('🔧 Using BACKEND_URL from environment');
} else {
  console.log('🏠 Using localhost (default)');
}

console.log(`Backend URL: ${backendUrl}\n`);

// Test the photo serve endpoint directly
async function testPhotoServe() {
  const testPath = '/api/photos/serve/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg';
  
  try {
    console.log('🔍 Testing photo serve endpoint...');
    console.log(`URL: ${backendUrl}${testPath}`);
    
    const response = await fetch(`${backendUrl}${testPath}`);
    console.log(`Status: ${response.status}`);
    console.log(`Content-Type: ${response.headers.get('content-type')}`);
    
    if (response.ok) {
      const data = await response.text();
      console.log('✅ Photo serve working!');
      console.log(`Response size: ${data.length} characters`);
      
      if (data.includes('PNG') || data.includes('JFIF') || data.includes('GIF8')) {
        console.log('✅ Response is image data');
      } else {
        console.log('⚠️ Response may not be image data');
        console.log('First 100 chars:', data.substring(0, 100));
      }
    } else {
      console.log(`❌ Photo serve failed: ${response.status}`);
      const errorText = await response.text();
      console.log('Error:', errorText.substring(0, 200));
    }
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
  }
}

// Test backend health
async function testHealth() {
  try {
    console.log('\n🔍 Testing backend health...');
    const response = await fetch(`${backendUrl}/api/photos/test`);
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ Backend healthy!');
      console.log(`Found ${data.blobCount} blobs in ${data.container}`);
    } else {
      console.log(`❌ Health check failed: ${response.status}`);
    }
  } catch (error) {
    console.log(`❌ Health check error: ${error.message}`);
  }
}

// Run tests
async function runTests() {
  await testHealth();
  await testPhotoServe();
  console.log('\n✅ Tests completed!');
}

runTests();
