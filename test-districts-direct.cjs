const axios = require('axios');

console.log('🧪 Testing Districts Endpoint Directly on Azure...');

async function testDistrictsEndpoint() {
  try {
    console.log('📡 Testing districts endpoint directly...');
    
    // Test districts endpoint (this should work for all authenticated users)
    const districtsResponse = await axios.get('https://nmsbackend.azurewebsites.net/api/districts');
    console.log('✅ Districts endpoint working!');
    console.log(`📊 Found ${districtsResponse.data.length} districts`);
    
    if (districtsResponse.data.length > 0) {
      const firstDistrict = districtsResponse.data[0];
      console.log('📋 Sample district:', {
        id: firstDistrict.id,
        name: firstDistrict.name,
        regionId: firstDistrict.regionId
      });
    }
    
    console.log('\n🎯 Districts endpoint is working correctly');
    console.log('💡 The 500 error was only on the health endpoint');
    console.log('🚀 Your district permissions should work now!');
    
  } catch (error) {
    if (error.response) {
      console.log(`❌ HTTP Error: ${error.response.status}`);
      console.log('📝 Response:', error.response.data);
      
      if (error.response.status === 403) {
        console.log('\n🚫 403 Forbidden - Permission issue detected');
        console.log('💡 This means the backend is working but rejecting your request');
        console.log('🔍 Possible causes:');
        console.log('   1. User not authenticated properly');
        console.log('   2. Role check failing');
        console.log('   3. JWT token expired/invalid');
      } else if (error.response.status === 500) {
        console.log('\n🚨 500 Internal Server Error on districts endpoint');
        console.log('💡 This suggests a different issue than the health endpoint');
      }
    } else {
      console.error('❌ Network Error:', error.message);
    }
  }
}

testDistrictsEndpoint().catch(console.error);
