const express = require('express');
const { CosmosClient } = require('@azure/cosmos');
const { requireRole, requireAuth } = require('../roles');

const router = express.Router();
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;
const containerId = 'controlOutages';
const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container(containerId);

// Log endpoint status only in development
if (process.env.NODE_ENV === 'development') {
  console.log('[ControlOutages] Endpoint:', endpoint);
}

// GET all - requires authentication and appropriate role
router.get('/', requireAuth(), requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    console.log('[ControlOutages] GET request received with query:', req.query);
    console.log('[ControlOutages] Database:', databaseId);
    console.log('[ControlOutages] Container:', containerId);
    
    let queryStr = 'SELECT * FROM c';
    const filters = [];
    
    // Apply filters
    for (const key in req.query) {
      if (["sort", "order", "limit", "offset", "countOnly"].includes(key)) continue;
      if (req.query[key] && req.query[key] !== 'all') {
        // Handle date range filtering specially
        if (key === 'startDate') {
          filters.push(`c.occurrenceDate >= "${req.query[key]}"`);
          console.log('[ControlOutages] Added startDate filter:', `c.occurrenceDate >= "${req.query[key]}"`);
        } else if (key === 'endDate') {
          filters.push(`c.occurrenceDate <= "${req.query[key]}"`);
          console.log('[ControlOutages] Added endDate filter:', `c.occurrenceDate <= "${req.query[key]}"`);
        } else {
          // Regular equality filter for other parameters
          filters.push(`c.${key} = "${req.query[key]}"`);
        }
      }
    }
    
    if (filters.length > 0) {
      queryStr += ' WHERE ' + filters.join(' AND ');
      console.log('[ControlOutages] Applied filters:', filters);
    } else {
      console.log('[ControlOutages] No filters applied');
    }
    
    // Add sorting
    if (req.query.sort) {
      queryStr += ` ORDER BY c.${req.query.sort} ${req.query.order === 'desc' ? 'DESC' : 'ASC'}`;
    } else {
      queryStr += ' ORDER BY c.occurrenceDate DESC';
    }
    
    // Extract pagination parameters
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const countOnly = req.query.countOnly === 'true';
    
    // Validate and cap limit to prevent performance issues
    const maxLimit = 1000; // Maximum limit to prevent excessive memory usage
    const finalLimit = Math.min(limit, maxLimit);
    
    // Performance warning for large queries
    if (limit > 500) {
      console.warn('[ControlOutages] Large query requested:', {
        requestedLimit: limit,
        finalLimit,
        warning: 'Large queries may impact performance'
      });
    }
    
    console.log('[ControlOutages] Pagination params:', {
      requestedLimit: limit,
      finalLimit,
      offset,
      countOnly
    });
    
    // Count-only shortcut for better performance
    if (countOnly) {
      const countQuery = queryStr.replace(/SELECT \* FROM c/, 'SELECT VALUE COUNT(1) FROM c');
      const { resources: countResources } = await container.items.query(countQuery).fetchAll();
      const totalCount = countResources[0] ?? 0;
      
      console.log('[ControlOutages] Count query result:', totalCount);
      return res.json({ total: totalCount });
    }
    
    // Add pagination to main query
    queryStr += ` OFFSET ${offset} LIMIT ${finalLimit}`;
    
    // Execute paginated query
    console.log('[ControlOutages] Final query:', queryStr);
    const startTime = Date.now();
    let resources = [];
    let executionTime = 0;
    
    try {
      const result = await container.items.query(queryStr).fetchAll();
      resources = result.resources;
      executionTime = Date.now() - startTime;
      console.log('[ControlOutages] Query executed successfully in', executionTime, 'ms');
    } catch (queryError) {
      console.error('[ControlOutages] Query execution error:', queryError);
      return res.status(500).json({
        error: 'Database query failed',
        details: queryError.message,
        code: queryError.code,
        query: queryStr
      });
    }
    
    // Get total count without pagination for accurate pagination info
    let totalCount = 0;
    try {
      // Build count query with same filters but without pagination
      let countQuery = 'SELECT VALUE COUNT(1) FROM c';
      
      // Add the same filters that were applied to the main query
      if (filters.length > 0) {
        countQuery += ' WHERE ' + filters.join(' AND ');
      }
      
      console.log('[ControlOutages] Count query:', countQuery);
      const { resources: countResources } = await container.items.query(countQuery).fetchAll();
      totalCount = countResources[0] ?? 0;
      console.log('[ControlOutages] Count query result:', totalCount);
    } catch (countError) {
      console.error('[ControlOutages] Count query error:', countError);
      // Don't fail the request, just use the current page count
      totalCount = resources.length;
    }
    
    // Enhanced logging with performance metrics
    console.log('[ControlOutages] Query completed:', {
      totalRecords: totalCount,
      returnedRecords: resources.length,
      executionTime: `${executionTime}ms`,
      pagination: { offset, limit: finalLimit, page: Math.floor(offset / finalLimit) + 1 }
    });
    
    // Return paginated response with metadata
    res.json({
      data: resources,
      total: totalCount,
      page: Math.floor(offset / finalLimit) + 1,
      pageSize: finalLimit,
      totalPages: Math.ceil(totalCount / finalLimit),
      hasNextPage: offset + finalLimit < totalCount,
      hasPreviousPage: offset > 0
    });
    
  } catch (err) {
    console.error('[ControlOutages] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST (create) - requires authentication and appropriate role
router.post('/', requireAuth(), requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    const { resource } = await container.items.create(req.body);
    res.status(201).json(resource);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT (update)
router.put('/:id', requireAuth(), requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    const { id } = req.params;
    console.log('[ControlOutages] PUT request for ID:', id);
    console.log('[ControlOutages] Request body:', JSON.stringify(req.body, null, 2));
    // Ensure the document contains the required id property for Cosmos replace
    const updatedDoc = { ...req.body, id };
    
    const { resource } = await container.item(id, id).replace(updatedDoc);
    console.log('[ControlOutages] Update successful for ID:', id);
    res.json(resource);
  } catch (err) {
    console.error('[ControlOutages] Update error for ID:', req.params.id, err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE
router.delete('/:id', requireAuth(), requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    const { id } = req.params;
    console.log('[ControlOutages] DELETE request for ID:', id);
    await container.item(id, id).delete();
    console.log('[ControlOutages] Delete successful for ID:', id);
    res.status(204).end();
  } catch (err) {
    console.error('[ControlOutages] Delete error for ID:', req.params.id, err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router; 