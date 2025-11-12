import React, { useState, useEffect } from 'react';
import './Visits.css';
import { visitsAPI } from '../services/api';

const Visits = ({ user }) => {
  const [visits, setVisits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [editingVisit, setEditingVisit] = useState(null);
  const [formData, setFormData] = useState({
    date: '',
    time: '',
    doctor: '',
    specialty: '',
    hospital: '',
    reason: '',
    status: 'scheduled',
    notes: '',
  });

  // Fetch all visits
  useEffect(() => {
    const fetchVisits = async () => {
      try {
        setIsLoading(true);
        const response = await visitsAPI.getAll();
        // Backend returns { success: true, data: [...] }
        setVisits(Array.isArray(response.data?.data) ? response.data.data : []);
        setError(null);
      } catch (err) {
        console.error('Failed to fetch visits:', err);
        setError('Failed to load medical visits');
      } finally {
        setIsLoading(false);
      }
    };

    fetchVisits();
  }, []);

  const handleAddVisit = () => {
    setEditingVisit(null);
    setFormData({
      date: '',
      time: '',
      doctor: '',
      specialty: '',
      hospital: '',
      reason: '',
      status: 'scheduled',
      notes: '',
    });
    setShowVisitModal(true);
  };

  const handleEditVisit = (visit) => {
    setEditingVisit(visit);
    setFormData(visit);
    setShowVisitModal(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingVisit) {
        const response = await visitsAPI.update(editingVisit.id, formData);
        // Backend returns { success: true, data: visit }
        const updatedVisit = response.data?.data || formData;
        setVisits(visits.map(v =>
          v.id === editingVisit.id ? { ...v, ...updatedVisit } : v
        ));
      } else {
        const response = await visitsAPI.create(formData);
        // Backend returns { success: true, data: visit }
        const newVisit = response.data?.data || formData;
        if (newVisit && newVisit.id) {
          setVisits([newVisit, ...visits]);
        }
      }
      setShowVisitModal(false);
      setEditingVisit(null);
      setError(null);
    } catch (err) {
      console.error('Failed to save visit:', err);
      setError('Failed to save medical visit');
    }
  };

  const handleDeleteVisit = async (id) => {
    if (window.confirm('Are you sure you want to delete this visit record?')) {
      try {
        await visitsAPI.delete(id);
        setVisits(visits.filter(v => v.id !== id));
        setError(null);
      } catch (err) {
        console.error('Failed to delete visit:', err);
        setError('Failed to delete medical visit');
      }
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'completed':
        return 'badge-success';
      case 'scheduled':
        return 'badge-primary';
      case 'cancelled':
        return 'badge-danger';
      case 'pending':
        return 'badge-warning';
      default:
        return 'badge-secondary';
    }
  };

  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  if (isLoading) {
    return (
      <div className="main-content">
        <div className="page-container">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
            <div style={{ fontSize: '18px', color: '#666' }}>Loading medical visits...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-content">
      <div className="page-container">
        <div className="visits-header">
          <div>
            <h1 className="page-title">Medical Visits</h1>
            <p className="page-subtitle">View and manage your medical visit records</p>
          </div>
          <button className="btn btn-primary btn-large" onClick={handleAddVisit}>
            <span>➕</span>
            <span>Add Visit</span>
          </button>
        </div>

        {error && (
          <div className="alert alert-danger">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <div className="visits-container">
          {visits.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <h3>No Medical Visits Recorded</h3>
              <p>Start by adding your first medical visit record</p>
              <button className="btn btn-primary" onClick={handleAddVisit}>Add Your First Visit</button>
            </div>
          ) : (
            <div className="visits-grid">
              {visits.map((visit) => (
                <div key={visit.id} className="visit-card">
                  <div className="visit-header">
                    <div className="visit-date-time">
                      <div className="visit-date">📅 {formatDate(visit.date)}</div>
                      <div className="visit-time">🕐 {visit.time}</div>
                    </div>
                    <span className={`badge ${getStatusBadgeClass(visit.status)}`}>
                      {visit.status?.charAt(0).toUpperCase() + visit.status?.slice(1)}
                    </span>
                  </div>

                  <div className="visit-content">
                    <div className="visit-info-row">
                      <span className="info-label">👨‍⚕️ Doctor:</span>
                      <span className="info-value">{visit.doctor}</span>
                    </div>

                    {visit.specialty && (
                      <div className="visit-info-row">
                        <span className="info-label">🏥 Specialty:</span>
                        <span className="info-value">{visit.specialty}</span>
                      </div>
                    )}

                    {visit.hospital && (
                      <div className="visit-info-row">
                        <span className="info-label">🏨 Hospital:</span>
                        <span className="info-value">{visit.hospital}</span>
                      </div>
                    )}

                    {visit.reason && (
                      <div className="visit-info-row">
                        <span className="info-label">❓ Reason:</span>
                        <span className="info-value">{visit.reason}</span>
                      </div>
                    )}

                    {visit.notes && (
                      <div className="visit-notes">
                        <strong>📝 Notes:</strong>
                        <p>{visit.notes}</p>
                      </div>
                    )}
                  </div>

                  <div className="visit-actions">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleEditVisit(visit)}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDeleteVisit(visit.id)}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add/Edit Visit Modal */}
        {showVisitModal && (
          <div className="modal-overlay" onClick={() => setShowVisitModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>{editingVisit ? 'Edit Medical Visit' : 'Add New Medical Visit'}</h2>
                <button
                  className="modal-close"
                  onClick={() => setShowVisitModal(false)}
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="visit-form">
                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="date">Date <span className="required">*</span></label>
                    <input
                      type="date"
                      id="date"
                      name="date"
                      value={formData.date}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="time">Time <span className="required">*</span></label>
                    <input
                      type="time"
                      id="time"
                      name="time"
                      value={formData.time}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="doctor">Doctor Name <span className="required">*</span></label>
                    <input
                      type="text"
                      id="doctor"
                      name="doctor"
                      placeholder="e.g., Dr. John Smith"
                      value={formData.doctor}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="specialty">Medical Specialty</label>
                    <input
                      type="text"
                      id="specialty"
                      name="specialty"
                      placeholder="e.g., Cardiology, Orthopedics"
                      value={formData.specialty}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="hospital">Hospital/Clinic</label>
                    <input
                      type="text"
                      id="hospital"
                      name="hospital"
                      placeholder="e.g., City Medical Center"
                      value={formData.hospital}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="status">Status <span className="required">*</span></label>
                    <select
                      id="status"
                      name="status"
                      value={formData.status}
                      onChange={handleChange}
                      required
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                      <option value="pending">Pending</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="reason">Reason for Visit</label>
                    <input
                      type="text"
                      id="reason"
                      name="reason"
                      placeholder="e.g., Regular checkup, Pain management"
                      value={formData.reason}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="notes">Additional Notes</label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows="4"
                    placeholder="Add any additional information about the visit..."
                    value={formData.notes}
                    onChange={handleChange}
                  ></textarea>
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowVisitModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {editingVisit ? 'Update Visit' : 'Add Visit'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Visits;