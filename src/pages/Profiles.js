import React, { useCallback, useEffect, useState } from 'react';
import './Profiles.css';
import { usersAPI } from '../services/api';

const emptyFormState = {
  name: '',
  email: '',
  phone: '',
  gender: '',
  dateOfBirth: '',
  location: '',
  bio: '',
  emergencyContact: '',
  avatar: '',
  bloodType: '',
  allergies: '',
  chronicConditions: '',
  medications: '',
};

const coalesce = (...values) => {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }
  return '';
};

const normalizeProfileData = (rawProfile = {}, fallbackProfile = {}) => {
  const base = { ...fallbackProfile, ...rawProfile };
  const normalized = { ...base };

  normalized.name = coalesce(rawProfile?.name, fallbackProfile?.name, base?.name);
  normalized.email = coalesce(rawProfile?.email, fallbackProfile?.email, base?.email);

  const phoneValue = coalesce(
    rawProfile?.phone,
    rawProfile?.phoneNumber,
    rawProfile?.phone_number,
    fallbackProfile?.phone,
    fallbackProfile?.phoneNumber,
    fallbackProfile?.phone_number,
    base?.phone,
    base?.phoneNumber,
    base?.phone_number,
  );
  const phoneNumberValue = coalesce(
    rawProfile?.phoneNumber,
    rawProfile?.phone_number,
    rawProfile?.phone,
    fallbackProfile?.phoneNumber,
    fallbackProfile?.phone_number,
    fallbackProfile?.phone,
    base?.phoneNumber,
    base?.phone_number,
    base?.phone,
  );
  normalized.phone = phoneValue || phoneNumberValue;
  normalized.phoneNumber = phoneNumberValue || phoneValue;
  normalized.phone_number = normalized.phoneNumber;

  normalized.gender = coalesce(rawProfile?.gender, fallbackProfile?.gender, base?.gender);

  const dobValue = coalesce(
    rawProfile?.dateOfBirth,
    rawProfile?.date_of_birth,
    rawProfile?.dob,
    fallbackProfile?.dateOfBirth,
    fallbackProfile?.date_of_birth,
    fallbackProfile?.dob,
    base?.dateOfBirth,
    base?.date_of_birth,
    base?.dob,
  );
  normalized.dateOfBirth = dobValue;
  normalized.date_of_birth = dobValue;
  normalized.dob = dobValue;

  normalized.location = coalesce(rawProfile?.location, rawProfile?.address, fallbackProfile?.location, fallbackProfile?.address, base?.location, base?.address);
  normalized.bio = coalesce(rawProfile?.bio, rawProfile?.about, fallbackProfile?.bio, fallbackProfile?.about, base?.bio);

  const emergencyValue = coalesce(
    rawProfile?.emergencyContact,
    rawProfile?.emergency_contact,
    fallbackProfile?.emergencyContact,
    fallbackProfile?.emergency_contact,
    base?.emergencyContact,
    base?.emergency_contact,
  );
  normalized.emergencyContact = emergencyValue;
  normalized.emergency_contact = emergencyValue;

  const avatarValue = coalesce(
    rawProfile?.avatar,
    rawProfile?.avatarUrl,
    rawProfile?.profilePicture,
    rawProfile?.profile_picture,
    fallbackProfile?.avatar,
    fallbackProfile?.avatarUrl,
    fallbackProfile?.profilePicture,
    fallbackProfile?.profile_picture,
    base?.avatar,
    base?.avatarUrl,
    base?.profilePicture,
    base?.profile_picture,
  );
  normalized.avatar = avatarValue;
  normalized.avatarUrl = avatarValue;
  normalized.profilePicture = avatarValue;
  normalized.profile_picture = avatarValue;
  normalized.profilePic = avatarValue;

  return normalized;
};

const formatDateToISO = (value) => {
  if (!value) return '';
  const instance = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(instance.getTime())) return '';
  const year = instance.getFullYear();
  const month = String(instance.getMonth() + 1).padStart(2, '0');
  const day = String(instance.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDisplayDate = (value) => {
  if (!value) return 'Not set';
  const instance = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(instance.getTime())) return 'Not set';
  return instance.toLocaleDateString();
};

const splitInputList = (value) => {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
};

const toNullableString = (value) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const broadcastProfileUpdate = (data) => {
  if (!data || typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('currentUserUpdated', { detail: data }));
  } catch (eventError) {
    console.warn('Failed to dispatch profile update:', eventError);
  }
};

