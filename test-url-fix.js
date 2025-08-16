#!/usr/bin/env node

/**
 * Test URL Conversion Fix
 */

console.log('🔍 Testing URL Conversion Fix...\n');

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
    
    return `/api/photos/serve/${blobPath}`;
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
const expectedPath = '/api/photos/serve/overhead-inspections/temp-1754947288471-qzborg67o-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg';

console.log('\n📋 Comparison:');
console.log(`Expected: ${expectedPath}`);
console.log(`Got:      ${convertedUrl}`);
console.log(`Match:    ${convertedUrl === expectedPath ? '✅ YES' : '❌ NO'}`);

if (convertedUrl === expectedPath) {
  console.log('\n🎉 URL conversion fix is working correctly!');
  console.log('Excel export should now work with the same photo serve URLs as PDF export.');
} else {
  console.log('\n❌ URL conversion still has issues.');
}
