// Test if the backend is responding at all
const testBackendStatus = async () => {
  const baseUrl = 'https://nmsbackend.azurewebsites.net';
  
  console.log('🧪 Testing Backend Status...\n');
  console.log(`📍 Base URL: ${baseUrl}\n`);

  try {
    // Test 1: Basic connectivity (no auth required)
    console.log('🔍 Test 1: Basic Backend Connectivity');
    const response = await fetch(baseUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`   Status: ${response.status} ${response.statusText}`);
    console.log(`   Content-Length: ${response.headers.get('content-length') || 'Not set'}`);
    console.log(`   Server: ${response.headers.get('server') || 'Not set'}`);
    
    if (response.ok) {
      console.log(`   ✅ Backend is responding!`);
    } else {
      console.log(`   ⚠️  Backend responded but with status: ${response.status}`);
    }
    
    console.log('');
    
    // Test 2: Health check endpoint (if exists)
    console.log('🔍 Test 2: Health Check Endpoint');
    try {
      const healthResponse = await fetch(`${baseUrl}/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      console.log(`   Status: ${healthResponse.status} ${healthResponse.statusText}`);
      if (healthResponse.ok) {
        console.log(`   ✅ Health endpoint working`);
      } else {
        console.log(`   ⚠️  Health endpoint returned: ${healthResponse.status}`);
      }
    } catch (healthError) {
      console.log(`   ❌ Health endpoint failed: ${healthError.message}`);
    }
    
    console.log('');
    
    // Test 3: Try to reach the API root
    console.log('🔍 Test 3: API Root Endpoint');
    try {
      const apiResponse = await fetch(`${baseUrl}/api`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      console.log(`   Status: ${apiResponse.status} ${apiResponse.statusText}`);
      if (apiResponse.ok) {
        console.log(`   ✅ API root responding`);
      } else {
        console.log(`   ⚠️  API root returned: ${apiResponse.status}`);
      }
    } catch (apiError) {
      console.log(`   ❌ API root failed: ${apiError.message}`);
    }
    
    console.log('');
    
    // Test 4: Check if it's a timeout issue
    console.log('🔍 Test 4: Timeout Test (10 seconds)');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    try {
      const timeoutResponse = await fetch(`${baseUrl}/api/roles`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      console.log(`   Status: ${timeoutResponse.status} ${timeoutResponse.statusText}`);
      console.log(`   ✅ Backend responded within 10 seconds`);
      
    } catch (timeoutError) {
      clearTimeout(timeoutId);
      if (timeoutError.name === 'AbortError') {
        console.log(`   ⏰ Timeout after 10 seconds - backend is very slow or hanging`);
      } else {
        console.log(`   ❌ Error during timeout test: ${timeoutError.message}`);
      }
    }
    
  } catch (error) {
    console.log(`   💥 Network/Connection Error: ${error.message}`);
    console.log(`   🔍 Error type: ${error.name}`);
    console.log(`   📍 Error code: ${error.code || 'N/A'}`);
  }

  console.log('\n🏁 Backend status testing complete!');
};

testBackendStatus();
