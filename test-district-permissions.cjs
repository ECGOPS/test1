const axios = require('axios');

console.log('🧪 Testing District Permissions...');

// Test configuration
const BASE_URL = 'http://localhost:8080';
const TEST_DISTRICT_ID = 'test-district-001';

// Test data
const testDistrictData = {
  name: 'Test District',
  regionId: 'test-region-001',
  population: 50000,
  updatedAt: new Date().toISOString()
};

// Test functions
async function testDistrictPermissions() {
  try {
    console.log('🔗 Testing district update permissions...');
    
    // Test 1: Try to update a district (this should now work with your role)
    console.log('📝 Testing district update...');
    const updateResponse = await axios.put(`${BASE_URL}/api/districts/${TEST_DISTRICT_ID}`, testDistrictData, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ District update successful!');
    console.log('📊 Response:', updateResponse.data);
    
  } catch (error) {
    if (error.response) {
      console.log(`❌ HTTP Error: ${error.response.status}`);
      console.log('📝 Response:', error.response.data);
      
      if (error.response.status === 403) {
        console.log('🚫 Still getting 403 - Check your user role');
        console.log('💡 Make sure your user has one of these roles:');
        console.log('   - regional_engineer');
        console.log('   - project_engineer');
        console.log('   - district_engineer');
        console.log('   - regional_general_manager');
        console.log('   - district_manager');
        console.log('   - system_admin');
      }
    } else {
      console.error('❌ Network Error:', error.message);
    }
  }
}

// Test district creation
async function testDistrictCreation() {
  try {
    console.log('\n🏗️ Testing district creation...');
    
    const createResponse = await axios.post(`${BASE_URL}/api/districts`, {
      id: 'test-district-002',
      name: 'New Test District',
      regionId: 'test-region-001',
      population: 75000,
      createdAt: new Date().toISOString()
    }, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ District creation successful!');
    console.log('📊 Response:', createResponse.data);
    
  } catch (error) {
    if (error.response) {
      console.log(`❌ HTTP Error: ${error.response.status}`);
      console.log('📝 Response:', error.response.data);
    } else {
      console.error('❌ Network Error:', error.message);
    }
  }
}

// Test district reading
async function testDistrictReading() {
  try {
    console.log('\n📖 Testing district reading...');
    
    const readResponse = await axios.get(`${BASE_URL}/api/districts`);
    
    console.log('✅ District reading successful!');
    console.log(`📊 Found ${readResponse.data.length} districts`);
    
  } catch (error) {
    if (error.response) {
      console.log(`❌ HTTP Error: ${error.response.status}`);
      console.log('📝 Response:', error.response.data);
    } else {
      console.error('❌ Network Error:', error.message);
    }
  }
}

// Run all tests
async function runAllTests() {
  console.log('🚀 Starting district permission tests...\n');
  
  await testDistrictReading();
  await testDistrictCreation();
  await testDistrictPermissions();
  
  console.log('\n🎉 All tests completed!');
}

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = { testDistrictPermissions, testDistrictCreation, testDistrictReading };