const normalizeMedicalData = (rawMedical = {}, fallbackMedical = {}) => {
  const source = rawMedical && typeof rawMedical === 'object' ? rawMedical : {};
  const fallback = fallbackMedical && typeof fallbackMedical === 'object' ? fallbackMedical : {};
  const base = { ...fallback, ...source };
  const normalized = { ...base };

  const bloodValue = coalesce(
    rawMedical?.bloodType,
    rawMedical?.blood_type,
    rawMedical?.blood_group,
    fallbackMedical?.bloodType,
    fallbackMedical?.blood_type,
    fallbackMedical?.blood_group,
    base?.bloodType,
    base?.blood_type,
    base?.blood_group,
  );
  normalized.bloodType = bloodValue;
  normalized.blood_type = bloodValue;
  normalized.blood_group = bloodValue;

  const allergiesArray = Array.isArray(base.allergies)
    ? base.allergies
    : splitInputList(base.allergies || base.allergyList || base.allergies_text);
  normalized.allergies = allergiesArray;

  const chronicArray = Array.isArray(base.chronicConditions)
    ? base.chronicConditions
    : splitInputList(base.chronicConditions || base.chronic_conditions);
  normalized.chronicConditions = chronicArray;
  normalized.chronic_conditions = chronicArray;

  const medicationsArray = Array.isArray(base.currentMedications)
    ? base.currentMedications
    : splitInputList(base.currentMedications || base.medicationList || base.medications_text);
  normalized.currentMedications = medicationsArray;
  normalized.medicationList = medicationsArray;
  normalized.medications_text = medicationsArray;

  const insuranceProviderValue = coalesce(
    rawMedical?.insuranceProvider,
    rawMedical?.insurance_provider,
    fallbackMedical?.insuranceProvider,
    fallbackMedical?.insurance_provider,
    base?.insuranceProvider,
    base?.insurance_provider,
  );
  normalized.insuranceProvider = insuranceProviderValue;
  normalized.insurance_provider = insuranceProviderValue;

  const insurancePolicyValue = coalesce(
    rawMedical?.insurancePolicy,
    rawMedical?.insurance_policy,
    fallbackMedical?.insurancePolicy,
    fallbackMedical?.insurance_policy,
    base?.insurancePolicy,
    base?.insurance_policy,
  );
  normalized.insurancePolicy = insurancePolicyValue;
  normalized.insurance_policy = insurancePolicyValue;

  return normalized;
};

const buildFormState = (profile, medical) => {
  const normalizedProfile = normalizeProfileData(profile);
  const normalizedMedical = normalizeMedicalData(medical);
  const profileAllergies = Array.isArray(normalizedProfile.allergies)
    ? normalizedProfile.allergies.join(', ')
    : normalizedProfile.allergies || '';
  const profileChronic = Array.isArray(normalizedProfile.chronicConditions)
    ? normalizedProfile.chronicConditions.join(', ')
    : coalesce(normalizedProfile.chronicConditions, normalizedProfile.chronic_conditions, '');
  const profileMedications = Array.isArray(normalizedProfile.medications)
    ? normalizedProfile.medications.join(', ')
    : normalizedProfile.medications || '';
  const allergiesValue = normalizedMedical.allergies.length > 0
    ? normalizedMedical.allergies.join(', ')
    : profileAllergies;
  const chronicValue = normalizedMedical.chronicConditions.length > 0
    ? normalizedMedical.chronicConditions.join(', ')
    : profileChronic;
  const medicationsValue = normalizedMedical.currentMedications.length > 0
    ? normalizedMedical.currentMedications.join(', ')
    : profileMedications;
  const bloodTypeValue = coalesce(
    normalizedMedical.bloodType,
    normalizedProfile.bloodType,
    normalizedProfile.blood_group,
    '',
  );

  return {
    name: normalizedProfile.name || '',
    email: normalizedProfile.email || '',
    phone: normalizedProfile.phone || '',
    gender: normalizedProfile.gender || '',
    dateOfBirth: formatDateToISO(normalizedProfile.dateOfBirth),
    location: normalizedProfile.location || '',
    bio: normalizedProfile.bio || '',
    emergencyContact: normalizedProfile.emergencyContact || '',
    avatar: normalizedProfile.avatar || '',
    bloodType: bloodTypeValue,
    allergies: allergiesValue || '',
    chronicConditions: chronicValue || '',
    medications: medicationsValue || '',
  };
};

