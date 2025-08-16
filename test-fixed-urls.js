#!/usr/bin/env node

/**
 * Test Fixed URL Generation
 */

console.log('🔍 Testing Fixed URL Generation...\n');

// Test the working URL from your example
const workingUrl = 'https://faultmasterstorage.blob.core.windows.net/uploads/overhead-inspections/temp-1754947288471-qzborg67o-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg';

// Simulate the fixed getImageProxyUrl function
function getImageProxyUrl(azureUrl) {
  try {
    const url = new URL(azureUrl);
    const pathParts = url.pathname.split('/');
    
    if (pathParts.length < 3) {
      console.warn('Invalid Azure URL format:', azureUrl);
      return azureUrl;
    }
    
    // pathParts[0] = '' (empty due to leading slash)
    // pathParts[1] = 'uploads' (container)
    // pathParts[2] = container name (e.g., 'overhead-inspections')
    // pathParts[3+] = blob path
    
    // Skip the first two parts (empty and 'uploads') and use the rest of the path
    const blobPath = pathParts.slice(2).join('/');
    
    // Get the backend base URL from environment or use the working Azure backend
    const backendUrl = process.env.VITE_API_BASE_URL || 'https://nmsbackend.azurewebsites.net';
    
    // Use the existing photo serve endpoint - it expects the full blob path without the container prefix
    return `${backendUrl}/api/photos/serve/${blobPath}`;
  } catch (error) {
    console.warn('Failed to parse Azure URL:', error);
    return azureUrl;
  }
}

// Test the URL conversion
console.log('🔍 Original Azure URL:');
console.log(workingUrl);

const convertedUrl = getImageProxyUrl(workingUrl);
console.log('\n🔧 Converted Photo Serve URL:');
console.log(convertedUrl);

// Test if it matches the working URL structure
const expectedPath = 'https://nmsbackend.azurewebsites.net/api/photos/serve/overhead-inspections/temp-1754947288471-qzborg67o-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg';

console.log('\n📋 Comparison:');
console.log(`Expected: ${expectedPath}`);
console.log(`Got:      ${convertedUrl}`);
console.log(`Match:    ${convertedUrl === expectedPath ? '✅ YES' : '❌ NO'}`);

if (convertedUrl === expectedPath) {
  console.log('\n🎉 URL conversion fix is working correctly!');
  console.log('Excel export should now use the full backend URL instead of localhost.');
} else {
  console.log('\n❌ URL conversion still has issues.');
}

// Test with environment variable
console.log('\n🔧 Testing with environment variable...');
process.env.VITE_API_BASE_URL = 'https://ecg-nms-backend.azurewebsites.net';

const convertedUrlWithEnv = getImageProxyUrl(workingUrl);
console.log('With VITE_API_BASE_URL:', convertedUrlWithEnv);

// Test the actual working URL from your backend
console.log('\n🔍 Testing actual working URL...');
const actualWorkingUrl = 'https://nmsbackend.azurewebsites.net/api/photos/serve/overhead-inspections/temp-1754947288471-qzborg67o-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg';
console.log('This URL should work:', actualWorkingUrl);
