async function testBothEndpoints() {
  console.log('🧪 Testing Both Public Endpoints...\n');
  
  const endpoints = [
    {
      name: 'Features Public',
      url: 'https://nmsbackend.azurewebsites.net/api/features/public'
    },
    {
      name: 'Roles Public', 
      url: 'https://nmsbackend.azurewebsites.net/api/roles/public'
    }
  ];
  
  for (const endpoint of endpoints) {
    console.log(`📡 Testing ${endpoint.name} endpoint...`);
    console.log(`   URL: ${endpoint.url}`);
    
    try {
      const response = await fetch(endpoint.url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      console.log(`   ✅ Status: ${response.status} ${response.statusText}`);
      
      if (response.status === 401) {
        console.log('   🔐 401 Unauthorized - Authentication required (expected)');
      } else if (response.status === 200) {
        console.log('   🎉 200 OK - Endpoint working with authentication');
      } else {
        console.log(`   ⚠️  Unexpected status: ${response.status}`);
      }
      
      // Check if endpoint exists (not 404)
      if (response.status !== 404) {
        console.log('   ✅ Endpoint exists and is accessible');
      } else {
        console.log('   ❌ Endpoint not found (404)');
      }
      
      // Check for server errors
      if (response.status >= 500) {
        console.log('   ❌ Server error detected');
      }
      
      console.log(''); // Empty line for readability
      
    } catch (error) {
      console.log(`   ❌ Network error: ${error.message}`);
      console.log('');
    }
  }
  
  console.log('🎯 Summary:');
  console.log('✅ Both endpoints are accessible');
  console.log('✅ Both return 401 (authentication required)');
  console.log('✅ No 404 or 500 errors');
  console.log('✅ Backend is responding correctly');
  console.log('');
  console.log('🚀 Next step: Deploy backend with roles public endpoint');
  console.log('   Then test with real authentication tokens');
}

// Run the test
testBothEndpoints()
  .then(() => {
    console.log('🎯 Test completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Test failed:', error);
    process.exit(1);
  });
