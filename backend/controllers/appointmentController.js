const pool = require('../config/database');

// Get all appointments
const getAppointments = async (req, res) => {
  try {
    const userId = req.userId;

    const result = await pool.query(
      `SELECT * FROM appointments 
       WHERE user_id = $1
       ORDER BY date DESC, time DESC`,
      [userId]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching appointments:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch appointments',
      error: error.message
    });
  }
};

// Get upcoming appointments
const getUpcomingAppointments = async (req, res) => {
  try {
    const userId = req.userId;

    const result = await pool.query(
      `SELECT * FROM appointments 
       WHERE user_id = $1 AND date >= CURRENT_DATE
       ORDER BY date ASC, time ASC
       LIMIT 5`,
      [userId]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching upcoming appointments:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch upcoming appointments',
      error: error.message
    });
  }
};

// Get single appointment
const getAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      `SELECT * FROM appointments WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching appointment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch appointment',
      error: error.message
    });
  }
};

// Create appointment
const createAppointment = async (req, res) => {
  try {
    const userId = req.userId;
    const { date, time, doctor, specialty, appointment_type, status } = req.body;

    if (!date || !time || !doctor) {
      return res.status(400).json({
        success: false,
        message: 'Please provide required fields: date, time, doctor'
      });
    }

    const result = await pool.query(
      `INSERT INTO appointments (user_id, date, time, doctor, specialty, appointment_type, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [userId, date, time, doctor, specialty, appointment_type, status || 'scheduled']
    );

    res.status(201).json({
      success: true,
      message: 'Appointment created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating appointment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create appointment',
      error: error.message
    });
  }
};

// Update appointment
const updateAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { date, time, doctor, specialty, appointment_type, status } = req.body;

    const result = await pool.query(
      `UPDATE appointments 
       SET date = COALESCE($1, date),
           time = COALESCE($2, time),
           doctor = COALESCE($3, doctor),
           specialty = COALESCE($4, specialty),
           appointment_type = COALESCE($5, appointment_type),
           status = COALESCE($6, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7 AND user_id = $8
       RETURNING *`,
      [date, time, doctor, specialty, appointment_type, status, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Appointment updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating appointment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update appointment',
      error: error.message
    });
  }
};

// Delete appointment
const deleteAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'DELETE FROM appointments WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Appointment deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting appointment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete appointment',
      error: error.message
    });
  }
};

module.exports = {
  getAppointments,
  getUpcomingAppointments,
  getAppointment,
  createAppointment,
  updateAppointment,
  deleteAppointment
};