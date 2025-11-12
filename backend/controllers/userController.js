const pool = require('../config/database');

const toNullableText = (value) => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return value;
};

const toStoredText = (value) => {
  if (Array.isArray(value)) {
    const cleaned = value
      .map((item) => {
        if (item === undefined || item === null) return null;
        if (typeof item === 'string') {
          const trimmed = item.trim();
          return trimmed.length > 0 ? trimmed : null;
        }
        const converted = String(item);
        return converted.length > 0 ? converted : null;
      })
      .filter((item) => item !== null);
    return cleaned.length > 0 ? cleaned.join(', ') : null;
  }
  return toNullableText(value);
};

// Get current user profile
const getProfile = async (req, res) => {
  try {
    const userId = req.userId;
    
    const result = await pool.query(
      'SELECT id, name, email, phone, emergency_contact, location, bio, date_of_birth, blood_group, gender, allergies, chronic_conditions, profile_picture FROM users WHERE id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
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

// Update user profile
const updateProfile = async (req, res) => {
  try {
    const userId = req.userId;
    const {
      name,
      email,
      phone,
      phone_number,
      phoneNumber,
      date_of_birth,
      dateOfBirth,
      dob,
      blood_group,
      bloodGroup,
      gender,
      allergies,
      allergyList,
      chronic_conditions,
      chronicConditions,
      emergency_contact,
      emergencyContact,
      location,
      address,
      bio,
      about,
      avatar,
      avatarUrl,
      profile_picture,
      profilePicture,
    } = req.body;

    const normalizedName = toNullableText(name);
    const normalizedEmail = toNullableText(email);
    const normalizedPhone = toNullableText(phone || phoneNumber || phone_number);
    const normalizedDob = toNullableText(date_of_birth || dateOfBirth || dob);
    const normalizedBloodGroup = toNullableText(blood_group || bloodGroup);
    const normalizedGender = toNullableText(gender);
    const normalizedAllergies = toStoredText(allergies ?? allergyList);
    const normalizedChronic = toStoredText(chronic_conditions ?? chronicConditions);
    const normalizedEmergency = toNullableText(emergency_contact || emergencyContact);
    const normalizedLocation = toNullableText(location || address);
    const normalizedBio = toNullableText(bio || about);
    const normalizedAvatar = toNullableText(avatar || avatarUrl || profile_picture || profilePicture);

    const result = await pool.query(
      `UPDATE users 
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           phone = COALESCE($3, phone),
           date_of_birth = COALESCE($4, date_of_birth),
           blood_group = COALESCE($5, blood_group),
           gender = COALESCE($6, gender),
           allergies = COALESCE($7, allergies),
           chronic_conditions = COALESCE($8, chronic_conditions),
           emergency_contact = COALESCE($9, emergency_contact),
           location = COALESCE($10, location),
           bio = COALESCE($11, bio),
           profile_picture = COALESCE($12, profile_picture),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $13
       RETURNING id, name, email, phone, emergency_contact, location, bio, date_of_birth, blood_group, gender, allergies, chronic_conditions, profile_picture`,
      [
        normalizedName,
        normalizedEmail,
        normalizedPhone,
        normalizedDob,
        normalizedBloodGroup,
        normalizedGender,
        normalizedAllergies,
        normalizedChronic,
        normalizedEmergency,
        normalizedLocation,
        normalizedBio,
        normalizedAvatar,
        userId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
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

// Get medical records info
const getMedicalRecords = async (req, res) => {
  try {
    const userId = req.userId;

    const result = await pool.query(
      'SELECT * FROM medical_records WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      // Create default record if not exists
      const newRecord = await pool.query(
        'INSERT INTO medical_records (user_id) VALUES ($1) RETURNING *',
        [userId]
      );
      return res.status(200).json({
        success: true,
        data: newRecord.rows[0]
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching medical records:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch medical records',
      error: error.message
    });
  }
};

// Update medical records
const updateMedicalRecords = async (req, res) => {
  try {
    const userId = req.userId;
    const { blood_type, insurance_provider, insurance_policy } = req.body;

    const result = await pool.query(
      `UPDATE medical_records 
       SET blood_type = COALESCE($1, blood_type),
           insurance_provider = COALESCE($2, insurance_provider),
           insurance_policy = COALESCE($3, insurance_policy),
           updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $4
       RETURNING *`,
      [blood_type, insurance_provider, insurance_policy, userId]
    );

    if (result.rows.length === 0) {
      // Create new record
      const newRecord = await pool.query(
        `INSERT INTO medical_records (user_id, blood_type, insurance_provider, insurance_policy) 
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [userId, blood_type, insurance_provider, insurance_policy]
      );
      return res.status(200).json({
        success: true,
        message: 'Medical records created successfully',
        data: newRecord.rows[0]
      });
    }

    res.status(200).json({
      success: true,
      message: 'Medical records updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating medical records:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update medical records',
      error: error.message
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  getMedicalRecords,
  updateMedicalRecords
};