const Profiles = ({ user }) => {
  const initialProfile = normalizeProfileData(user || {});
  const [profile, setProfile] = useState(initialProfile);
  const [medicalInfo, setMedicalInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({ ...emptyFormState });
  const [imagePreview, setImagePreview] = useState('');

  const fetchProfile = useCallback(
    async (showSpinner = true) => {
      try {
        if (showSpinner) {
          setIsLoading(true);
        }
        const [profileRes, medicalRes] = await Promise.all([
          usersAPI.getCurrentProfile(),
          usersAPI.getMedicalRecords(),
        ]);
        const profileData = profileRes.data?.data || profileRes.data?.profile || profileRes.data || {};
        const medicalData = medicalRes.data?.data || medicalRes.data?.records || medicalRes.data || {};
        const normalizedProfile = normalizeProfileData(profileData, user || {});
        const normalizedMedical = medicalData && typeof medicalData === 'object' ? normalizeMedicalData(medicalData) : null;
        setProfile(normalizedProfile);
        try {
          localStorage.setItem('currentUser', JSON.stringify(normalizedProfile));
        } catch (storageError) {
          console.warn('Failed to persist profile locally:', storageError);
        }
        setMedicalInfo(normalizedMedical);
        setError(null);
      } catch (err) {
        console.error('Failed to load profile:', err);
        let fallbackProfile = null;
        try {
          const stored = localStorage.getItem('currentUser');
          if (stored) {
            fallbackProfile = normalizeProfileData(JSON.parse(stored), user || {});
          }
        } catch (storageError) {
          console.warn('Failed to read cached profile:', storageError);
        }
        if (!fallbackProfile && user) {
          fallbackProfile = normalizeProfileData(user);
        }
        if (fallbackProfile) {
          setProfile(fallbackProfile);
          setError(null);
        } else {
          setError('Failed to load profile');
          setProfile((prev) => (prev && Object.keys(prev).length > 0 ? prev : normalizeProfileData({})));
        }
      } finally {
        if (showSpinner) {
          setIsLoading(false);
        }
      }
    },
    [user],
  );

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const openEditModal = () => {
    const nextForm = buildFormState(profile, medicalInfo);
    setFormData(nextForm);
    setImagePreview(nextForm.avatar);
    setShowEditModal(true);
  };

  const closeEditModal = () => {
    setShowEditModal(false);
    setFormData({ ...emptyFormState });
    setImagePreview('');
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setImagePreview(result);
      setFormData((prev) => ({ ...prev, avatar: result }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setError(null);
      const allergiesList = splitInputList(formData.allergies);
      const chronicList = splitInputList(formData.chronicConditions);
      const medicationsList = splitInputList(formData.medications);

      const profilePayload = {
        name: toNullableString(formData.name),
        email: toNullableString(formData.email),
        phone: toNullableString(formData.phone),
        gender: toNullableString(formData.gender),
        date_of_birth: formData.dateOfBirth || null,
        blood_group: toNullableString(formData.bloodType),
        allergies: allergiesList.length > 0 ? allergiesList.join(', ') : null,
        chronic_conditions: chronicList.length > 0 ? chronicList.join(', ') : null,
        location: toNullableString(formData.location),
        bio: toNullableString(formData.bio),
        emergency_contact: toNullableString(formData.emergencyContact),
        avatar: toNullableString(formData.avatar),
      };
      const medicalPayload = {
        blood_type: toNullableString(formData.bloodType),
      };
      const updatedProfileRes = await usersAPI.updateProfile(profilePayload);
      const updatedMedicalRes = await usersAPI.updateMedicalRecords(medicalPayload);
      const updatedProfileData = updatedProfileRes.data?.data || updatedProfileRes.data?.profile || profilePayload;
      const updatedMedicalData = updatedMedicalRes.data?.data || updatedMedicalRes.data?.records || medicalPayload;

      const mergedProfile = normalizeProfileData({ ...profile, ...updatedProfileData, ...profilePayload }, profile);
      setProfile(mergedProfile);
      try {
        localStorage.setItem('currentUser', JSON.stringify(mergedProfile));
      } catch (storageError) {
        console.warn('Failed to persist profile locally:', storageError);
      }
      broadcastProfileUpdate(mergedProfile);

      const mergedMedicalRaw = {
        ...(medicalInfo || {}),
        ...(updatedMedicalData || {}),
        ...medicalPayload,
        allergies: allergiesList,
        chronicConditions: chronicList,
        chronic_conditions: chronicList,
        currentMedications: medicationsList,
      };
      const mergedMedical = normalizeMedicalData(mergedMedicalRaw, medicalInfo || {});
      setMedicalInfo(mergedMedical);

      try {
        await fetchProfile(false);
      } catch (refreshError) {
        console.warn('Profile refresh skipped:', refreshError);
      }

      closeEditModal();
    } catch (err) {
      console.error('Failed to update profile:', err);
      setError('Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="main-content">
        <div className="page-container">
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  const dobValue = coalesce(profile?.dateOfBirth, profile?.date_of_birth, profile?.dob);
  const phoneValue = coalesce(profile?.phone, profile?.phoneNumber, profile?.phone_number);
  const emergencyValue = coalesce(profile?.emergencyContact, profile?.emergency_contact);
  const locationValue = coalesce(profile?.location, profile?.address);
  const avatarSource = coalesce(profile?.avatar, profile?.avatarUrl, profile?.profilePicture, imagePreview);

  const allergiesList = Array.isArray(medicalInfo?.allergies) && medicalInfo.allergies.length > 0
    ? medicalInfo.allergies
    : Array.isArray(medicalInfo?.allergyList) && medicalInfo.allergyList.length > 0
    ? medicalInfo.allergyList
    : splitInputList(profile?.allergies);
  const chronicList = Array.isArray(medicalInfo?.chronicConditions) && medicalInfo.chronicConditions.length > 0
    ? medicalInfo.chronicConditions
    : Array.isArray(medicalInfo?.chronic_conditions) && medicalInfo.chronic_conditions.length > 0
    ? medicalInfo.chronic_conditions
    : splitInputList(profile?.chronicConditions || profile?.chronic_conditions);
  const medicationList = Array.isArray(medicalInfo?.currentMedications) && medicalInfo.currentMedications.length > 0
    ? medicalInfo.currentMedications
    : Array.isArray(medicalInfo?.medicationList) && medicalInfo.medicationList.length > 0
    ? medicalInfo.medicationList
    : splitInputList(profile?.medications);

  return (
    <div className="main-content">
      <div className="page-container profile-page">
        {error && (
          <div className="error-alert">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        <div className="profile-hero-card">
          <div className="profile-hero-header">
            <div className="profile-avatar-frame">
              {avatarSource ? (
                <img src={avatarSource} alt={profile?.name || 'Profile'} />
              ) : (
                <div className="profile-avatar-initial">
                  {(profile?.name || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <button className="btn btn-primary btn-sm" onClick={openEditModal}>
                <span>✏️</span>
                <span>Edit Profile</span>
              </button>
            </div>
            <div className="profile-hero-details">
              <h1 className="profile-hero-name">{profile?.name || 'Unnamed User'}</h1>
              <p className="profile-hero-email">{profile?.email || 'Email not provided'}</p>
              {profile?.bio && <p className="profile-hero-bio">{profile.bio}</p>}
              <div className="profile-hero-tags">
                {coalesce(medicalInfo?.bloodType, medicalInfo?.blood_group) ? (
                  <span className="tag">Blood Type: {coalesce(medicalInfo?.bloodType, medicalInfo?.blood_group)}</span>
                ) : (
                  <span className="tag muted">Blood Type not set</span>
                )}
                {profile?.gender ? (
                  <span className="tag">{profile.gender}</span>
                ) : (
                  <span className="tag muted">Gender not set</span>
                )}
                {locationValue ? (
                  <span className="tag">{locationValue}</span>
                ) : (
                  <span className="tag muted">Location not set</span>
                )}
              </div>
            </div>
          </div>

          <div className="profile-metadata-grid">
            <div className="profile-metadata-item">
              <div className="metadata-label">Phone</div>
              <div className="metadata-value">{phoneValue || 'Not set'}</div>
            </div>
            <div className="profile-metadata-item">
              <div className="metadata-label">Emergency Contact</div>
              <div className="metadata-value">{emergencyValue || 'Not set'}</div>
            </div>
            <div className="profile-metadata-item">
              <div className="metadata-label">Date of Birth</div>
              <div className="metadata-value">{formatDisplayDate(dobValue)}</div>
            </div>
          </div>
        </div>

        <div className="profile-sections">
          <section className="profile-section">
            <h2 className="profile-section-title">Personal Information</h2>
            <div className="info-grid">
              <div className="info-item">
                <div className="info-label">Full Name</div>
                <div className="info-value">{profile?.name || 'Not set'}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Email</div>
                <div className="info-value">{profile?.email || 'Not set'}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Gender</div>
                <div className="info-value">{profile?.gender || 'Not set'}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Date of Birth</div>
                <div className="info-value">{formatDisplayDate(dobValue)}</div>
              </div>
            </div>
          </section>

          <section className="profile-section">
            <h2 className="profile-section-title">Contact Details</h2>
            <div className="info-grid">
              <div className="info-item">
                <div className="info-label">Phone</div>
                <div className="info-value">{phoneValue || 'Not set'}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Location</div>
                <div className="info-value">{locationValue || 'Not set'}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Emergency Contact</div>
                <div className="info-value">{emergencyValue || 'Not set'}</div>
              </div>
            </div>
          </section>

          <section className="profile-section">
            <h2 className="profile-section-title">Medical Information</h2>
            <div className="info-grid">
              <div className="info-item">
                <div className="info-label">Blood Type</div>
                <div className="info-value">{coalesce(medicalInfo?.bloodType, medicalInfo?.blood_group, 'Not set')}</div>
              </div>
              <div className="info-item">
                <div className="info-label">Allergies</div>
                <div className="info-value">
                  {allergiesList.length > 0 ? (
                    <div className="tag-list">
                      {allergiesList.map((item, index) => (
                        <span key={`${item}-${index}`} className="tag emphasize">
                          {item}
                        </span>
                      ))}
                    </div>
                  ) : (
                    'None reported'
                  )}
                </div>
              </div>
              <div className="info-item">
                <div className="info-label">Chronic Conditions</div>
                <div className="info-value">
                  {chronicList.length > 0 ? (
                    <div className="tag-list">
                      {chronicList.map((item, index) => (
                        <span key={`${item}-${index}`} className="tag emphasize">
                          {item}
                        </span>
                      ))}
                    </div>
                  ) : (
                    'None reported'
                  )}
                </div>
              </div>
              <div className="info-item">
                <div className="info-label">Current Medications</div>
                <div className="info-value">
                  {medicationList.length > 0 ? (
                    <div className="tag-list">
                      {medicationList.map((item, index) => (
                        <span key={`${item}-${index}`} className="tag emphasize">
                          {item}
                        </span>
                      ))}
                    </div>
                  ) : (
                    'None reported'
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {showEditModal && (
        <div className="modal-overlay" onClick={closeEditModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Edit Profile</h2>
              <button className="modal-close" onClick={closeEditModal}>
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="avatar-edit-block">
                  <div className="avatar-preview">
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" />
                    ) : avatarSource ? (
                      <img src={avatarSource} alt="Preview" />
                    ) : (
                      <div className="avatar-placeholder">
                        {(profile?.name || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <label className="file-input">
                    <input type="file" accept="image/*" onChange={handleImageUpload} />
                    <span>Upload new photo</span>
                  </label>
                  <input
                    type="text"
                    name="avatar"
                    value={formData.avatar}
                    onChange={handleInputChange}
                    className="input-field"
                    placeholder="Or paste image URL"
                  />
                </div>

                <div className="form-row">
                  <div className="input-group">
                    <label className="input-label">Full Name</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="input-field"
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Email</label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="input-field"
                      required
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="input-group">
                    <label className="input-label">Phone</label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="input-field"
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Location</label>
                    <input
                      type="text"
                      name="location"
                      value={formData.location}
                      onChange={handleInputChange}
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="input-group">
                    <label className="input-label">Gender</label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleInputChange}
                      className="input-field"
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Date of Birth</label>
                    <input
                      type="date"
                      name="dateOfBirth"
                      value={formData.dateOfBirth}
                      onChange={handleInputChange}
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Emergency Contact</label>
                  <input
                    type="text"
                    name="emergencyContact"
                    value={formData.emergencyContact}
                    onChange={handleInputChange}
                    className="input-field"
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Bio</label>
                  <textarea
                    name="bio"
                    value={formData.bio}
                    onChange={handleInputChange}
                    className="input-field"
                    rows="3"
                  />
                </div>

                <div className="divider" />

                <div className="form-row">
                  <div className="input-group">
                    <label className="input-label">Blood Type</label>
                    <input
                      type="text"
                      name="bloodType"
                      value={formData.bloodType}
                      onChange={handleInputChange}
                      className="input-field"
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Allergies</label>
                    <input
                      type="text"
                      name="allergies"
                      value={formData.allergies}
                      onChange={handleInputChange}
                      className="input-field"
                      placeholder="Comma separated"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="input-group">
                    <label className="input-label">Chronic Conditions</label>
                    <input
                      type="text"
                      name="chronicConditions"
                      value={formData.chronicConditions}
                      onChange={handleInputChange}
                      className="input-field"
                      placeholder="Comma separated"
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Current Medications</label>
                    <input
                      type="text"
                      name="medications"
                      value={formData.medications}
                      onChange={handleInputChange}
                      className="input-field"
                      placeholder="Comma separated"
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeEditModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSaving}>
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profiles;
