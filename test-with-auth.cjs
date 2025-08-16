const axios = require('axios');

console.log('🔐 Testing Azure Backend with Authentication...\n');

const BASE_URL = 'https://nmsbackend.azurewebsites.net';

// Test with a sample JWT token (this will likely be invalid, but will show us the real error)
const SAMPLE_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

// List of endpoints to test with auth
const endpoints = [
  { name: 'Root (No Auth)', path: '/', method: 'GET', requiresAuth: false },
  { name: 'Health (No Auth)', path: '/api/health', method: 'GET', requiresAuth: false },
  { name: 'Districts (Auth)', path: '/api/districts', method: 'GET', requiresAuth: true },
  { name: 'Regions (Auth)', path: '/api/regions', method: 'GET', requiresAuth: true },
  { name: 'Users (Auth)', path: '/api/users', method: 'GET', requiresAuth: true }
];

async function testEndpoint(endpoint) {
  try {
    console.log(`📡 Testing ${endpoint.name} (${endpoint.method} ${endpoint.path})...`);
    
    const headers = {};
    if (endpoint.requiresAuth) {
      headers['Authorization'] = `Bearer ${SAMPLE_TOKEN}`;
      console.log(`   🔑 Using JWT token for authentication`);
    } else {
      console.log(`   🚫 No authentication required`);
    }
    
    let response;
    if (endpoint.method === 'GET') {
      response = await axios.get(`${BASE_URL}${endpoint.path}`, { headers });
    }
    
    console.log(`✅ ${endpoint.name}: ${response.status} OK`);
    
    // Show response data if it's not too long
    if (response.data && typeof response.data === 'object') {
      if (Array.isArray(response.data)) {
        console.log(`   📊 Data: Array with ${response.data.length} items`);
      } else {
        console.log(`   📊 Data: ${JSON.stringify(response.data).substring(0, 100)}...`);
      }
    }
    
    return { name: endpoint.name, status: 'success', code: response.status };
    
  } catch (error) {
    if (error.response) {
      console.log(`❌ ${endpoint.name}: ${error.response.status} ${error.response.statusText}`);
      
      if (error.response.status === 401) {
        console.log(`   🔐 Unauthorized - Invalid or missing token (expected for invalid token)`);
      } else if (error.response.status === 403) {
        console.log(`   🚫 Forbidden - Token valid but insufficient permissions`);
      } else if (error.response.status === 500) {
        console.log(`   🚨 Internal Server Error - Backend crash during request processing`);
      } else if (error.response.status === 404) {
        console.log(`   🔍 Not Found - Endpoint doesn't exist`);
      }
      
      // Show response body if available
      if (error.response.data) {
        console.log(`   📝 Error details: ${JSON.stringify(error.response.data).substring(0, 200)}...`);
      }
      
      return { name: endpoint.name, status: 'error', code: error.response.status, error: error.response.statusText };
    } else {
      console.log(`❌ ${endpoint.name}: Network Error - ${error.message}`);
      return { name: endpoint.name, status: 'network_error', error: error.message };
    }
  }
}

async function runAllTests() {
  console.log('🚀 Starting authenticated endpoint tests...\n');
  
  const results = [];
  
  for (const endpoint of endpoints) {
    const result = await testEndpoint(endpoint);
    results.push(result);
    console.log(''); // Add spacing between tests
  }
  
  // Summary
  console.log('📊 Test Results Summary:');
  console.log('========================');
  
  const successful = results.filter(r => r.status === 'success');
  const errors = results.filter(r => r.status === 'error');
  const networkErrors = results.filter(r => r.status === 'network_error');
  
  console.log(`✅ Working endpoints: ${successful.length}`);
  console.log(`❌ Error endpoints: ${errors.length}`);
  console.log(`🌐 Network errors: ${networkErrors.length}`);
  
  if (successful.length > 0) {
    console.log('\n✅ Working endpoints:');
    successful.forEach(r => console.log(`   - ${r.name} (${r.code})`));
  }
  
  if (errors.length > 0) {
    console.log('\n❌ Error endpoints:');
    errors.forEach(r => console.log(`   - ${r.name}: ${r.code} ${r.error || ''}`));
  }
  
  if (networkErrors.length > 0) {
    console.log('\n🌐 Network errors:');
    networkErrors.forEach(r => console.log(`   - ${r.name}: ${r.error}`));
  }
  
  console.log('\n🎯 Analysis:');
  
  // Check for specific patterns
  const authErrors = errors.filter(r => r.code === 401);
  const forbiddenErrors = errors.filter(r => r.code === 403);
  const serverErrors = errors.filter(r => r.code === 500);
  
  if (authErrors.length > 0) {
    console.log(`🔐 Authentication working: ${authErrors.length} endpoints returned 401 (expected for invalid token)`);
  }
  
  if (forbiddenErrors.length > 0) {
    console.log(`🚫 Authorization working: ${forbiddenErrors.length} endpoints returned 403 (token valid but insufficient permissions)`);
  }
  
  if (serverErrors.length > 0) {
    console.log(`🚨 Server errors: ${serverErrors.length} endpoints crashed with 500 (backend issue)`);
  }
  
  if (serverErrors.length === 0 && (authErrors.length > 0 || forbiddenErrors.length > 0)) {
    console.log('🎉 Backend is working correctly! Authentication/authorization is functioning.');
  } else if (serverErrors.length > 0) {
    console.log('⚠️  Backend has server errors - JWT middleware or route handlers are crashing.');
  }
}

runAllTests().catch(console.error);
