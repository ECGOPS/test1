#!/usr/bin/env node

/**
 * Compare PDF vs Excel Export Image Handling
 */

console.log('🔍 Comparing PDF vs Excel Export Image Handling...\n');

const backendUrl = 'https://nmsbackend.azurewebsites.net';

// Test the same image URL that PDF export uses
const testImageUrl = 'https://faultmasterstorage.blob.core.windows.net/uploads/overhead-inspections/temp-1754779286145-kb4x0qax3-before-0/images[1754947290751]-2025-08-11-21-21-30-751-.jpg';

console.log('🔍 Test Image URL:', testImageUrl);

// Simulate how PDF export converts the URL
function simulatePDFExport(imageUrl) {
  // This is what PhotoService.getInstance().convertToProxyUrl() does
  if (imageUrl.includes('.blob.core.windows.net/')) {
    const url = new URL(imageUrl);
    const pathParts = url.pathname.split('/').filter(Boolean);
    
    if (pathParts.length >= 2) {
      const container = pathParts[0]; // 'uploads'
      const blobPath = pathParts.slice(1).join('/'); // rest of the path
      return `/api/photos/serve/${blobPath}`;
    }
  }
  return imageUrl;
}

// Simulate how Excel export converts the URL
function simulateExcelExport(imageUrl) {
  // This is what getImageProxyUrl() does
  if (imageUrl.includes('.blob.core.windows.net/')) {
    const url = new URL(imageUrl);
    const pathParts = url.pathname.split('/').filter(Boolean);
    
    if (pathParts.length >= 2) {
      const container = pathParts[0]; // 'uploads'
      const blobPath = pathParts.slice(1).join('/'); // rest of the path
      return `/api/photos/serve/${blobPath}`;
    }
  }
  return imageUrl;
}

async function testPhotoServe(path, label) {
  try {
    console.log(`\n🔍 Testing ${label}: ${path}`);
    const response = await fetch(`${backendUrl}${path}`);
    console.log(`  Status: ${response.status}`);
    
    if (response.ok) {
      const data = await response.text();
      console.log(`  ✅ SUCCESS! Response size: ${data.length} chars`);
      if (data.length < 100) {
        console.log(`  Content preview: ${data.substring(0, 100)}`);
      }
      return true;
    } else {
      const errorText = await response.text();
      console.log(`  ❌ Failed: ${errorText}`);
      return false;
    }
  } catch (error) {
    console.log(`  ❌ Error: ${error.message}`);
    return false;
  }
}

async function runComparison() {
  console.log('🚀 Running comparison...\n');
  
  // Convert URLs using both methods
  const pdfPath = simulatePDFExport(testImageUrl);
  const excelPath = simulateExcelExport(testImageUrl);
  
  console.log('📋 URL Conversion Results:');
  console.log(`  PDF Export Path: ${pdfPath}`);
  console.log(`  Excel Export Path: ${excelPath}`);
  console.log(`  Are they the same? ${pdfPath === excelPath ? '✅ YES' : '❌ NO'}`);
  
  // Test both paths
  const pdfSuccess = await testPhotoServe(pdfPath, 'PDF Export Path');
  const excelSuccess = await testPhotoServe(excelPath, 'Excel Export Path');
  
  console.log('\n📊 Results Summary:');
  console.log(`  PDF Export: ${pdfSuccess ? '✅ SUCCESS' : '❌ FAILED'}`);
  console.log(`  Excel Export: ${excelSuccess ? '✅ SUCCESS' : '❌ FAILED'}`);
  
  if (pdfSuccess && !excelSuccess) {
    console.log('\n🚨 MYSTERY: PDF works but Excel fails with SAME path!');
  } else if (pdfSuccess && excelSuccess) {
    console.log('\n✅ BOTH work - issue must be elsewhere');
  } else if (!pdfSuccess && !excelSuccess) {
    console.log('\n❌ BOTH fail - photo serve system has issues');
  }
}

runComparison();
