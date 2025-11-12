import React, { useState, useEffect } from 'react';
import './MedicalRecords.css';
import { visitsAPI, usersAPI } from '../services/api';

const MedicalRecords = ({ user }) => {
  const [visitLogs, setVisitLogs] = useState([]);
  const [medicalRecords, setMedicalRecords] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedVisit, setSelectedVisit] = useState(null);

  // Fetch visit logs and medical records on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const [visitsRes, medicalRes] = await Promise.all([
          visitsAPI.getAll(),
          usersAPI.getMedicalRecords(),
        ]);
        // Backend returns { success: true, data: [...] }
        setVisitLogs(Array.isArray(visitsRes.data?.data) ? visitsRes.data.data : []);
        // Backend returns { success: true, data: medicalRecord }
        setMedicalRecords(medicalRes.data?.data || {});
        setError(null);
      } catch (err) {
        console.error('Failed to fetch medical records:', err);
        setError('Failed to load medical records');
        setVisitLogs([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const viewVisit = (visit) => {
    setSelectedVisit(visit);
  };

  if (isLoading) {
    return <div className="main-content"><div className="page-container"><p>Loading medical records...</p></div></div>;
  }

  return (
    <div className="main-content">
      <div className="page-container">
        {error && (
          <div className="error-alert">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}
        <div className="page-header">
          <div>
            <h1 className="page-title">🏥 Medical Records</h1>
            <p className="page-subtitle">Complete history of your medical visits and consultations</p>
          </div>
        </div>

        {/* Stats */}
        <div className="medical-stats">
          <div className="stat-item">
            <span className="stat-number">{visitLogs.filter(v => v.status === 'completed').length}</span>
            <span className="stat-text">Completed Visits</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{visitLogs.filter(v => v.status === 'scheduled').length}</span>
            <span className="stat-text">Upcoming Visits</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{visitLogs.length}</span>
            <span className="stat-text">Total Records</span>
          </div>
        </div>

        {/* Visit Logs */}
        <div className="visit-logs-container">
          {visitLogs.map((visit) => (
            <div key={visit.id} className={`visit-card ${visit.status}`}>
              <div className="visit-header">
                <div className="visit-date-time">
                  <div className="visit-date">📅 {new Date(visit.date).toLocaleDateString()}</div>
                  <div className="visit-time">🕐 {visit.time}</div>
                </div>
                <span className={`badge badge-${visit.status === 'completed' ? 'success' : 'info'}`}>
                  {visit.status}
                </span>
              </div>
              
              <div className="visit-body">
                <div className="visit-main-info">
                  <h3 className="visit-reason">{visit.reason}</h3>
                  <div className="visit-doctor-info">
                    <div className="visit-detail">
                      <span className="detail-icon">👨‍⚕️</span>
                      <span><strong>{visit.doctor}</strong> - {visit.specialty}</span>
                    </div>
                    <div className="visit-detail">
                      <span className="detail-icon">🏥</span>
                      <span>{visit.hospital}</span>
                    </div>
                  </div>
                </div>

                {visit.status === 'completed' && (
                  <>
                    <div className="visit-diagnosis">
                      <strong>Diagnosis:</strong> {visit.diagnosis}
                    </div>
                    
                    {visit.prescriptions.length > 0 && (
                      <div className="visit-prescriptions">
                        <strong>Prescriptions:</strong>
                        <ul>
                          {visit.prescriptions.map((prescription, index) => (
                            <li key={index}>{prescription}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {visit.followUp && (
                      <div className="visit-followup">
                        <strong>Follow-up:</strong> {new Date(visit.followUp).toLocaleDateString()}
                      </div>
                    )}

                    <div className="visit-notes">
                      <strong>Notes:</strong> {visit.notes}
                    </div>
                  </>
                )}

                {visit.status === 'scheduled' && (
                  <div className="visit-scheduled-info">
                    <p>📋 {visit.notes}</p>
                  </div>
                )}
              </div>

              <div className="visit-footer">
                <button 
                  className="btn btn-outline btn-sm"
                  onClick={() => viewVisit(visit)}
                >
                  View Details →
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Visit Detail Modal */}
        {selectedVisit && (
          <div className="modal-overlay" onClick={() => setSelectedVisit(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2>Visit Details</h2>
                <button className="modal-close" onClick={() => setSelectedVisit(null)}>×</button>
              </div>
              <div className="modal-body">
                <div className="detail-section">
                  <h3>Visit Information</h3>
                  <p><strong>Date:</strong> {new Date(selectedVisit.date).toLocaleDateString()}</p>
                  <p><strong>Time:</strong> {selectedVisit.time}</p>
                  <p><strong>Reason:</strong> {selectedVisit.reason}</p>
                  <p><strong>Status:</strong> <span className={`badge badge-${selectedVisit.status === 'completed' ? 'success' : 'info'}`}>{selectedVisit.status}</span></p>
                </div>

                <div className="detail-section">
                  <h3>Healthcare Provider</h3>
                  <p><strong>Doctor:</strong> {selectedVisit.doctor}</p>
                  <p><strong>Specialty:</strong> {selectedVisit.specialty}</p>
                  <p><strong>Hospital:</strong> {selectedVisit.hospital}</p>
                </div>

                {selectedVisit.status === 'completed' && (
                  <>
                    <div className="detail-section">
                      <h3>Diagnosis</h3>
                      <p>{selectedVisit.diagnosis}</p>
                    </div>

                    {selectedVisit.prescriptions.length > 0 && (
                      <div className="detail-section">
                        <h3>Prescriptions</h3>
                        <ul>
                          {selectedVisit.prescriptions.map((prescription, index) => (
                            <li key={index}>{prescription}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {selectedVisit.followUp && (
                      <div className="detail-section">
                        <h3>Follow-up Appointment</h3>
                        <p>{new Date(selectedVisit.followUp).toLocaleDateString()}</p>
                      </div>
                    )}

                    <div className="detail-section">
                      <h3>Doctor's Notes</h3>
                      <p>{selectedVisit.notes}</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MedicalRecords;