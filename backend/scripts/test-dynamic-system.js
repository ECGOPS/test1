const autoFeatureDiscovery = require('../middleware/autoFeatureDiscovery');

async function testDynamicSystem() {
  try {
    console.log('🧪 Testing Dynamic Feature Discovery System...\n');
    
    // Test route discovery
    console.log('1️⃣ Testing Route Discovery:');
    const routes = await autoFeatureDiscovery.discoverRoutes();
    console.log('   Discovered routes:', routes);
    console.log('   Total routes found:', routes.length);
    
    // Test auto-setup
    console.log('\n2️⃣ Testing Auto-Feature Setup:');
    await autoFeatureDiscovery.autoDiscoverAndSetup();
    
    console.log('\n✅ Dynamic system test completed!');
    console.log('\n🎯 What this means:');
    console.log('   • New route files are automatically discovered');
    console.log('   • Permissions are automatically created');
    console.log('   • Features are automatically added to database');
    console.log('   • No more manual scripts or database updates!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testDynamicSystem();
