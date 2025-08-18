const axios = require('axios');

console.log('🧪 Testing Multiple Azure Backend Endpoints...\n');

const BASE_URL = 'https://nmsbackend.azurewebsites.net';

// List of endpoints to test
const endpoints = [
  { name: 'Root', path: '/', method: 'GET' },
  { name: 'Health', path: '/api/health', method: 'GET' },
  { name: 'Districts', path: '/api/districts', method: 'GET' },
  { name: 'Regions', path: '/api/regions', method: 'GET' },
  { name: 'Users', path: '/api/users', method: 'GET' },
  { name: 'Chat Messages', path: '/api/messages', method: 'GET' },
  { name: 'Broadcast Messages', path: '/api/broadcasts', method: 'GET' },
  { name: 'OP5 Faults', path: '/api/op5Faults', method: 'GET' },
  { name: 'Control Outages', path: '/api/controlOutages', method: 'GET' },
  { name: 'Substations', path: '/api/substations', method: 'GET' },
  { name: 'Photos', path: '/api/photos', method: 'GET' }
];

async function testEndpoint(endpoint) {
  try {
    console.log(`📡 Testing ${endpoint.name} (${endpoint.method} ${endpoint.path})...`);
    
    let response;
    if (endpoint.method === 'GET') {
      response = await axios.get(`${BASE_URL}${endpoint.path}`);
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
      
      if (error.response.status === 403) {
        console.log(`   🚫 Forbidden - Authentication/Authorization issue`);
      } else if (error.response.status === 500) {
        console.log(`   🚨 Internal Server Error - Backend crash`);
      } else if (error.response.status === 404) {
        console.log(`   🔍 Not Found - Endpoint doesn't exist`);
      }
      
      return { name: endpoint.name, status: 'error', code: error.response.status, error: error.response.statusText };
    } else {
      console.log(`❌ ${endpoint.name}: Network Error - ${error.message}`);
      return { name: endpoint.name, status: 'network_error', error: error.message };
    }
  }
}

async function runAllTests() {
  console.log('🚀 Starting comprehensive endpoint tests...\n');
  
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
  if (successful.length === 0) {
    console.log('🚨 All endpoints are failing - Major backend issue');
  } else if (errors.length > 0) {
    console.log('⚠️  Some endpoints working, some failing - Partial backend issue');
  } else {
    console.log('🎉 All endpoints working - Backend is healthy');
  }
}

runAllTests().catch(console.error);
