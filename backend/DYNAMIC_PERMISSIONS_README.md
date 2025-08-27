# 🔐 Dynamic Permissions System

This system allows you to **manage role permissions without modifying code**. Simply edit a JSON file and restart the server to apply changes.

## 🎯 What This Solves

**Before (Hardcoded):**
```javascript
// Every time you want to change permissions, you had to:
router.delete('/:id', requireRole([
  'district_engineer', 'regional_engineer', 'project_engineer', 
  'regional_general_manager', 'global_engineer', 'system_admin'
]), async (req, res) => {
  // ... code
});
```

**After (Dynamic):**
```javascript
// Permissions are managed externally - no code changes needed!
router.delete('/:id', dynamicPermissions.requireDelete('equipment_failure_reporting'), async (req, res) => {
  // ... code
});
```

## 📁 File Structure

```
backend/
├── middleware/
│   └── dynamicPermissions.js      # Dynamic permission middleware
├── config/
│   └── permissions.json           # Permission configuration file
├── scripts/
│   └── update-permissions.js      # Permission validation script
└── routes/
    └── equipmentFailureReports.js # Routes using dynamic permissions
```

## 🚀 How to Use

### 1. **Add Delete Permission for a New Role**

**Example:** Give `senior_technician` delete access to equipment failure reports

**Step 1:** Edit `backend/config/permissions.json`
```json
{
  "features": {
    "equipment_failure_reporting": {
      "permissions": {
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
      }
    }
  }
}
```

**Step 2:** Restart your backend server
```bash
# The new permission takes effect immediately!
# No code changes required!
```

### 2. **Remove Delete Permission from a Role**

**Example:** Remove delete access from `district_engineer`

**Step 1:** Edit `backend/config/permissions.json`
```json
{
  "features": {
    "equipment_failure_reporting": {
      "permissions": {
        "delete": {
          "description": "Can delete equipment failure reports",
          "roles": [
            "system_admin",
            "admin",
            "global_engineer",
            "regional_engineer"
            // district_engineer removed
          ]
        }
      }
    }
  }
}
```

**Step 2:** Restart your backend server

### 3. **Add a New Feature**

**Example:** Add permissions for a new "maintenance_scheduling" feature

**Step 1:** Edit `backend/config/permissions.json`
```json
{
  "features": {
    "maintenance_scheduling": {
      "description": "Maintenance Scheduling System",
      "permissions": {
        "access": {
          "description": "Can view maintenance schedules",
          "roles": ["system_admin", "admin", "global_engineer", "regional_engineer"]
        },
        "create": {
          "description": "Can create maintenance schedules",
          "roles": ["system_admin", "admin", "global_engineer", "regional_engineer"]
        },
        "update": {
          "description": "Can edit maintenance schedules",
          "roles": ["system_admin", "admin", "global_engineer", "regional_engineer"]
        },
        "delete": {
          "description": "Can delete maintenance schedules",
          "roles": ["system_admin", "admin", "global_engineer"]
        }
      }
    }
  }
}
```

**Step 2:** Use in your route
```javascript
const dynamicPermissions = require('../middleware/dynamicPermissions');

router.get('/', dynamicPermissions.requireAccess('maintenance_scheduling'), async (req, res) => {
  // ... code
});

router.post('/', dynamicPermissions.requireCreate('maintenance_scheduling'), async (req, res) => {
  // ... code
});

router.put('/:id', dynamicPermissions.requireUpdate('maintenance_scheduling'), async (req, res) => {
  // ... code
});

router.delete('/:id', dynamicPermissions.requireDelete('maintenance_scheduling'), async (req, res) => {
  // ... code
});
```

## 🛠️ Available Permission Actions

Each feature supports these actions:

- **`access`** - Can view/read data
- **`create`** - Can create new records
- **`update`** - Can edit existing records  
- **`delete`** - Can delete records

## 👥 Available Roles

- `system_admin` - Full access to everything
- `admin` - Full access to everything
- `global_engineer` - Access to all regions/districts
- `regional_engineer` - Access to specific region
- `district_engineer` - Access to specific district
- `senior_technician` - Limited access within district
- `technician` - Limited access within district
- `assistant_technician` - Limited access within district
- `supervisor` - View-only access
- `operator` - Basic access
- `viewer` - Read-only access

## 🔍 Validation and Testing

### Run Permission Validation Script

```bash
cd backend
node scripts/update-permissions.js
```

This script will:
- ✅ Validate permission structure
- ✅ Check role consistency
- ✅ Show current permissions
- ✅ Identify any issues

### Show Example Usage

```bash
cd backend
node scripts/update-permissions.js --example
```

## 📋 Current Features with Dynamic Permissions

1. **`equipment_failure_reporting`** - Equipment Failure Reports
2. **`overhead_line_inspection`** - Overhead Line Inspections
3. **`substation_inspection`** - Substation Inspections
4. **`load_monitoring`** - Load Monitoring System

## 🔄 Migration from Hardcoded to Dynamic

### Before (Old Way)
```javascript
router.delete('/:id', requireRole(['district_engineer', 'regional_engineer', 'global_engineer', 'system_admin']), async (req, res) => {
  // ... code
});
```

### After (New Way)
```javascript
router.delete('/:id', dynamicPermissions.requireDelete('equipment_failure_reporting'), async (req, res) => {
  // ... code
});
```

## 🚨 Important Notes

1. **Always restart your backend server** after changing `permissions.json`
2. **Permissions are cached** for 5 minutes for performance
3. **Fallback permissions** are used if the database is unavailable
4. **Validation script** helps catch configuration errors
5. **No code deployment needed** for permission changes

## 🎉 Benefits

- ✅ **No code changes** for permission updates
- ✅ **Instant permission changes** (just restart server)
- ✅ **Centralized permission management**
- ✅ **Easy to audit** and review permissions
- ✅ **Consistent permission structure** across features
- ✅ **Fallback system** for reliability
- ✅ **Validation tools** to prevent errors

## 🆘 Troubleshooting

### Permission Not Working?
1. Check `permissions.json` syntax
2. Restart backend server
3. Run validation script: `node scripts/update-permissions.js`
4. Check server logs for permission errors

### Adding New Role?
1. Add role to `permissions.json` roles section
2. Add role to relevant feature permissions
3. Restart server

### Feature Not Found?
1. Add feature to `permissions.json`
2. Define all required permissions (access, create, update, delete)
3. Restart server

---

**🎯 Goal Achieved:** You can now manage who can delete equipment failure reports (and any other feature) by simply editing a JSON file instead of modifying code!
