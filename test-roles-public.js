async function testRolesPublicEndpoint() {
  console.log('🧪 Testing /api/roles/public endpoint...');
  
  try {
    // Test the public roles endpoint
    console.log('📡 Making request to /api/roles/public...');
    
    const response = await fetch('https://nmsbackend.azurewebsites.net/api/roles/public', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        // Note: This will fail with 401 since we don't have a valid token
        // But it will show us if the endpoint exists and what the response structure is
      }
    });
    
    console.log('📊 Response status:', response.status);
    console.log('📊 Response headers:', Object.fromEntries(response.headers.entries()));
    
    if (response.ok) {
      const roles = await response.json();
      console.log('✅ Roles public endpoint successful!');
      console.log('📊 Total roles found:', roles.length);
      
      // Show first few roles
      if (roles.length > 0) {
        console.log('\n🎯 Sample roles:');
        roles.slice(0, 5).forEach((role, index) => {
          console.log(`   ${index + 1}. ${role.name} (${role.id})`);
          console.log(`      Priority: ${role.priority}`);
          console.log(`      Access Level: ${role.accessLevel}`);
          console.log(`      Assigned Features: ${role.assignedFeatures?.length || 0}`);
          console.log(`      Allowed Regions: ${role.allowedRegions?.length || 0}`);
          console.log(`      Allowed Districts: ${role.allowedDistricts?.length || 0}`);
        });
      }
    } else {
      const errorText = await response.text();
      console.log('❌ Response not ok. Error body:', errorText);
      
      if (response.status === 401) {
        console.log('🔐 401 Unauthorized - Authentication required (expected without token)');
      } else if (response.status === 403) {
        console.log('🚫 403 Forbidden - Insufficient permissions');
      } else if (response.status === 404) {
        console.log('🔍 404 Not Found - Endpoint not found');
      } else if (response.status === 500) {
        console.log('💥 500 Server Error - Backend issue');
      }
    }
    
  } catch (error) {
    console.error('❌ Network error:', error.message);
    
    if (error.message.includes('fetch')) {
      console.log('🌐 Fetch error - possible CORS or network issue');
    } else if (error.message.includes('timeout')) {
      console.log('⏰ Timeout error - request took too long');
    }
  }
}

// Run the test
testRolesPublicEndpoint()
  .then(() => {
    console.log('\n🎯 Test completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Test failed:', error);
    process.exit(1);
  });
