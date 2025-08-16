#!/usr/bin/env node

/**
 * Test Script for Photo Serve Endpoint
 * This script tests the backend photo serve functionality without needing the frontend
 */

const https = require('https');
const http = require('http');

// Configuration
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';
const TEST_IMAGE_URL = 'https://faultmasterstorage.blob.core.windows.net/uploads/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0/images[1754779287545]-2025-08-09-22-41-27-545-.jpg';

console.log('🚀 Photo Serve Test Script Starting...\n');
console.log(`Backend URL: ${BACKEND_URL}`);
console.log(`Test Image URL: ${TEST_IMAGE_URL}\n`);

// Helper function to make HTTP requests
function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const isHttps = urlObj.protocol === 'https:';
    const client = isHttps ? https : http;
    
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: options.headers || {}
    };

    const req = client.request(requestOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: data
        });
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (options.body) {
      req.write(options.body);
    }
    
    req.end();
  });
}

// Test 1: Backend Health Check
async function testBackendHealth() {
  console.log('🔍 Test 1: Backend Health Check');
  try {
    const response = await makeRequest(`${BACKEND_URL}/api/photos/test`);
    console.log(`Status: ${response.status}`);
    
    if (response.status === 200) {
      const data = JSON.parse(response.data);
      console.log(`✅ Backend is healthy! Found ${data.blobCount} blobs in container '${data.container}'`);
      
      if (data.blobs && data.blobs.length > 0) {
        console.log('\nSample blobs:');
        data.blobs.slice(0, 5).forEach((blob, index) => {
          console.log(`  ${index + 1}. ${blob.name} (${blob.size} bytes)`);
        });
      }
    } else {
      console.log(`❌ Backend health check failed: ${response.status}`);
      console.log('Response:', response.data);
    }
  } catch (error) {
    console.log(`❌ Backend health check error: ${error.message}`);
  }
  console.log('');
}

// Test 2: Parse Azure URL and Create Photo Serve Path
function testUrlParsing() {
  console.log('🔍 Test 2: URL Parsing and Path Creation');
  try {
    const url = new URL(TEST_IMAGE_URL);
    const pathParts = url.pathname.split('/').filter(Boolean);
    
    console.log('URL Path Parts:', pathParts);
    
    const container = pathParts[0]; // 'uploads'
    const subContainer = pathParts[1]; // 'overhead-inspections'
    const blobPath = pathParts.slice(2).join('/');
    
    const photoServePath = `/api/photos/serve/${subContainer}/${blobPath}`;
    
    console.log(`Container: ${container}`);
    console.log(`Sub-Container: ${subContainer}`);
    console.log(`Blob Path: ${blobPath}`);
    console.log(`Photo Serve URL: ${photoServePath}`);
    console.log(`Expected Azure Path: ${container}/${subContainer}/${blobPath}`);
    
    return photoServePath;
  } catch (error) {
    console.log(`❌ URL parsing error: ${error.message}`);
    return null;
  }
  console.log('');
}

// Test 3: Test Photo Serve Endpoint
async function testPhotoServe(photoServePath) {
  if (!photoServePath) return;
  
  console.log('🔍 Test 3: Photo Serve Endpoint Test');
  try {
    const response = await makeRequest(`${BACKEND_URL}${photoServePath}`);
    console.log(`Status: ${response.status}`);
    console.log(`Content-Type: ${response.headers['content-type']}`);
    console.log(`Content-Length: ${response.headers['content-length']}`);
    
    if (response.status === 200) {
      console.log('✅ Photo serve endpoint working!');
      console.log(`Response size: ${response.data.length} characters`);
      
      // Check if response looks like an image
      if (response.data.startsWith('PNG') || response.data.startsWith('JFIF') || response.data.startsWith('GIF8')) {
        console.log('✅ Response appears to be image data');
      } else {
        console.log('⚠️ Response may not be image data');
        console.log('First 100 characters:', response.data.substring(0, 100));
      }
    } else {
      console.log(`❌ Photo serve failed: ${response.status}`);
      try {
        const errorData = JSON.parse(response.data);
        console.log('Error details:', errorData);
      } catch {
        console.log('Response data:', response.data.substring(0, 200));
      }
    }
  } catch (error) {
    console.log(`❌ Photo serve test error: ${error.message}`);
  }
  console.log('');
}

// Test 4: Test Photo Serve with HEAD request
async function testPhotoServeHEAD(photoServePath) {
  if (!photoServePath) return;
  
  console.log('🔍 Test 4: Photo Serve HEAD Request Test');
  try {
    const response = await makeRequest(`${BACKEND_URL}${photoServePath}`, { method: 'HEAD' });
    console.log(`Status: ${response.status}`);
    console.log(`Content-Type: ${response.headers['content-type']}`);
    console.log(`Content-Length: ${response.headers['content-length']}`);
    
    if (response.status === 200) {
      console.log('✅ Photo serve HEAD request successful!');
      console.log('Headers:', response.headers);
    } else {
      console.log(`❌ Photo serve HEAD request failed: ${response.status}`);
    }
  } catch (error) {
    console.log(`❌ Photo serve HEAD test error: ${error.message}`);
  }
  console.log('');
}

// Test 5: Test with different image URL
async function testDifferentImage() {
  console.log('🔍 Test 5: Test with Different Image URL');
  
  // Try a different image URL from your logs
  const differentUrl = 'https://faultmasterstorage.blob.core.windows.net/uploads/overhead-inspections/temp-1754947288471-qzborg67o-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg';
  
  try {
    const url = new URL(differentUrl);
    const pathParts = url.pathname.split('/').filter(Boolean);
    const subContainer = pathParts[1];
    const blobPath = pathParts.slice(2).join('/');
    const photoServePath = `/api/photos/serve/${subContainer}/${blobPath}`;
    
    console.log(`Testing: ${photoServePath}`);
    
    const response = await makeRequest(`${BACKEND_URL}${photoServePath}`);
    console.log(`Status: ${response.status}`);
    
    if (response.status === 200) {
      console.log('✅ Different image test successful!');
    } else {
      console.log(`❌ Different image test failed: ${response.status}`);
    }
  } catch (error) {
    console.log(`❌ Different image test error: ${error.message}`);
  }
  console.log('');
}

// Main test runner
async function runTests() {
  console.log('='.repeat(60));
  console.log('📋 Running Photo Serve Tests...');
  console.log('='.repeat(60));
  
  // Test 1: Backend Health
  await testBackendHealth();
  
  // Test 2: URL Parsing
  const photoServePath = testUrlParsing();
  
  // Test 3: Photo Serve GET
  await testPhotoServe(photoServePath);
  
  // Test 4: Photo Serve HEAD
  await testPhotoServeHEAD(photoServePath);
  
  // Test 5: Different Image
  await testDifferentImage();
  
  console.log('='.repeat(60));
  console.log('✅ All tests completed!');
  console.log('='.repeat(60));
}

// Run the tests
runTests().catch(error => {
  console.error('❌ Test runner error:', error);
  process.exit(1);
});
