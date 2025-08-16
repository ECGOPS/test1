#!/usr/bin/env node

/**
 * Test Backend Health to See What's Actually in Storage
 */

console.log('🔍 Testing Backend Health to See Storage Contents...\n');

const backendUrl = 'https://nmsbackend.azurewebsites.net';

async function testHealth() {
  try {
    console.log('🔍 Testing backend health endpoint...');
    console.log('URL:', `${backendUrl}/api/photos/test`);
    
    const response = await fetch(`${backendUrl}/api/photos/test`);
    console.log(`Status: ${response.status}`);
    console.log(`Content-Type: ${response.headers.get('content-type')}`);
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ Backend health successful!');
      console.log('Response:', JSON.stringify(data, null, 2));
      
      if (data.blobs && data.blobs.length > 0) {
        console.log('\n📋 Sample blobs found:');
        data.blobs.slice(0, 10).forEach((blob, index) => {
          console.log(`  ${index + 1}. ${blob.name} (${blob.size} bytes)`);
        });
      } else {
        console.log('\n⚠️ No blobs found in storage');
      }
    } else {
      const errorText = await response.text();
      console.log(`❌ Health check failed: ${errorText}`);
    }
  } catch (error) {
    console.log(`❌ Error: ${error.message}`);
  }
}

async function testRoot() {
  try {
    console.log('\n🔍 Testing root endpoint...');
    const response = await fetch(`${backendUrl}/`);
    console.log(`Status: ${response.status}`);
    
    if (response.ok) {
      const data = await response.text();
      console.log('✅ Root endpoint working');
      console.log('Response:', data.substring(0, 200));
    } else {
      console.log(`❌ Root endpoint failed: ${response.status}`);
    }
  } catch (error) {
    console.log(`❌ Root test error: ${error.message}`);
  }
}

async function runTests() {
  await testRoot();
  await testHealth();
  console.log('\n✅ All tests completed!');
}

runTests();
