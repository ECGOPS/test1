const express = require('express');
const { CosmosClient } = require('@azure/cosmos');
const { requireRole } = require('../roles');

const router = express.Router();
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE;
const containerId = 'loadMonitoring';
const client = new CosmosClient({ endpoint, key });
const database = client.database(databaseId);
const container = database.container(containerId);

// Log endpoint status only in development
if (process.env.NODE_ENV === 'development') {
  console.log('[LoadMonitoring] Endpoint:', endpoint);
}

// GET all with filtering, sorting, pagination, and count
router.get('/', requireRole(['system_admin', 'global_engineer', 'regional_engineer', 'project_engineer', 'district_engineer', 'regional_general_manager', 'district_manager', 'ict', 'technician']), async (req, res) => {
  try {
    console.log('[LoadMonitoring] Request received:', {
      method: req.method,
      url: req.url,
      query: req.query,
      user: req.user
    });

    // Check if container exists
    try {
      await container.read();
      console.log('[LoadMonitoring] Container exists and is accessible');
    } catch (containerError) {
      console.error('[LoadMonitoring] Container error:', containerError);
      return res.status(500).json({
        error: 'Database container not accessible',
        details: containerError.message,
        code: containerError.code
      });
    }

    // Use optimized query for better performance - include all fields needed by frontend
    let queryStr = 'SELECT c.id, c.region, c.district, c.regionId, c.districtId, c.feederName, c.voltageLevel, c.date, c.time, c.substationName, c.substationNumber, c.location, c.rating, c.peakLoadStatus, c.percentageLoad, c.ratedLoad, c.redPhaseBulkLoad, c.yellowPhaseBulkLoad, c.bluePhaseBulkLoad, c.averageCurrent, c.tenPercentFullLoadNeutral, c.calculatedNeutral, c.feederLegs, c.status, c.notes, c.createdAt, c.updatedAt, c.createdBy, c.updatedBy FROM c';

    // Apply role-based filtering with enhanced logging
    const filters = [];
    console.log('[LoadMonitoring] User info:', {
      role: req.user?.role,
      district: req.user?.district,
      region: req.user?.region,
      userId: req.user?.id
    });

    if (req.user && req.user.role !== "system_admin" && req.user.role !== "global_engineer") {
      if (req.user.role === "district_engineer" || req.user.role === "technician" || req.user.role === "district_manager") {
        if (req.user.district) {
          filters.push(`c.district = "${req.user.district}"`);
          console.log('[LoadMonitoring] Added district filter:', req.user.district);
        } else {
          console.log('[LoadMonitoring] No district found for user:', req.user.role);
        }
      } else if (req.user.role === "regional_engineer" || req.user.role === "regional_general_manager" || req.user.role === "project_engineer") {
        if (req.user.region) {
          filters.push(`c.region = "${req.user.region}"`);
          console.log('[LoadMonitoring] Added region filter:', req.user.region);
        } else {
          console.log('[LoadMonitoring] No region found for user:', req.user.role);
        }
      } else {
        console.log('[LoadMonitoring] User role not handled for filtering:', req.user.role);
      }
    } else {
      console.log('[LoadMonitoring] Admin/Global engineer - no filtering applied');
    }

    // Add additional filters from query parameters
    if (req.query.region && req.query.region !== 'all') {
      filters.push(`c.region = "${req.query.region}"`);
      console.log('[LoadMonitoring] Added region filter from query:', req.query.region);
    }
    
    if (req.query.district && req.query.district !== 'all') {
      filters.push(`c.district = "${req.query.district}"`);
      console.log('[LoadMonitoring] Added district filter from query:', req.query.district);
    }
    
    if (req.query.feederName && req.query.feederName !== 'all') {
      filters.push(`c.feederName = "${req.query.feederName}"`);
      console.log('[LoadMonitoring] Added feeder filter from query:', req.query.feederName);
    }
    
    if (req.query.date) {
      // Handle both date field and createdAt timestamp
      const dateObj = new Date(req.query.date);
      const timestamp = Math.floor(dateObj.getTime() / 1000);
      const nextDayTimestamp = timestamp + 86400; // Add 24 hours
      
      filters.push(`(c.date = "${req.query.date}" OR (c.createdAt._seconds >= ${timestamp} AND c.createdAt._seconds < ${nextDayTimestamp}))`);
      console.log('[LoadMonitoring] Added date filter from query:', req.query.date, 'timestamp range:', timestamp, 'to', nextDayTimestamp);
    }
    
    if (req.query.month) {
      filters.push(`c.date LIKE "${req.query.month}%"`);
      console.log('[LoadMonitoring] Added month filter from query:', req.query.month);
    }

    if (req.query.status && req.query.status !== 'all') {
      filters.push(`c.status = "${req.query.status}"`);
      console.log('[LoadMonitoring] Added status filter from query:', req.query.status);
    }

    // Handle loadStatus parameter (for percentage load filtering)
    if (req.query.loadStatus && req.query.loadStatus !== 'all') {
      if (req.query.loadStatus === 'OVERLOAD') {
        filters.push('c.percentageLoad >= 100');
      } else if (req.query.loadStatus === 'Action Required') {
        filters.push('c.percentageLoad >= 70 AND c.percentageLoad < 100');
      } else if (req.query.loadStatus === 'OKAY') {
        filters.push('c.percentageLoad < 70');
      }
      console.log('[LoadMonitoring] Added loadStatus filter from query:', req.query.loadStatus);
    }

    // Handle search parameter (search across multiple fields)
    if (req.query.search && req.query.search.trim() !== '') {
      const searchTerm = req.query.search.trim().toLowerCase();
      filters.push(`(
        CONTAINS(LOWER(c.substationName), "${searchTerm}") OR 
        CONTAINS(LOWER(c.substationNumber), "${searchTerm}") OR 
        CONTAINS(LOWER(c.region), "${searchTerm}") OR 
        CONTAINS(LOWER(c.district), "${searchTerm}") OR 
        CONTAINS(LOWER(c.location), "${searchTerm}")
      )`);
      console.log('[LoadMonitoring] Added search filter from query:', searchTerm);
    }

    // Add filters to query
    if (filters.length > 0) {
      queryStr += ' WHERE ' + filters.join(' AND ');
      console.log('[LoadMonitoring] Applied filters:', filters);
    } else {
      console.log('[LoadMonitoring] No filters applied');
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
      const countQuery = queryStr.replace(/SELECT c\.id, c\.region, c\.district, c\.regionId, c\.districtId, c\.feederName, c\.voltageLevel, c\.date, c\.time, c\.substationName, c\.substationNumber, c\.location, c\.rating, c\.peakLoadStatus, c\.percentageLoad, c\.ratedLoad, c\.redPhaseBulkLoad, c\.yellowPhaseBulkLoad, c\.bluePhaseBulkLoad, c\.averageCurrent, c\.tenPercentFullLoadNeutral, c\.calculatedNeutral, c\.feederLegs, c\.status, c\.notes, c\.createdAt, c\.updatedAt, c\.createdBy, c\.updatedBy FROM c/, 'SELECT VALUE COUNT(1) FROM c');
      const { resources: countResources } = await container.items.query(countQuery).fetchAll();
      const totalCount = countResources[0] ?? 0;

      console.log('[LoadMonitoring] Count query result:', totalCount);
      return res.json({ total: totalCount });
    }

    // Add pagination to main query
    queryStr += ` OFFSET ${offset} LIMIT ${limit}`;

    // Execute paginated query
    console.log('[LoadMonitoring] Final query:', queryStr);
    const startTime = Date.now();
    let resources = [];
    let executionTime = 0;
    
    try {
      const result = await container.items.query(queryStr).fetchAll();
      resources = result.resources;
      executionTime = Date.now() - startTime;
      console.log('[LoadMonitoring] Query executed successfully in', executionTime, 'ms');
    } catch (queryError) {
      console.error('[LoadMonitoring] Query execution error:', queryError);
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
      
      console.log('[LoadMonitoring] Count query:', countQuery);
      const { resources: countResources } = await container.items.query(countQuery).fetchAll();
      totalCount = countResources[0] ?? 0;
      console.log('[LoadMonitoring] Count query result:', totalCount);
    } catch (countError) {
      console.error('[LoadMonitoring] Count query error:', countError);
      // Don't fail the request, just use the current page count
      totalCount = resources.length;
    }

    // Enhanced logging with performance metrics
    console.log('[LoadMonitoring] Query result:', {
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
        feederName: item.feederName,
        status: item.status,
        percentageLoad: item.percentageLoad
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
    console.error('Error in load monitoring route:', err);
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
    console.log('[LoadMonitoring] GET by ID request for:', id);

    const { resource } = await container.item(id, id).read();
    if (!resource) {
      return res.status(404).json({ error: 'Load monitoring record not found' });
    }
    res.json(resource);
  } catch (err) {
    console.error('Error getting load monitoring record:', err);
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