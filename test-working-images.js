#!/usr/bin/env node

/**
 * Find Working Images in Your Storage
 */

console.log('🔍 Finding Working Images in Your Storage...\n');

const backendUrl = 'https://nmsbackend.azurewebsites.net';

// Test different possible image paths that might actually exist
const testPaths = [
  // Try different containers
  '/api/photos/serve/test.jpg',
  '/api/photos/serve/sample.jpg',
  '/api/photos/serve/logo.jpg',
  '/api/photos/serve/icon.jpg',
  
  // Try different subdirectories
  '/api/photos/serve/images/test.jpg',
  '/api/photos/serve/photos/test.jpg',
  '/api/photos/serve/assets/test.jpg',
  '/api/photos/serve/icons/test.jpg',
  
  // Try common image names
  '/api/photos/serve/ecg-logo.jpg',
  '/api/photos/serve/ecg-logo.png',
  '/api/photos/serve/logo.png',
  '/api/photos/serve/icon.png',
  
  // Try with different extensions
  '/api/photos/serve/test.png',
  '/api/photos/serve/sample.png',
  '/api/photos/serve/photo.png'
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
      return true; // Found a working image!
    } else {
      const errorText = await response.text();
      console.log(`  ❌ Failed: ${errorText}`);
    }
  } catch (error) {
    console.log(`  ❌ Error: ${error.message}`);
  }
  return false;
}

async function findWorkingImages() {
  console.log('🚀 Testing different image paths...\n');
  
  let foundCount = 0;
  
  for (const path of testPaths) {
    const success = await testPath(path);
    if (success) {
      foundCount++;
      console.log(`\n🎉 FOUND WORKING IMAGE: ${path}`);
    }
  }
  
  console.log('\n📊 Results Summary:');
  if (foundCount > 0) {
    console.log(`✅ Found ${foundCount} working image(s)!`);
    console.log('This means your photo serve system IS working for some images.');
  } else {
    console.log('❌ No working images found.');
    console.log('This confirms your photo serve system has issues.');
  }
}

findWorkingImages();
