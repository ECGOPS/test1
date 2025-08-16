const axios = require('axios');

console.log('🔍 Checking Azure Backend Environment Variables...\n');

const BASE_URL = 'https://nmsbackend.azurewebsites.net';

async function checkEnvironmentVariables() {
  try {
    console.log('📡 Checking root endpoint for environment info...');
    
    const response = await axios.get(`${BASE_URL}/`);
    console.log('✅ Root endpoint working');
    
    if (response.data && response.data.environment) {
      console.log(`🌍 Environment: ${response.data.environment}`);
    }
    
    if (response.data && response.data.timestamp) {
      console.log(`⏰ Timestamp: ${response.data.timestamp}`);
    }
    
    console.log('\n🔍 Checking for Azure AD configuration...');
    
    // Try to access a protected endpoint to see what error we get
    try {
      const protectedResponse = await axios.get(`${BASE_URL}/api/health`);
      console.log('✅ Health endpoint working (unexpected!)');
    } catch (error) {
      if (error.response) {
        console.log(`📝 Health endpoint response: ${error.response.status} ${error.response.statusText}`);
        
        if (error.response.data) {
          console.log(`📄 Response data: ${JSON.stringify(error.response.data)}`);
        }
      }
    }
    
    console.log('\n🎯 Analysis:');
    console.log('The backend is running but all API endpoints are failing.');
    console.log('This suggests either:');
    console.log('1. Missing Azure AD environment variables');
    console.log('2. Incorrect Azure AD configuration');
    console.log('3. JWT middleware configuration issue');
    
  } catch (error) {
    console.error('❌ Error checking environment:', error.message);
  }
}

checkEnvironmentVariables().catch(console.error);
