const pool = require('../config/database');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-\s_]/g, '');
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

// Helper to map database row to API format
const mapReportRow = (row) => {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    category: row.category,
    type: row.type,
    doctor: row.doctor,
    hospital: row.hospital,
    date: row.date,
    description: row.description,
    filePath: row.file_path,
    fileSize: row.file_size,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    downloadUrl: row.file_content ? `/api/reports/${row.id}/download` : null,
  };
};

// Get all reports
const getReports = async (req, res) => {
  try {
    const userId = req.userId;
    const { category } = req.query;

    let query = 'SELECT * FROM reports WHERE user_id = $1';
    const params = [userId];

    if (category && category !== 'all') {
      query += ' AND category = $2';
      params.push(category);
    }

    query += ' ORDER BY date DESC';

    const result = await pool.query(query, params);
    const normalized = result.rows.map(mapReportRow);

    res.status(200).json({
      success: true,
      data: normalized
    });
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch reports',
      error: error.message
    });
  }
};

// Get recent reports
const getRecentReports = async (req, res) => {
  try {
    const userId = req.userId;
    const limit = req.query.limit || 4;

    const result = await pool.query(
      `SELECT * FROM reports 
       WHERE user_id = $1
       ORDER BY date DESC
       LIMIT $2`,
      [userId, limit]
    );

    res.status(200).json({
      success: true,
      data: result.rows.map(mapReportRow)
    });
  } catch (error) {
    console.error('Error fetching recent reports:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch recent reports',
      error: error.message
    });
  }
};

// Get single report
const getReport = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'SELECT * FROM reports WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    res.status(200).json({
      success: true,
      data: mapReportRow(result.rows[0])
    });
  } catch (error) {
    console.error('Error fetching report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch report',
      error: error.message
    });
  }
};

// Create report
const createReport = async (req, res) => {
  let fileContent = null;

  try {
    const userId = req.userId;
    const { name, category, doctor, hospital, date, description } = req.body;
    const file = req.file;

    if (!name || !category || !date) {
      if (file?.path) {
        fs.unlink(file.path, () => {});
      }
      return res.status(400).json({
        success: false,
        message: 'Please provide required fields: name, category, date'
      });
    }

    const filePath = file?.path || null;
    const fileType = file?.mimetype || req.body.type || 'application/octet-stream';
    const fileSize = file?.size ? `${(file.size / 1024).toFixed(2)} KB` : req.body.file_size || null;

    // Read file content if file exists
    if (file?.path) {
      fileContent = fs.readFileSync(file.path);
      // Clean up the temporary file
      fs.unlink(file.path, () => {});
    }

    const result = await pool.query(
      `INSERT INTO reports (user_id, name, category, type, file_path, file_content, file_size, doctor, hospital, date, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [userId, name, category, fileType, filePath, fileContent, fileSize, doctor, hospital, date, description]
    );

    res.status(201).json({
      success: true,
      message: 'Report created successfully',
      data: mapReportRow(result.rows[0])
    });
  } catch (error) {
    console.error('Error creating report:', error);
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }
    res.status(500).json({
      success: false,
      message: 'Failed to create report',
      error: error.message
    });
  }
};

// Update report
const updateReport = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { name, category, doctor, hospital, date, description, type } = req.body;

    const result = await pool.query(
      `UPDATE reports 
       SET name = COALESCE($1, name),
           category = COALESCE($2, category),
           type = COALESCE($3, type),
           doctor = COALESCE($4, doctor),
           hospital = COALESCE($5, hospital),
           date = COALESCE($6, date),
           description = COALESCE($7, description),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 AND user_id = $9
       RETURNING *`,
      [name, category, type, doctor, hospital, date, description, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Report updated successfully',
      data: mapReportRow(result.rows[0])
    });
  } catch (error) {
    console.error('Error updating report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update report',
      error: error.message
    });
  }
};

// Delete report
const deleteReport = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const existing = await pool.query(
      'SELECT id FROM reports WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    await pool.query('DELETE FROM reports WHERE id = $1 AND user_id = $2', [id, userId]);

    res.status(200).json({
      success: true,
      message: 'Report deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete report',
      error: error.message
    });
  }
};

// Download report file
const downloadReport = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'SELECT name, file_content, type FROM reports WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    const report = result.rows[0];
    if (!report.file_content) {
      return res.status(400).json({
        success: false,
        message: 'Report has no file attached'
      });
    }

    // Set appropriate headers for file download
    res.setHeader('Content-Type', report.type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${report.name}"`);

    // Send the file content from database
    res.send(report.file_content);
  } catch (error) {
    console.error('Error downloading report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to download report',
      error: error.message
    });
  }
};

module.exports = {
  upload,
  getReports,
  getRecentReports,
  getReport,
  createReport,
  updateReport,
  deleteReport,
  downloadReport,
};