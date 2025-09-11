#!/usr/bin/env node

/**
 * Form Security Testing Script
 * 
 * This script helps test the security of your Substation Status form
 * by providing automated tests and manual testing guidance.
 */

import https from 'https';
import http from 'http';

console.log('🔐 Form Security Testing - Substation Status Form');
console.log('================================================\n');

// Test functions
async function testFormEndpoint(url) {
  return new Promise((resolve) => {
    const client = url.startsWith('https') ? https : http;
    
    client.get(url, (res) => {
      console.log(`📡 Testing Form Endpoint: ${url}`);
      console.log(`  Status: ${res.statusCode}`);
      
      if (res.statusCode === 200) {
        console.log('  ✅ Form endpoint accessible');
      } else if (res.statusCode === 401) {
        console.log('  ✅ Authentication required (expected)');
      } else {
        console.log(`  📊 Response: ${res.statusCode}`);
      }
      
      console.log('');
      resolve(res.statusCode);
    }).on('error', (err) => {
      console.log(`❌ Failed to connect to ${url}: ${err.message}\n`);
      resolve(null);
    });
  });
}

async function testAPIEndpoint(url, method = 'POST') {
  return new Promise((resolve) => {
    const client = url.startsWith('https') ? https : http;
    
    const options = {
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };
    
    const req = client.request(url, options, (res) => {
      console.log(`📡 Testing API: ${method} ${url}`);
        console.log(`  Status: ${res.statusCode}`);
        
        if (res.statusCode === 401) {
          console.log('  ✅ Authentication required (expected)');
        } else if (res.statusCode === 400) {
        console.log('  ✅ Input validation working (expected for invalid data)');
        } else if (res.statusCode === 200) {
        console.log('  ⚠️  Request succeeded (check if this is expected)');
        } else {
          console.log(`  📊 Response: ${res.statusCode}`);
        }
        
        console.log('');
      resolve(res.statusCode);
    });
    
    req.on('error', (err) => {
      if (err.code === 'ECONNREFUSED') {
        console.log(`❌ Connection refused - is the backend server running?`);
      } else {
        console.log(`❌ API test failed for ${url}: ${err.message}`);
      }
      console.log('');
      resolve(null);
    });
    
    req.end();
  });
}

async function runFormSecurityTests() {
  console.log('🧪 Running Form Security Tests...\n');
  
  // Test form endpoint
  await testFormEndpoint('http://localhost:5173/substation-status');
  
  // Test API endpoints
  await testAPIEndpoint('http://localhost:3001/api/substation-status', 'POST');
  await testAPIEndpoint('http://localhost:3001/api/substation-status', 'GET');
  
  console.log('✅ Form security tests completed!\n');
}

async function checkServices() {
  console.log('🔍 Checking Service Status...\n');
  
  const services = [
    { name: 'Frontend (Vite)', url: 'http://localhost:5173' },
    { name: 'Backend (Express)', url: 'http://localhost:3001' }
  ];
  
  for (const service of services) {
    await testFormEndpoint(service.url);
  }
}

function printManualTestingGuide() {
  console.log('📋 Manual Testing Guide:');
  console.log('========================');
  console.log('');
  console.log('1. 🎯 Open the Form:');
  console.log('   - Navigate to: http://localhost:5173/substation-status');
  console.log('   - Open Browser Developer Tools (F12)');
  console.log('   - Go to Console and Network tabs');
  console.log('');
  console.log('2. 🧪 Test XSS Protection:');
  console.log('   - In "Inspector Name" field, enter: <script>alert("XSS")</script>');
  console.log('   - Expected: No alert popup, input is sanitized');
  console.log('');
  console.log('3. 🔒 Test Input Validation:');
  console.log('   - Leave required fields empty and try to submit');
  console.log('   - Enter invalid data in numeric fields');
  console.log('   - Expected: Validation errors appear');
  console.log('');
  console.log('4. 🛡️ Test SQL Injection:');
  console.log('   - In "Substation Name" field, enter: \'; DROP TABLE substations; --');
  console.log('   - Expected: Input treated as literal text, no SQL execution');
  console.log('');
  console.log('5. 📸 Test File Upload:');
  console.log('   - Try to upload non-image files');
  console.log('   - Try to upload very large files');
  console.log('   - Expected: File type and size validation');
  console.log('');
  console.log('6. 🔐 Test Authentication:');
  console.log('   - Try to access form without login');
  console.log('   - Expected: Redirected to login page');
  console.log('');
}

function printBrowserConsoleTests() {
  console.log('🛠️ Browser Console Tests:');
  console.log('==========================');
  console.log('');
  console.log('Copy and paste these commands in your browser console:');
  console.log('');
  console.log('// Test XSS protection in substation name field');
  console.log('document.getElementById(\'substationName\').value = \'<script>alert("xss")</script>\';');
  console.log('');
  console.log('// Test form validation');
  console.log('document.querySelector(\'form\').submit();');
  console.log('');
  console.log('// Test input sanitization in substation number field');
  console.log('const input = document.getElementById(\'substationNumber\');');
  console.log('input.value = "\'; DROP TABLE substations; --";');
  console.log('input.dispatchEvent(new Event(\'input\', { bubbles: true }));');
  console.log('');
  console.log('// Check security headers');
  console.log('fetch(\'http://localhost:3001/api/substation-status\', {method: \'POST\'})');
  console.log('  .then(response => console.log(\'Headers:\', response.headers));');
    console.log('');
}

async function main() {
  console.log('🚀 Starting Form Security Testing...\n');
  
  // Check if services are running
  await checkServices();
  
  // Run security tests
  await runFormSecurityTests();
  
  // Print manual testing guide
  printManualTestingGuide();
  
  // Print browser console tests
  printBrowserConsoleTests();
  
  console.log('📚 Documentation:');
  console.log('================');
  console.log('- FORM_SECURITY_TESTING_GUIDE.md');
  console.log('- SECURITY_ASSESSMENT_RESPONSE.md');
  console.log('- INPUT_VALIDATION_SAFETY_EXPLANATION.md');
  console.log('- SECURITY_DEMONSTRATION_GUIDE.md');
  console.log('');
  console.log('🎯 Ready for Form Security Testing!');
  console.log('');
  console.log('🔗 Key URLs:');
  console.log('- Form: http://localhost:5173/substation-status');
  console.log('- API: http://localhost:3001/api/substation-status');
  console.log('- Health: http://localhost:3001/api/health');
  console.log('');
}

// Run the tests
main().catch(console.error);