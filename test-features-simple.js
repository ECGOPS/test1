async function testFeaturesPublicEndpoint() {
  console.log('🧪 Testing /api/features/public endpoint...');
  
  try {
    // Test the public features endpoint
    console.log('📡 Making request to /api/features/public...');
    
    const response = await fetch('https://nmsbackend.azurewebsites.net/api/features/public', {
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
      const features = await response.json();
      console.log('✅ Features public endpoint successful!');
      console.log('📊 Total features found:', features.length);
      
      // Show first few features
      if (features.length > 0) {
        console.log('\n🎯 Sample features:');
        features.slice(0, 5).forEach((feature, index) => {
          console.log(`   ${index + 1}. ${feature.name} (${feature.id})`);
          console.log(`      Category: ${feature.category}`);
          console.log(`      Active: ${feature.isActive}`);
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
testFeaturesPublicEndpoint()
  .then(() => {
    console.log('\n🎯 Test completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Test failed:', error);
    process.exit(1);
  });
