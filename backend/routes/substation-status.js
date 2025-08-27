const express = require('express');
const router = express.Router();
const { requireRole } = require('../roles');
const dynamicPermissions = require('../middleware/dynamicPermissions');
const { CosmosClient } = require('@azure/cosmos');

// Initialize Cosmos DB client like equipmentFailureReports.js
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;
const containerId = 'substationStatus';
const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container(containerId);

// GET /api/substation-status - Get all substation statuses
router.get('/', async (req, res) => {
  try {
    const { resources } = await container.items.readAll().fetchAll();
    
    // Apply role-based filtering if user is not admin
    let filteredResources = resources;
    if (req.user?.role !== 'system_admin' && req.user?.role !== 'admin') {
      if (req.user?.role === 'regional_engineer' || req.user?.role === 'regional_general_manager') {
        // Regional users can see their region
        filteredResources = resources.filter(item => item.region === req.user.region);
      } else if (req.user?.role === 'district_engineer' || req.user?.role === 'district_manager' || req.user?.role === 'technician') {
        // District users can see their district
        filteredResources = resources.filter(item => item.district === req.user.district);
      }
    }
    
    // Apply additional filters from query parameters
    if (req.query.filterRegion && req.query.filterRegion !== 'all') {
      filteredResources = filteredResources.filter(item => item.region === req.query.filterRegion);
    }
    
    if (req.query.filterDistrict && req.query.filterDistrict !== 'all') {
      filteredResources = filteredResources.filter(item => item.district === req.query.filterDistrict);
    }
    
    if (req.query.filterStatus && req.query.filterStatus !== 'all') {
      filteredResources = filteredResources.filter(item => item.status === req.query.filterStatus);
    }
    
    // Get total count before pagination
    const totalRecords = filteredResources.length;
    
    // Apply pagination
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    
    // Slice the data for current page
    const paginatedData = filteredResources.slice(startIndex, endIndex);
    
    res.json({
      success: true,
      data: paginatedData,
      totalRecords: totalRecords,
      currentPage: page,
      pageSize: pageSize,
      totalPages: Math.ceil(totalRecords / pageSize)
    });
  } catch (error) {
    console.error('Error fetching substation statuses:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch substation statuses'
    });
  }
});

// GET /api/substation-status/:id - Get specific substation status
router.get('/:id', dynamicPermissions.requireAccess('substation_status'), async (req, res) => {
  try {
    const { resource } = await container.item(req.params.id, req.params.id).read();
    
    if (!resource) {
      return res.status(404).json({
        success: false,
        error: 'Substation status not found'
      });
    }
    
    // Check if user has access to this specific item
    if (req.user?.role !== 'system_admin' && req.user?.role !== 'admin') {
      if (req.user?.role === 'regional_engineer' || req.user?.role === 'regional_general_manager') {
        if (resource.region !== req.user.region) {
          return res.status(403).json({
            success: false,
            error: 'Access denied'
          });
        }
      } else if (req.user?.role === 'district_engineer' || req.user?.role === 'district_manager' || req.user?.role === 'technician') {
        if (resource.district !== req.user.district) {
          return res.status(403).json({
            success: false,
            error: 'Access denied'
          });
        }
      }
    }
    
    res.json({
      success: true,
      data: resource
    });
  } catch (error) {
    console.error('Error fetching substation status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch substation status'
    });
  }
});

