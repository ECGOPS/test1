#!/usr/bin/env node

/**
 * Permission Update Script
 * 
 * This script allows you to update role permissions without modifying code.
 * Simply edit the permissions.json file and run this script to apply changes.
 * 
 * Usage:
 * node scripts/update-permissions.js
 * 
 * To add a new role to delete permissions:
 * 1. Edit backend/config/permissions.json
 * 2. Add the role to the "delete" array for the feature
 * 3. Run this script
 */

const fs = require('fs');
const path = require('path');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

function logHeader(message) {
  log(`\n${colors.bright}${colors.cyan}${'='.repeat(50)}${colors.reset}`);
  log(`${colors.bright}${colors.cyan} ${message}${colors.reset}`);
  log(`${colors.bright}${colors.cyan}${'='.repeat(50)}${colors.reset}\n`);
}

async function updatePermissions() {
  try {
    logHeader('PERMISSION UPDATE SCRIPT');
    
    // Read permissions configuration
    const permissionsPath = path.join(__dirname, '..', 'config', 'permissions.json');
    logInfo(`Reading permissions from: ${permissionsPath}`);
    
    if (!fs.existsSync(permissionsPath)) {
      logError('Permissions file not found!');
      return;
    }
    
    const permissions = JSON.parse(fs.readFileSync(permissionsPath, 'utf8'));
    logSuccess('Permissions file loaded successfully');
    
    // Display current permissions
    logHeader('CURRENT PERMISSIONS');
    
    Object.entries(permissions.features).forEach(([featureName, feature]) => {
      log(`${colors.bright}${featureName}${colors.reset}: ${feature.description}`, 'cyan');
      
      Object.entries(feature.permissions).forEach(([action, permission]) => {
        const roles = permission.roles.join(', ');
        log(`  ${action}: ${roles}`, 'yellow');
      });
      console.log();
    });
    
    // Validate permissions structure
    logHeader('VALIDATING PERMISSIONS');
    
    let isValid = true;
    const requiredActions = ['access', 'create', 'update', 'delete'];
    
    Object.entries(permissions.features).forEach(([featureName, feature]) => {
      requiredActions.forEach(action => {
        if (!feature.permissions[action]) {
          logError(`Missing ${action} permission for ${featureName}`);
          isValid = false;
        }
        
        if (!Array.isArray(feature.permissions[action].roles)) {
          logError(`Invalid roles array for ${featureName}.${action}`);
          isValid = false;
        }
      });
    });
    
    if (!isValid) {
      logError('Permission validation failed!');
      return;
    }
    
    logSuccess('All permissions are valid');
    
    // Check for role consistency
    logHeader('ROLE CONSISTENCY CHECK');
    
    const allRoles = new Set();
    Object.values(permissions.features).forEach(feature => {
      Object.values(feature.permissions).forEach(permission => {
        permission.roles.forEach(role => allRoles.add(role));
      });
    });
    
    const definedRoles = Object.keys(permissions.roles);
    const usedRoles = Array.from(allRoles);
    
    // Check for undefined roles
    const undefinedRoles = usedRoles.filter(role => !definedRoles.includes(role));
    if (undefinedRoles.length > 0) {
      logWarning(`Undefined roles found: ${undefinedRoles.join(', ')}`);
      logInfo('These roles are used in permissions but not defined in roles section');
    }
    
    // Check for unused roles
    const unusedRoles = definedRoles.filter(role => !usedRoles.includes(role));
    if (unusedRoles.length > 0) {
      logInfo(`Unused roles: ${unusedRoles.join(', ')}`);
    }
    
    logSuccess('Role consistency check completed');
    
    // Generate summary
    logHeader('PERMISSION SUMMARY');
    
    Object.entries(permissions.features).forEach(([featureName, feature]) => {
      const deleteRoles = feature.permissions.delete.roles;
      log(`${colors.bright}${featureName}${colors.reset} - Delete Access:`, 'cyan');
      log(`  ${deleteRoles.join(', ')}`, 'green');
    });
    
    logHeader('NEXT STEPS');
    logInfo('1. If you made changes to permissions.json, restart your backend server');
    logInfo('2. The new permissions will take effect immediately');
    logInfo('3. No code changes are required!');
    
    logSuccess('Permission update script completed successfully!');
    
  } catch (error) {
    logError(`Script failed: ${error.message}`);
    console.error(error);
  }
}

// Example of how to add a new role to delete permissions
function showExample() {
  logHeader('EXAMPLE: ADDING DELETE PERMISSION');
  logInfo('To give "senior_technician" delete access to equipment_failure_reporting:');
  console.log(`
  // In backend/config/permissions.json, change:
  "delete": {
    "description": "Can delete equipment failure reports",
    "roles": [
      "system_admin",
      "admin", 
      "global_engineer",
      "regional_engineer",
      "district_engineer"
    ]
  }
  
  // To:
  "delete": {
    "description": "Can delete equipment failure reports", 
    "roles": [
      "system_admin",
      "admin",
      "global_engineer", 
      "regional_engineer",
      "district_engineer",
      "senior_technician"  // ← Added this role
    ]
  }
  `);
  
  logInfo('Then restart your backend server - no code changes needed!');
}

// Run the script
if (require.main === module) {
  updatePermissions();
  
  // Show example if requested
  if (process.argv.includes('--example')) {
    showExample();
  }
}

module.exports = { updatePermissions, showExample };
