#!/usr/bin/env node

/**
 * Test Different Storage Path Structures
 */

console.log('🔍 Testing Different Storage Path Structures...\n');

const backendUrl = 'https://nmsbackend.azurewebsites.net';

// Test different possible path structures
const testPaths = [
  // Simple paths
  '/api/photos/serve/test.jpg',
  '/api/photos/serve/image.jpg',
  '/api/photos/serve/photo.jpg',
  
  // With subdirectories
  '/api/photos/serve/images/test.jpg',
  '/api/photos/serve/photos/test.jpg',
  '/api/photos/serve/uploads/test.jpg',
  
  // With your actual structure (simplified)
  '/api/photos/serve/overhead-inspections/test.jpg',
  '/api/photos/serve/overhead-inspections/sample.jpg',
  
  // Try without the complex filename
  '/api/photos/serve/overhead-inspections/temp-test.jpg',
  
  // Try with just the container
  '/api/photos/serve/uploads/test.jpg'
];

async function testPath(path) {
  try {
    console.log(`🔍 Testing: ${path}`);
    const response = await fetch(`${backendUrl}${path}`);
    console.log(`  Status: ${response.status}`);
    
    if (response.ok) {
      const data = await response.text();
      console.log(`  ✅ SUCCESS! Response size: ${data.length} chars`);
      if (data.length < 100) {
        console.log(`  Content preview: ${data.substring(0, 100)}`);
      }
      return true; // Found a working path!
    } else {
      const errorText = await response.text();
      console.log(`  ❌ Failed: ${errorText}`);
    }
  } catch (error) {
    console.log(`  ❌ Error: ${error.message}`);
  }
  return false;
}

async function runTests() {
  console.log('🚀 Testing different path structures...\n');
  
  for (const path of testPaths) {
    const success = await testPath(path);
    if (success) {
      console.log(`\n🎉 FOUND WORKING PATH: ${path}`);
      console.log('This means your photo serve is working, just the path was wrong!');
      break;
    }
  }
  
  console.log('\n✅ All tests completed!');
}

runTests();
