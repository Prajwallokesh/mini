const pool = require('../config/database');

// Get all medications for user
const getMedications = async (req, res) => {
  try {
    const userId = req.userId;

    const result = await pool.query(
      `SELECT m.*, 
              json_agg(json_build_object('id', mt.id, 'time', mt.time)) FILTER (WHERE mt.id IS NOT NULL) as times
       FROM medications m
       LEFT JOIN medication_times mt ON m.id = mt.medication_id
       WHERE m.user_id = $1
       GROUP BY m.id
       ORDER BY m.created_at DESC`,
      [userId]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching medications:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch medications',
      error: error.message
    });
  }
};

// Get single medication
const getMedication = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      `SELECT m.*, 
              json_agg(json_build_object('id', mt.id, 'time', mt.time)) FILTER (WHERE mt.id IS NOT NULL) as times
       FROM medications m
       LEFT JOIN medication_times mt ON m.id = mt.medication_id
       WHERE m.id = $1 AND m.user_id = $2
       GROUP BY m.id`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Medication not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching medication:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch medication',
      error: error.message
    });
  }
};

// Create medication
const createMedication = async (req, res) => {
  try {
    const userId = req.userId;
    const { name, dosage, frequency, start_date, end_date, instructions, prescribed_by, times } = req.body;

    if (!name || !dosage || !frequency || !start_date) {
      return res.status(400).json({
        success: false,
        message: 'Please provide required fields: name, dosage, frequency, start_date'
      });
    }

    const medResult = await pool.query(
      `INSERT INTO medications (user_id, name, dosage, frequency, start_date, end_date, instructions, prescribed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [userId, name, dosage, frequency, start_date, end_date, instructions, prescribed_by]
    );

    const medId = medResult.rows[0].id;

    // Add times
    if (times && times.length > 0) {
      for (const time of times) {
        await pool.query(
          'INSERT INTO medication_times (medication_id, time) VALUES ($1, $2)',
          [medId, time]
        );
      }
    }

    // Fetch complete medication
    const completeResult = await pool.query(
      `SELECT m.*, 
              json_agg(json_build_object('id', mt.id, 'time', mt.time)) FILTER (WHERE mt.id IS NOT NULL) as times
       FROM medications m
       LEFT JOIN medication_times mt ON m.id = mt.medication_id
       WHERE m.id = $1
       GROUP BY m.id`,
      [medId]
    );

    res.status(201).json({
      success: true,
      message: 'Medication created successfully',
      data: completeResult.rows[0]
    });
  } catch (error) {
    console.error('Error creating medication:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create medication',
      error: error.message
    });
  }
};

// Update medication
const updateMedication = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { name, dosage, frequency, start_date, end_date, instructions, prescribed_by, times, active } = req.body;

    // Check if medication exists
    const checkResult = await pool.query(
      'SELECT * FROM medications WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Medication not found'
      });
    }

    // Update medication
    const updateResult = await pool.query(
      `UPDATE medications 
       SET name = COALESCE($1, name),
           dosage = COALESCE($2, dosage),
           frequency = COALESCE($3, frequency),
           start_date = COALESCE($4, start_date),
           end_date = COALESCE($5, end_date),
           instructions = COALESCE($6, instructions),
           prescribed_by = COALESCE($7, prescribed_by),
           active = COALESCE($8, active),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9 AND user_id = $10
       RETURNING *`,
      [name, dosage, frequency, start_date, end_date, instructions, prescribed_by, active, id, userId]
    );

    // Update times if provided
    if (times && times.length > 0) {
      await pool.query('DELETE FROM medication_times WHERE medication_id = $1', [id]);
      for (const time of times) {
        await pool.query(
          'INSERT INTO medication_times (medication_id, time) VALUES ($1, $2)',
          [id, time]
        );
      }
    }

    // Fetch complete medication
    const completeResult = await pool.query(
      `SELECT m.*, 
              json_agg(json_build_object('id', mt.id, 'time', mt.time)) FILTER (WHERE mt.id IS NOT NULL) as times
       FROM medications m
       LEFT JOIN medication_times mt ON m.id = mt.medication_id
       WHERE m.id = $1
       GROUP BY m.id`,
      [id]
    );

    res.status(200).json({
      success: true,
      message: 'Medication updated successfully',
      data: completeResult.rows[0]
    });
  } catch (error) {
    console.error('Error updating medication:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update medication',
      error: error.message
    });
  }
};

// Delete medication
const deleteMedication = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'DELETE FROM medications WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Medication not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Medication deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting medication:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete medication',
      error: error.message
    });
  }
};

module.exports = {
  getMedications,
  getMedication,
  createMedication,
  updateMedication,
  deleteMedication
};