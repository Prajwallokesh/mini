const pool = require('../config/database');

// Get all family profiles
const getProfiles = async (req, res) => {
  try {
    const userId = req.userId;

    const result = await pool.query(
      'SELECT * FROM profiles WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching profiles:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch profiles',
      error: error.message
    });
  }
};

// Get single profile
const getProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'SELECT * FROM profiles WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch profile',
      error: error.message
    });
  }
};

// Create profile
const createProfile = async (req, res) => {
  try {
    const userId = req.userId;
    const { name, relationship, age, gender, blood_group, allergies, chronic_conditions, emergency_contact } = req.body;

    if (!name || !relationship) {
      return res.status(400).json({
        success: false,
        message: 'Please provide required fields: name, relationship'
      });
    }

    const result = await pool.query(
      `INSERT INTO profiles (user_id, name, relationship, age, gender, blood_group, allergies, chronic_conditions, emergency_contact)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [userId, name, relationship, age, gender, blood_group, allergies, chronic_conditions, emergency_contact]
    );

    res.status(201).json({
      success: true,
      message: 'Profile created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating profile:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create profile',
      error: error.message
    });
  }
};

// Update profile
const updateProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { name, relationship, age, gender, blood_group, allergies, chronic_conditions, emergency_contact } = req.body;

    const result = await pool.query(
      `UPDATE profiles 
       SET name = COALESCE($1, name),
           relationship = COALESCE($2, relationship),
           age = COALESCE($3, age),
           gender = COALESCE($4, gender),
           blood_group = COALESCE($5, blood_group),
           allergies = COALESCE($6, allergies),
           chronic_conditions = COALESCE($7, chronic_conditions),
           emergency_contact = COALESCE($8, emergency_contact),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9 AND user_id = $10
       RETURNING *`,
      [name, relationship, age, gender, blood_group, allergies, chronic_conditions, emergency_contact, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile',
      error: error.message
    });
  }
};

// Delete profile
const deleteProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'DELETE FROM profiles WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting profile:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete profile',
      error: error.message
    });
  }
};

module.exports = {
  getProfiles,
  getProfile,
  createProfile,
  updateProfile,
  deleteProfile
};