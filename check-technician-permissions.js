import { CosmosClient } from '@azure/cosmos';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables from backend/.env
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, 'backend/.env') });

// Configuration
const COSMOS_ENDPOINT = process.env.COSMOS_DB_ENDPOINT;
const COSMOS_KEY = process.env.COSMOS_DB_KEY;
const COSMOS_DATABASE = process.env.COSMOS_DB_DATABASE;
const containerId = 'roles';

if (!COSMOS_ENDPOINT || !COSMOS_KEY || !COSMOS_DATABASE) {
  console.error('❌ Missing required environment variables');
  console.error('Required: COSMOS_DB_ENDPOINT, COSMOS_DB_KEY, COSMOS_DB_DATABASE');
  process.exit(1);
}

async function checkTechnicianPermissions() {
  const client = new CosmosClient({ endpoint: COSMOS_ENDPOINT, key: COSMOS_KEY });
  const database = client.database(COSMOS_DATABASE);
  const container = database.container(containerId);

  try {
    console.log('🔍 Checking technician role permissions in database...');
    console.log('📊 Database:', COSMOS_DATABASE);
    console.log('📦 Container:', containerId);
    
    // Query for the technician role
    const query = "SELECT * FROM c WHERE c.name = 'technician'";
    const { resources: roles } = await container.items.query(query).fetchAll();
    
    if (roles.length === 0) {
      console.log('❌ Technician role not found in database');
      return;
    }
    
    const technicianRole = roles[0];
    console.log('\n✅ Found technician role:');
    console.log('   ID:', technicianRole.id);
    console.log('   Name:', technicianRole.name);
    console.log('   Display Name:', technicianRole.displayName);
    console.log('   Priority:', technicianRole.priority);
    console.log('   Access Level:', technicianRole.accessLevel);
    console.log('   Allowed Regions:', technicianRole.allowedRegions || []);
    console.log('   Allowed Districts:', technicianRole.allowedDistricts || []);
    console.log('   Is Active:', technicianRole.isActive);
    
    // Check permissions
    console.log('\n🔑 Current Permissions:');
    if (technicianRole.permissions && technicianRole.permissions.length > 0) {
      console.log('   Permissions array:', technicianRole.permissions);
      
      // Check for analytics permissions
      const hasAnalytics = technicianRole.permissions.includes('analytics');
      const hasControlSystemAnalytics = technicianRole.permissions.includes('control_system_analytics');
      
      console.log('\n📊 Analytics Access Check:');
      console.log('   Analytics:', hasAnalytics ? '✅ ACCESS' : '❌ NO ACCESS');
      console.log('   Control System Analytics:', hasControlSystemAnalytics ? '✅ ACCESS' : '❌ NO ACCESS');
      
      if (hasAnalytics || hasControlSystemAnalytics) {
        console.log('\n⚠️  WARNING: Technician currently has access to analytics pages!');
        console.log('   To remove access, you need to update the role and remove these permissions.');
      } else {
        console.log('\n✅ Technician does NOT have access to analytics pages (as intended)');
      }
      
    } else if (technicianRole.assignedFeatures && technicianRole.assignedFeatures.length > 0) {
      console.log('   Assigned Features array:', technicianRole.assignedFeatures);
      
      // Check for analytics permissions
      const hasAnalytics = technicianRole.assignedFeatures.includes('analytics');
      const hasControlSystemAnalytics = technicianRole.assignedFeatures.includes('control_system_analytics');
      
      console.log('\n📊 Analytics Access Check:');
      console.log('   Analytics:', hasAnalytics ? '✅ ACCESS' : '❌ NO ACCESS');
      console.log('   Control System Analytics:', hasControlSystemAnalytics ? '✅ ACCESS' : '❌ NO ACCESS');
      
      if (hasAnalytics || hasControlSystemAnalytics) {
        console.log('\n⚠️  WARNING: Technician currently has access to analytics pages!');
        console.log('   To remove access, you need to update the role and remove these permissions.');
      } else {
        console.log('\n✅ Technician does NOT have access to analytics pages (as intended)');
      }
      
    } else {
      console.log('   ❌ No permissions or assigned features found');
    }
    
    // Check other important fields
    console.log('\n📋 Additional Role Information:');
    console.log('   Created At:', technicianRole.createdAt);
    console.log('   Updated At:', technicianRole.updatedAt);
    console.log('   Created By:', technicianRole.createdBy);
    console.log('   Updated By:', technicianRole.updatedBy);
    
    // Check if role has any data access
    console.log('\n🌍 Data Access Scope:');
    if (technicianRole.accessLevel === 'global') {
      console.log('   Scope: Global (can access all regions and districts)');
    } else if (technicianRole.accessLevel === 'regional') {
      console.log('   Scope: Regional (limited to specific regions)');
      console.log('   Regions:', technicianRole.allowedRegions || 'None specified');
    } else if (technicianRole.accessLevel === 'district') {
      console.log('   Scope: District (limited to specific districts)');
      console.log('   Districts:', technicianRole.allowedDistricts || 'None specified');
    }
    
  } catch (error) {
    console.error('❌ Error checking technician role:', error);
  }
}

// Run the function
checkTechnicianPermissions()
  .then(() => {
    console.log('\n🎯 Script completed');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Script failed:', error);
    process.exit(1);
  });
