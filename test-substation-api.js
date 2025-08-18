// Simple test script to check substation inspections API
const fetch = require('node-fetch');

async function testSubstationAPI() {
  try {
    console.log('Testing substation inspections API...');
    
    // Test the development endpoint
    const devUrl = 'http://localhost:3001/api/substationInspections';
    console.log('Testing development endpoint:', devUrl);
    
    try {
      const devResponse = await fetch(devUrl);
      console.log('Development endpoint status:', devResponse.status);
      if (devResponse.ok) {
        const devData = await devResponse.json();
        console.log('Development endpoint response structure:', {
          type: typeof devData,
          isArray: Array.isArray(devData),
          hasData: devData && typeof devData === 'object' && 'data' in devData,
          keys: devData ? Object.keys(devData) : 'null'
        });
        if (devData && typeof devData === 'object' && 'data' in devData) {
          console.log('Development endpoint data count:', devData.data.length);
        }
      }
    } catch (devError) {
      console.log('Development endpoint error:', devError.message);
    }
    
    // Test the production endpoint
    const prodUrl = 'http://localhost:3001/api/substations';
    console.log('Testing production endpoint:', prodUrl);
    
    try {
      const prodResponse = await fetch(prodUrl);
      console.log('Production endpoint status:', prodResponse.status);
      if (prodResponse.ok) {
        const prodData = await prodResponse.json();
        console.log('Production endpoint response structure:', {
          type: typeof prodData,
          isArray: Array.isArray(prodData),
          hasData: prodData && typeof prodData === 'object' && 'data' in prodData,
          keys: prodData ? Object.keys(prodData) : 'null'
        });
        if (prodData && typeof prodData === 'object' && 'data' in prodData) {
          console.log('Production endpoint data count:', prodData.data.length);
        }
      }
    } catch (prodError) {
      console.log('Production endpoint error:', prodError.message);
    }
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testSubstationAPI();




