const fetch = require('node-fetch');

async function testPermissionService() {
  console.log('🧪 Testing PermissionService Backend Connection...\n');
  
  try {
    // Test 1: Check if backend is accessible
    console.log('1️⃣ Testing backend accessibility...');
    const rolesResponse = await fetch('http://localhost:3001/api/roles', {
      headers: { 'Authorization': 'Bearer test' }
    });
    
    if (rolesResponse.ok) {
      const roles = await rolesResponse.json();
      console.log('✅ Backend accessible - Found', roles.length, 'roles');
      
      // Test 2: Check role structure
      console.log('\n2️⃣ Testing role structure...');
      const systemAdmin = roles.find(r => r.name === 'system_admin');
      if (systemAdmin) {
        console.log('✅ system_admin role found');
        console.log('   - permissions:', systemAdmin.permissions || 'undefined');
        console.log('   - assignedFeatures:', systemAdmin.assignedFeatures || 'undefined');
      }
      
      const globalEngineer = roles.find(r => r.name === 'global_engineer');
      if (globalEngineer) {
        console.log('✅ global_engineer role found');
        console.log('   - permissions:', globalEngineer.permissions || 'undefined');
        console.log('   - assignedFeatures:', globalEngineer.assignedFeatures || 'undefined');
      }
      
      // Test 3: Check features endpoint
      console.log('\n3️⃣ Testing features endpoint...');
      const featuresResponse = await fetch('http://localhost:3001/api/features', {
        headers: { 'Authorization': 'Bearer test' }
      });
      
      if (featuresResponse.ok) {
        const features = await featuresResponse.json();
        console.log('✅ Features accessible - Found', features.length, 'features');
        console.log('   Sample features:', features.slice(0, 3).map(f => f.name));
      } else {
        console.log('❌ Features endpoint failed:', featuresResponse.status);
      }
      
      // Test 4: Check new roles
      console.log('\n4️⃣ Testing new roles...');
      const newRoles = ['ict', 'project_engineer', 'district_manager', 'regional_general_manager', 'admin'];
      for (const roleName of newRoles) {
        const role = roles.find(r => r.name === roleName);
        if (role) {
          console.log(`✅ ${roleName} role found with ${role.permissions?.length || 0} permissions`);
        } else {
          console.log(`❌ ${roleName} role not found`);
        }
      }
      
    } else {
      console.log('❌ Backend not accessible:', rolesResponse.status);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testPermissionService();
