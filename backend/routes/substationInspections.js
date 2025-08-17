const express = require('express');
const { CosmosClient } = require('@azure/cosmos');
const { requireRole } = require('../roles');

const router = express.Router();
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;
const containerId = 'substationInspections';
const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container(containerId);

// Log endpoint status only in development
if (process.env.NODE_ENV === 'development') {
  console.log('[SubstationInspections] Endpoint:', endpoint);
}

// GET all with filtering, sorting, pagination, and count
router.get('/', requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    console.log('[SubstationInspections] GET request received with query:', req.query);
    console.log('[SubstationInspections] Database:', databaseId);
    console.log('[SubstationInspections] Container:', containerId);
    
    let queryStr = 'SELECT * FROM c';
    const filters = [];
    
    // Apply role-based filtering
    if (req.userRole && req.userRole !== "system_admin" && req.userRole !== "global_engineer") {
      if (req.userRole === "district_engineer" || req.userRole === "technician" || req.userRole === "district_manager") {
        if (req.user && req.user.district) {
          filters.push(`c.district = "${req.user.district}"`);
          console.log('[SubstationInspections] Added district filter:', req.user.district);
        }
      } else if (req.userRole === "regional_engineer" || req.userRole === "regional_general_manager" || req.userRole === "project_engineer") {
        if (req.user && req.user.region) {
          filters.push(`c.region = "${req.user.region}"`);
          console.log('[SubstationInspections] Added region filter:', req.user.region);
        }
      }
    }
    
    // Add additional filters from query parameters
    for (const key in req.query) {
      if (["sort", "order", "limit", "offset", "countOnly"].includes(key)) continue;
      
      if (key === 'date') {
        // Handle date filtering
        filters.push(`c.date = "${req.query[key]}"`);
      } else if (key === 'month') {
        // Handle month filtering
        filters.push(`c.date LIKE "${req.query[key]}%"`);
      } else if (key === 'search') {
        // Handle search filtering across multiple fields
        filters.push(`(c.substationNo LIKE "%${req.query[key]}%" OR c.region LIKE "%${req.query[key]}%" OR c.district LIKE "%${req.query[key]}%")`);
      } else {
        // Handle other filters
        filters.push(`c.${key} = "${req.query[key]}"`);
      }
    }
    
    if (filters.length) {
      queryStr += ' WHERE ' + filters.join(' AND ');
      console.log('[SubstationInspections] Applied filters:', filters);
    }
    
    // Add sorting
    if (req.query.sort) {
      queryStr += ` ORDER BY c.${req.query.sort} ${req.query.order === 'desc' ? 'DESC' : 'ASC'}`;
    } else {
      queryStr += ' ORDER BY c.createdAt DESC';
    }
    
    // Extract pagination parameters
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const countOnly = req.query.countOnly === 'true';
    
    // Count-only shortcut for better performance
    if (countOnly) {
      const countQuery = queryStr.replace(/SELECT \* FROM c/, 'SELECT VALUE COUNT(1) FROM c');
      console.log('[SubstationInspections] Count query:', countQuery);
      const { resources: countResources } = await container.items.query(countQuery).fetchAll();
      const totalCount = countResources[0] ?? 0;
      
      console.log('[SubstationInspections] Count query result:', totalCount);
      return res.json({ total: totalCount });
    }
    
    // Add pagination to main query
    queryStr += ` OFFSET ${offset} LIMIT ${limit}`;
    
    // Execute paginated query
    console.log('[SubstationInspections] Final query:', queryStr);
    const startTime = Date.now();
    let resources = [];
    let executionTime = 0;
    
    try {
      const result = await container.items.query(queryStr).fetchAll();
      resources = result.resources;
      executionTime = Date.now() - startTime;
      console.log('[SubstationInspections] Query executed successfully in', executionTime, 'ms');
    } catch (queryError) {
      console.error('[SubstationInspections] Query execution error:', queryError);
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
      
      console.log('[SubstationInspections] Count query:', countQuery);
      const { resources: countResources } = await container.items.query(countQuery).fetchAll();
      totalCount = countResources[0] ?? 0;
      console.log('[SubstationInspections] Count query result:', totalCount);
    } catch (countError) {
      console.error('[SubstationInspections] Count query error:', countError);
      // Don't fail the request, just use the current page count
      totalCount = resources.length;
    }
    
    // Enhanced logging with performance metrics
    console.log('[SubstationInspections] Query result:', {
      count: resources.length,
      total: totalCount,
      executionTime: `${executionTime}ms`,
      pagination: {
        page: Math.floor(offset / limit) + 1,
        pageSize: limit,
        totalPages: Math.ceil(totalCount / limit),
        offset,
        limit
      },
      sample: resources.slice(0, 2).map(item => ({
        id: item.id,
        region: item.region,
        district: item.district,
        substationNo: item.substationNo,
        status: item.status
      }))
    });
    
    // Structured response with pagination metadata
    res.json({
      data: resources,
      total: totalCount,
      page: Math.floor(offset / limit) + 1,
      pageSize: limit,
      totalPages: Math.ceil(totalCount / limit),
      hasNextPage: (Math.floor(offset / limit) + 1) < Math.ceil(totalCount / limit),
      hasPreviousPage: offset > 0
    });
    
  } catch (err) {
    console.error('Error in substation inspections route:', err);
    console.error('Error details:', {
      message: err.message,
      stack: err.stack,
      code: err.code,
      statusCode: err.statusCode
    });
    res.status(500).json({
      error: err.message,
      details: err.stack,
      code: err.code
    });
  }
});

// GET by ID
router.get('/:id', requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    const { id } = req.params;
    const { resource } = await container.item(id, id).read();
    if (!resource) {
      return res.status(404).json({ error: 'Inspection not found' });
    }
    res.json(resource);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST (create)
router.post('/', requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    const { resource } = await container.items.create(req.body);
    res.status(201).json(resource);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT (update)
router.put('/:id', requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    const { id } = req.params;
    const { resource } = await container.item(id, id).replace(req.body);
    res.json(resource);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE
router.delete('/:id', requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    const { id } = req.params;
    await container.item(id, id).delete();
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router; 