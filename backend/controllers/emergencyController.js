const pool = require('../config/database');

// Get all emergency contacts
const getEmergencyContacts = async (req, res) => {
  try {
    const userId = req.userId;

    const result = await pool.query(
      'SELECT * FROM emergency_contacts WHERE user_id = $1 ORDER BY is_primary DESC, created_at DESC',
      [userId]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching emergency contacts:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch emergency contacts',
      error: error.message
    });
  }
};

// Get single emergency contact
const getEmergencyContact = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'SELECT * FROM emergency_contacts WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Emergency contact not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching emergency contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch emergency contact',
      error: error.message
    });
  }
};

// Create emergency contact
const createEmergencyContact = async (req, res) => {
  try {
    const userId = req.userId;
    const { name, relationship, phone, email, is_primary } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Please provide required fields: name, phone'
      });
    }

    // If this is primary, unset other primary contacts
    if (is_primary) {
      await pool.query(
        'UPDATE emergency_contacts SET is_primary = false WHERE user_id = $1',
        [userId]
      );
    }

    const result = await pool.query(
      `INSERT INTO emergency_contacts (user_id, name, relationship, phone, email, is_primary)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, name, relationship, phone, email, is_primary || false]
    );

    res.status(201).json({
      success: true,
      message: 'Emergency contact created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating emergency contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create emergency contact',
      error: error.message
    });
  }
};

// Update emergency contact
const updateEmergencyContact = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { name, relationship, phone, email, is_primary } = req.body;

    // If this is primary, unset other primary contacts
    if (is_primary) {
      await pool.query(
        'UPDATE emergency_contacts SET is_primary = false WHERE user_id = $1 AND id != $2',
        [userId, id]
      );
    }

    const result = await pool.query(
      `UPDATE emergency_contacts 
       SET name = COALESCE($1, name),
           relationship = COALESCE($2, relationship),
           phone = COALESCE($3, phone),
           email = COALESCE($4, email),
           is_primary = COALESCE($5, is_primary),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [name, relationship, phone, email, is_primary, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Emergency contact not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Emergency contact updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating emergency contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update emergency contact',
      error: error.message
    });
  }
};

// Delete emergency contact
const deleteEmergencyContact = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'DELETE FROM emergency_contacts WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Emergency contact not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Emergency contact deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting emergency contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete emergency contact',
      error: error.message
    });
  }
};

// Set primary contact
const setPrimaryContact = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    // Unset all other primary contacts
    await pool.query(
      'UPDATE emergency_contacts SET is_primary = false WHERE user_id = $1 AND id != $2',
      [userId, id]
    );

    // Set this as primary
    const result = await pool.query(
      'UPDATE emergency_contacts SET is_primary = true, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Emergency contact not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Primary contact set successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error setting primary contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to set primary contact',
      error: error.message
    });
  }
};

// Trigger SOS emergency alert
const triggerSOS = async (req, res) => {
  try {
    const userId = req.userId;
    const { message, location } = req.body;

    // Get user info
    const userResult = await pool.query(
      'SELECT id, name, email FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = userResult.rows[0];

    // Get primary emergency contact
    const contactResult = await pool.query(
      'SELECT * FROM emergency_contacts WHERE user_id = $1 AND is_primary = true LIMIT 1',
      [userId]
    );

    // In a real app, you would send SMS/email/push notification here
    console.log(`SOS ALERT: ${user.name} (${user.email}) - Message: ${message}, Location: ${location}`);

    // Log SOS event (optional)
    const sosLog = await pool.query(
      `INSERT INTO sos_alerts (user_id, message, location, created_at) 
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP) 
       RETURNING *`,
      [userId, message || 'SOS Emergency Alert', location || 'Unknown']
    ).catch(err => console.log('SOS log table might not exist:', err));

    res.status(200).json({
      success: true,
      message: 'SOS alert sent successfully',
      data: {
        user: user.name,
        primaryContact: contactResult.rows[0] || null,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('Error triggering SOS:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to trigger SOS alert',
      error: error.message
    });
  }
};

module.exports = {
  getEmergencyContacts,
  getEmergencyContact,
  createEmergencyContact,
  updateEmergencyContact,
  deleteEmergencyContact,
  setPrimaryContact,
  triggerSOS
};