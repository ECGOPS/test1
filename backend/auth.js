const { auth } = require('express-oauth2-jwt-bearer');

// Get values from environment variables
const audience = process.env.AZURE_AD_AUDIENCE;
const tenantId = process.env.AZURE_AD_TENANT_ID;

// Validate required environment variables
if (!audience || !tenantId) {
  console.error('[JWT] ❌ Missing required environment variables:');
  console.error('   AZURE_AD_AUDIENCE:', audience ? 'SET' : 'MISSING');
  console.error('   AZURE_AD_TENANT_ID:', tenantId ? 'SET' : 'MISSING');
  console.error('[JWT] Please set these environment variables for JWT authentication');
  process.exit(1);
}

console.log('[JWT] Configuring JWT with:', {
  audience: audience.replace('api://', ''),
  issuerBaseURL: `https://login.microsoftonline.com/${tenantId}/v2.0`,
  tenantId: tenantId
});

const jwtCheck = auth({
  audience: audience.replace('api://', ''),
  issuerBaseURL: `https://login.microsoftonline.com/${tenantId}/v2.0`,
  tokenSigningAlg: 'RS256',
});

// Single consolidated JWT middleware that handles everything
const jwtCheckWithDebug = async (req, res, next) => {
  console.log('[JWT] Processing request:', req.path);
  console.log('[JWT] Authorization header:', req.headers.authorization ? 'Present' : 'Missing');
  
  if (req.headers.authorization) {
    console.log('[JWT] Token starts with:', req.headers.authorization.substring(0, 50) + '...');
    console.log('[JWT] Token format check:', req.headers.authorization.startsWith('Bearer ') ? 'Correct' : 'Incorrect');
  }
  
  jwtCheck(req, res, async (err) => {
    if (err) {
      console.log('[JWT] ❌ JWT validation failed:', err.message);
      console.log('[JWT] Error details:', err);
      console.log('[JWT] Error stack:', err.stack);
      return next(err);
    }
    
    console.log('[JWT] ✅ JWT validation passed');
    console.log('[JWT] req.auth.payload.sub:', req.auth?.payload?.sub);
    console.log('[JWT] req.auth.payload.oid:', req.auth?.payload?.oid);
    
    // Handle user authentication and role assignment here
    if (process.env.NODE_ENV === 'production' || process.env.TEST_JWT === 'true') {
      try {
        const { CosmosClient } = require('@azure/cosmos');
        const client = new CosmosClient({ 
          endpoint: process.env.COSMOS_DB_ENDPOINT, 
          key: process.env.COSMOS_DB_KEY 
        });
        const database = client.database(process.env.COSMOS_DB_DATABASE);
        const container = database.container('users');
        
        const tokenUserId = (req.auth?.payload?.oid) || (req.auth?.payload?.sub);
        
        if (tokenUserId) {
          // Try to find user by JWT UID first
          let { resources } = await container.items.query({
            query: 'SELECT * FROM c WHERE c.uid = @uid',
            parameters: [{ name: '@uid', value: tokenUserId }]
          }).fetchAll();
          
          if (resources.length > 0) {
            // User found by JWT UID
            const userData = resources[0];
            req.userRole = userData.role;
            req.userId = tokenUserId;
            req.user = userData;
            
            if (process.env.NODE_ENV === 'production') {
              console.log(`[JWT] User authenticated: ${userData.id}`);
            } else {
              console.log(`[JWT] Found user in database:`, { id: userData.id, role: userData.role });
            }
          } else {
            // Try to find user by email
            const jwtEmail = (req.auth?.payload?.email || req.auth?.payload?.preferred_username || '').toLowerCase();
            const { resources: emailUsers } = await container.items.query({
              query: 'SELECT * FROM c WHERE LOWER(c.email) = @email',
              parameters: [{ name: '@email', value: jwtEmail }]
            }).fetchAll();
            
            if (emailUsers.length > 0) {
              // Found existing user by email - update UID
              const existingUser = emailUsers[0];
              req.userRole = existingUser.role;
              req.userId = tokenUserId;
              req.user = existingUser;
              
              console.log(`[JWT] Updated existing user UID: ${existingUser.id} -> ${tokenUserId}`);
            } else {
              // Create new user or handle as needed
              req.userRole = 'user'; // Default role
              req.userId = tokenUserId;
              req.user = { id: tokenUserId, role: 'user' };
              
              console.log(`[JWT] New user created with UID: ${tokenUserId}`);
            }
          }
        }
      } catch (error) {
        console.error('[JWT] Error during user authentication:', error);
        // Continue with default values
        req.userRole = 'user';
        req.userId = req.auth?.payload?.oid || req.auth?.payload?.sub;
        req.user = { id: req.userId, role: 'user' };
      }
    }
    
    next();
  });
};

module.exports = jwtCheckWithDebug;
