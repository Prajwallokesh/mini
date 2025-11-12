const pool = require('../config/database');

// Get all medical visits
const getVisits = async (req, res) => {
  try {
    const userId = req.userId;

    const result = await pool.query(
      `SELECT * FROM medical_visits 
       WHERE user_id = $1
       ORDER BY date DESC, time DESC`,
      [userId]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching visits:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch visits',
      error: error.message
    });
  }
};

// Get recent visits
const getRecentVisits = async (req, res) => {
  try {
    const userId = req.userId;
    const limit = req.query.limit || 5;

    const result = await pool.query(
      `SELECT * FROM medical_visits 
       WHERE user_id = $1
       ORDER BY date DESC, time DESC
       LIMIT $2`,
      [userId, limit]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching recent visits:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch recent visits',
      error: error.message
    });
  }
};

// Get single visit
const getVisit = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'SELECT * FROM medical_visits WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching visit:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch visit',
      error: error.message
    });
  }
};

// Create visit
const createVisit = async (req, res) => {
  try {
    const userId = req.userId;
    const { date, time, doctor, specialty, hospital, reason, status, notes } = req.body;

    if (!date || !time || !doctor) {
      return res.status(400).json({
        success: false,
        message: 'Please provide required fields: date, time, doctor'
      });
    }

    const result = await pool.query(
      `INSERT INTO medical_visits (user_id, date, time, doctor, specialty, hospital, reason, status, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [userId, date, time, doctor, specialty, hospital, reason, status || 'scheduled', notes]
    );

    res.status(201).json({
      success: true,
      message: 'Visit created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating visit:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create visit',
      error: error.message
    });
  }
};

// Update visit
const updateVisit = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { date, time, doctor, specialty, hospital, reason, status, notes } = req.body;

    const result = await pool.query(
      `UPDATE medical_visits 
       SET date = COALESCE($1, date),
           time = COALESCE($2, time),
           doctor = COALESCE($3, doctor),
           specialty = COALESCE($4, specialty),
           hospital = COALESCE($5, hospital),
           reason = COALESCE($6, reason),
           status = COALESCE($7, status),
           notes = COALESCE($8, notes),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9 AND user_id = $10
       RETURNING *`,
      [date, time, doctor, specialty, hospital, reason, status, notes, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Visit updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating visit:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update visit',
      error: error.message
    });
  }
};

// Delete visit
const deleteVisit = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'DELETE FROM medical_visits WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Visit deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting visit:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete visit',
      error: error.message
    });
  }
};

module.exports = {
  getVisits,
  getRecentVisits,
  getVisit,
  createVisit,
  updateVisit,
  deleteVisit
};