// POST /api/substation-status - Create new substation status
router.post('/', dynamicPermissions.requireCreate('substation_status'), async (req, res) => {
  try {
    // Log the request body and user object for debugging
    console.log('[SubstationStatus] Creating new status:', {
      body: req.body,
      user: req.user,
      userId: req.user?.id || req.user?.oid || 'unknown'
    });

    // Validate required fields
    if (!req.body.region || !req.body.district || !req.body.substationNumber || !req.body.substationName) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: region, district, substationNumber, substationName'
      });
    }

    // Check for duplicate submission if submissionId is provided
    if (req.body.submissionId) {
      try {
        console.log('[SubstationStatus] Checking for duplicate submissionId:', req.body.submissionId);
        
        const existingSubmission = await container.items
          .query({
            query: 'SELECT * FROM c WHERE c.submissionId = @submissionId',
            parameters: [{ name: '@submissionId', value: req.body.submissionId }]
          })
          .fetchAll();
        
        if (existingSubmission.resources.length > 0) {
          console.log('[SubstationStatus] Duplicate submission detected:', req.body.submissionId);
          return res.status(409).json({
            success: false,
            error: 'Duplicate submission detected',
            details: 'This form has already been submitted'
          });
        } else {
          console.log('[SubstationStatus] No duplicate found, proceeding with submission');
        }
      } catch (duplicateCheckError) {
        console.warn('[SubstationStatus] Could not check for duplicates:', duplicateCheckError.message);
        // Continue with submission even if duplicate check fails
      }
    } else {
      console.log('[SubstationStatus] No submissionId provided, skipping duplicate check');
    }

    // Check if container is accessible
    try {
      await container.read();
      console.log('[SubstationStatus] Container is accessible');
    } catch (containerError) {
      console.error('[SubstationStatus] Container access error:', containerError);
      return res.status(500).json({
        success: false,
        error: 'Database container not accessible',
        details: containerError.message
      });
    }

    const newStatus = {
      id: `substation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...req.body,
      submissionId: req.body.submissionId || `submission_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      createdBy: req.user?.id || req.user?.oid || 'unknown',
      updatedAt: new Date().toISOString(),
      updatedBy: req.user?.id || req.user?.oid || 'unknown'
    };
    
    console.log('[SubstationStatus] Attempting to create:', newStatus);
    
    const { resource } = await container.items.create(newStatus);
    
    console.log('[SubstationStatus] Created successfully:', resource);
    
    res.status(201).json({
      success: true,
      data: resource,
      message: 'Substation status created successfully'
    });
  } catch (error) {
    console.error('[SubstationStatus] Error creating substation status:', error);
    console.error('[SubstationStatus] Error details:', {
      message: error.message,
      code: error.code,
      stack: error.stack
    });
    res.status(500).json({
      success: false,
      error: 'Failed to create substation status',
      details: error.message
    });
  }
});

// PUT /api/substation-status/:id - Update substation status
router.put('/:id', dynamicPermissions.requireUpdate('substation_status'), async (req, res) => {
  try {
    const { resource: existingItem } = await container.item(req.params.id, req.params.id).read();
    
    if (!existingItem) {
      return res.status(404).json({
        success: false,
        error: 'Substation status not found'
      });
    }
    
    // Check if user has access to this specific item
    if (req.user?.role !== 'system_admin' && req.user?.role !== 'admin') {
      if (req.user?.role === 'regional_engineer' || req.user?.role === 'regional_general_manager') {
        if (existingItem.region !== req.user.region) {
          return res.status(403).json({
            success: false,
            error: 'Access denied'
          });
        }
      } else if (req.user?.role === 'district_engineer' || req.user?.role === 'district_manager' || req.user?.role === 'technician') {
        if (existingItem.district !== req.user.district) {
          return res.status(403).json({
            success: false,
            error: 'Access denied'
          });
        }
      }
    }
    
    const updatedStatus = {
      ...existingItem,
      ...req.body,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.id
    };
    
    const { resource } = await container.item(req.params.id, req.params.id).replace(updatedStatus);
    
    res.json({
      success: true,
      data: resource,
      message: 'Substation status updated successfully'
    });
  } catch (error) {
    console.error('Error updating substation status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update substation status'
    });
  }
});

// DELETE /api/substation-status/:id - Delete substation status
router.delete('/:id', dynamicPermissions.requireDelete('substation_status'), async (req, res) => {
  try {
    // First check if the item exists and user has access
    const { resource: existingItem } = await container.item(req.params.id, req.params.id).read();
    
    if (!existingItem) {
      return res.status(404).json({
        success: false,
        error: 'Substation status not found'
      });
    }
    
    // Check if user has access to this specific item
    if (req.user?.role !== 'system_admin' && req.user?.role !== 'admin') {
      if (req.user?.role === 'regional_engineer' || req.user?.role === 'regional_general_manager') {
        if (existingItem.region !== req.user.region) {
          return res.status(403).json({
            success: false,
            error: 'Access denied'
          });
        }
      } else if (req.user?.role === 'district_engineer' || req.user?.role === 'district_manager' || req.user?.role === 'technician') {
        if (existingItem.district !== req.user.district) {
          return res.status(403).json({
            success: false,
            error: 'Access denied'
          });
        }
      }
    }
    
    await container.item(req.params.id, req.params.id).delete();
    
    res.json({
      success: true,
      message: 'Substation status deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting substation status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete substation status'
    });
  }
});

module.exports = router;
