#!/usr/bin/env node

/**
 * Test Azure Storage Connection
 * This will help us see what's actually in your storage
 */

console.log('🔍 Testing Azure Storage Connection...\n');

// Test different possible paths
const testPaths = [
  '/api/photos/serve/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg',
  '/api/photos/serve/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0/images%5B1754947290751]-2025-08-11-21-21-30-751-.jpg',
  '/api/photos/serve/overhead-inspections',
  '/api/photos/serve/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0',
  '/api/photos/serve/uploads/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg'
];

const backendUrl = 'https://nmsbackend.azurewebsites.net';

async function testPath(path) {
  try {
    console.log(`🔍 Testing: ${path}`);
    const response = await fetch(`${backendUrl}${path}`);
    console.log(`  Status: ${response.status}`);
    
    if (response.ok) {
      const data = await response.text();
      console.log(`  ✅ Success! Response size: ${data.length} chars`);
      if (data.length < 200) {
        console.log(`  Content: ${data}`);
      }
    } else {
      const errorText = await response.text();
      console.log(`  ❌ Failed: ${errorText}`);
    }
  } catch (error) {
    console.log(`  ❌ Error: ${error.message}`);
  }
  console.log('');
}

async function runTests() {
  console.log('🚀 Testing different photo serve paths...\n');
  
  for (const path of testPaths) {
    await testPath(path);
  }
  
  console.log('✅ All tests completed!');
}

runTests();
