async function testFeaturesWithToken() {
  console.log('🧪 Testing /api/features/public endpoint with authentication...');
  
  try {
    // You'll need to get a real JWT token from your browser
    // Go to your app, login, open DevTools → Console, and run:
    // localStorage.getItem('accessToken') or check the Network tab
    
    const token = process.env.JWT_TOKEN || 'your-jwt-token-here';
    
    if (token === 'your-jwt-token-here') {
      console.log('❌ Please set JWT_TOKEN environment variable with a real token');
      console.log('🔍 To get a token:');
      console.log('   1. Login to your app in browser');
      console.log('   2. Open DevTools → Console');
      console.log('   3. Run: localStorage.getItem("accessToken")');
      console.log('   4. Copy the token and set: $env:JWT_TOKEN="your-token"');
      return;
    }
    
    console.log('🔐 Using JWT token for authentication...');
    console.log('📡 Making authenticated request to /api/features/public...');
    
    const response = await fetch('https://nmsbackend.azurewebsites.net/api/features/public', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('📊 Response status:', response.status);
    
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
          console.log(`      Permissions: ${feature.permissions?.length || 0}`);
        });
      }
      
      // Check for analytics features specifically
      const analyticsFeatures = features.filter(f => 
        f.name === 'analytics' || f.name === 'control_system_analytics'
      );
      
      console.log('\n📊 Analytics Features Found:');
      if (analyticsFeatures.length > 0) {
        analyticsFeatures.forEach(feature => {
          console.log(`   ✅ ${feature.name} (ID: ${feature.id})`);
          console.log(`      Active: ${feature.isActive}`);
          console.log(`      Category: ${feature.category}`);
        });
      } else {
        console.log('   ❌ No analytics features found');
      }
      
      // Check for other important features
      const importantFeatures = ['asset_management', 'overhead_line_inspection', 'substation_inspection'];
      console.log('\n🔑 Important Features Check:');
      importantFeatures.forEach(featureName => {
        const feature = features.find(f => f.name === featureName);
        if (feature) {
          console.log(`   ✅ ${featureName} - Active: ${feature.isActive}`);
        } else {
          console.log(`   ❌ ${featureName} - Not found`);
        }
      });
      
    } else {
      const errorText = await response.text();
      console.log('❌ Response not ok. Error body:', errorText);
      
      if (response.status === 401) {
        console.log('🔐 401 Unauthorized - Token might be invalid or expired');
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
  }
}

// Run the test
testFeaturesWithToken()
  .then(() => {
    console.log('\n🎯 Test completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Test failed:', error);
    process.exit(1);
  });
