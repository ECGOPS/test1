import { apiRequest } from './src/lib/api.js';

async function testFeaturesPublicEndpoint() {
  console.log('🧪 Testing /api/features/public endpoint...');
  
  try {
    // Test the public features endpoint
    console.log('📡 Making request to /api/features/public...');
    
    const features = await apiRequest('/api/features/public', { method: 'GET' });
    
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
    
  } catch (error) {
    console.error('❌ Error testing features public endpoint:', error);
    
    if (error.message.includes('401')) {
      console.log('🔐 401 Unauthorized - Authentication required');
    } else if (error.message.includes('403')) {
      console.log('🚫 403 Forbidden - Insufficient permissions');
    } else if (error.message.includes('404')) {
      console.log('🔍 404 Not Found - Endpoint not found');
    } else if (error.message.includes('500')) {
      console.log('💥 500 Server Error - Backend issue');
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
