import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import './Dashboard.css';
import {
  medicationsAPI,
  calendarAPI,
  reportsAPI,
  visitsAPI,
} from '../services/api';

const Dashboard = ({ user }) => {
  const [stats, setStats] = useState({
    totalDocuments: 0,
    totalVisits: 0,
    medications: 0,
    upcomingAppointments: 0,
  });

  const [recentDocuments, setRecentDocuments] = useState([]);
  const [medications, setMedications] = useState([]);
  const [calendarAppointments, setCalendarAppointments] = useState([]);
  const [recentVisits, setRecentVisits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch all dashboard data
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        
        // Fetch all data in parallel
        const [medsRes, calendarRes, reportsRes, visitsRes] = await Promise.all([
          medicationsAPI.getAll(),
          calendarAPI.getAll(),
          reportsAPI.getAll(),
          visitsAPI.getAll(),
        ]);

        // Set medications (active only) - backend returns { success: true, data: [...] }
        const allMeds = Array.isArray(medsRes.data?.data) ? medsRes.data.data : [];
        const activeMeds = allMeds.filter(m => m.active) || [];
        setMedications(activeMeds);

        // Set calendar events and derive appointments
        const calendarEvents = Array.isArray(calendarRes.data?.data) ? calendarRes.data.data : [];
        const appointmentEvents = calendarEvents
          .filter(event => event?.type === 'appointment')
          .map(event => ({
            id: event.id,
            title: event.title || 'Appointment',
            location: event.location || '',
            date: event.date,
            time: event.time,
            type: event.type,
          }))
          .sort((a, b) => new Date(a.date) - new Date(b.date));
        setCalendarAppointments(appointmentEvents);

        // Set recent documents - backend returns { success: true, data: [...] }
        const allReports = Array.isArray(reportsRes.data?.data) ? reportsRes.data.data : [];
        const recent = allReports.slice(0, 5); // Get last 5
        setRecentDocuments(recent);

        // Set recent visits - backend returns { success: true, data: [...] }
        const allVisits = Array.isArray(visitsRes.data?.data) ? visitsRes.data.data : [];
        const recentV = allVisits.slice(0, 3); // Get last 3
        setRecentVisits(recentV);

        // Update stats
        setStats({
          totalDocuments: allReports.length,
          totalVisits: allVisits.length,
          medications: activeMeds.length,
          upcomingAppointments: appointmentEvents.length,
        });

        setError(null);
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err);
        setError('Failed to load dashboard data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const formatAppointmentTime = (timeValue) => {
    if (!timeValue) {
      return 'Time not set';
    }

    if (typeof timeValue === 'string' && timeValue.includes('T')) {
      const parsedDate = new Date(timeValue);
      if (!Number.isNaN(parsedDate.getTime())) {
        return parsedDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      }
    }

    if (typeof timeValue === 'string') {
      const parts = timeValue.split(':');
      if (parts.length >= 2) {
        const date = new Date();
        date.setHours(Number(parts[0]), Number(parts[1]), Number(parts[2] || 0), 0);
        if (!Number.isNaN(date.getTime())) {
          return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        }
      }
    }

    return typeof timeValue === 'string' ? timeValue : 'Time not set';
  };

  const [healthTips] = useState([
    {
      id: 1,
      icon: '💧',
      title: 'Stay Hydrated',
      description: 'Drink at least 8 glasses of water daily',
    },
    {
      id: 2,
      icon: '🏃',
      title: 'Exercise Regularly',
      description: '30 minutes of physical activity daily',
    },
    {
      id: 3,
      icon: '😴',
      title: 'Get Enough Sleep',
      description: '7-9 hours of quality sleep each night',
    },
  ]);

  if (isLoading) {
    return (
      <div className="main-content">
        <div className="page-container">
          <div style={{ textAlign: 'center', padding: '40px 20px' }}>
            <div style={{ fontSize: '24px' }}>Loading dashboard...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-content">
      <div className="page-container">
        {error && (
          <div style={{
            backgroundColor: '#fee2e2',
            color: '#991b1b',
            padding: '12px 16px',
            borderRadius: '8px',
            marginBottom: '20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>⚠️ {error}</span>
            <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px' }}>✕</button>
          </div>
        )}

        <div className="dashboard-header">
          <div>
            <h1 className="page-title">Welcome back, {user?.name}! 👋</h1>
            <p className="page-subtitle">Here's your health overview for today</p>
          </div>
          <div className="dashboard-actions">
            <Link to="/health-ai" className="btn btn-primary">
              <span>🤖</span>
              <span>Health AI</span>
            </Link>
          </div>
        </div>

        <div className="dashboard-layout">
          <div className="dashboard-main">
            {/* Stats Overview */}
            <div className="stats-grid">
              <div className="stat-card stat-primary">
                <div className="stat-icon">📑</div>
                <div className="stat-content">
                  <div className="stat-value">{stats.totalDocuments}</div>
                  <div className="stat-label">Total Documents</div>
                </div>
               
              </div>
              <div className="stat-card stat-warning">
                <div className="stat-icon">🏥</div>
                <div className="stat-content">
                  <div className="stat-value">{stats.totalVisits}</div>
                  <div className="stat-label">Total Hospital Visits</div>
                </div>
                
              </div>
              <div className="stat-card stat-success">
                <div className="stat-icon">💊</div>
                <div className="stat-content">
                  <div className="stat-value">{stats.medications}</div>
                  <div className="stat-label">Active Medications</div>
                </div>
                
              </div>
              <div className="stat-card stat-info">
                <div className="stat-icon">📅</div>
                <div className="stat-content">
                  <div className="stat-value">{stats.upcomingAppointments}</div>
                  <div className="stat-label">Upcoming Visits</div>
                </div>
                
              </div>
            </div>

            {/* Recent Medical Visits */}
            <div className="dashboard-section">
              <div className="section-header">
                <h2 className="section-title">
                  <span>🏥</span>
                  <span>Recent Medical Visits</span>
                </h2>
                <Link to="/visits" className="section-link">View History →</Link>
              </div>
              <div className="appointments-list">
                {recentVisits.map((visit) => (
                  <div key={visit.id} className="appointment-item visit-item">
                    <div className="appointment-date">
                      <div className="date-day">{new Date(visit.date).getDate()}</div>
                      <div className="date-month">
                        {new Date(visit.date).toLocaleDateString('en-US', { month: 'short' })}
                      </div>
                    </div>
                    <div className="appointment-details">
                      <div className="appointment-doctor">{visit.doctor}</div>
                      <div className="appointment-specialty">{visit.specialty}</div>
                      <div className="appointment-time">
                        <span>🏥</span>
                        <span>{visit.hospital}</span>
                        <span>•</span>
                        <span>🕑 {visit.time}</span>
                        <span className="badge badge-info">{visit.reason}</span>
                      </div>
                    </div>
                    <div className="appointment-actions">
                      <span className={`badge badge-${visit.status === 'completed' ? 'success' : 'warning'}`}>
                        {visit.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Upcoming Appointments and Medications */}
        <div className="dashboard-grid">
          {/* Upcoming Appointments */}
          <div className="dashboard-section">
            <div className="section-header">
              <h2 className="section-title">
                <span>📅</span>
                <span>Upcoming Appointments</span>
              </h2>
              <Link to="/calendar" className="section-link">View Calendar →</Link>
            </div>
            <div className="appointments-list">
              {calendarAppointments.map((appointment) => (
                <div key={appointment.id} className="appointment-item">
                  <div className="appointment-date">
                    <div className="date-day">{new Date(appointment.date).getDate()}</div>
                    <div className="date-month">
                      {new Date(appointment.date).toLocaleDateString('en-US', { month: 'short' })}
                    </div>
                  </div>
                  <div className="appointment-details">
                    <div className="appointment-doctor">{appointment.title}</div>
                    <div className="appointment-specialty">{appointment.location || appointment.type}</div>
                    <div className="appointment-time">
                      <span>🕐</span>
                      <span>{formatAppointmentTime(appointment.time)}</span>
                      <span className="badge badge-info">{appointment.type}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Medications */}
          <div className="dashboard-section">
            <div className="section-header">
              <h2 className="section-title">
                <span>💊</span>
                <span>Today's Medications</span>
              </h2>
              <Link to="/medications" className="section-link">Manage →</Link>
            </div>
            <div className="medications-list">
              {medications.map((med) => (
                <div key={med.id} className="medication-item">
                  <div className="medication-icon">💊</div>
                  <div className="medication-details">
                    <div className="medication-name">{med.name}</div>
                    <div className="medication-dosage">{med.dosage} • {med.frequency}</div>
                    <div className="medication-time">⏰ {med.time}</div>
                  </div>
                  <button className="btn-icon btn-success">
                    <span>✓</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Health Tips and Recent Documents */}
        <div className="dashboard-grid">
          {/* Health Tips */}
          <div className="dashboard-section">
            <div className="section-header">
              <h2 className="section-title">
                <span>💡</span>
                <span>Health Tips</span>
              </h2>
            </div>
            <div className="health-tips-list">
              {healthTips.map((tip) => (
                <div key={tip.id} className="health-tip-item">
                  <div className="tip-icon">{tip.icon}</div>
                  <div className="tip-content">
                    <div className="tip-title">{tip.title}</div>
                    <div className="tip-description">{tip.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Documents */}
          <div className="dashboard-section">
            <div className="section-header">
              <h2 className="section-title">
                <span>📄</span>
                <span>Recent Documents</span>
              </h2>
              <Link to="/reports" className="section-link">View All →</Link>
            </div>
            <div className="reports-list">
              {recentDocuments.map((doc) => (
                <div key={doc.id} className="report-item">
                  <div className="report-icon">
                    {doc.type === 'Lab Report' && '🧪'}
                    {doc.type === 'Imaging' && '🔬'}
                    {doc.type === 'Diagnostic' && '📋'}
                    {doc.type === 'Prescription' && '💊'}
                    {doc.type === 'Insurance' && '🛡️'}
                  </div>
                  <div className="report-details">
                    <div className="report-name">{doc.name}</div>
                    <div className="report-meta">
                      <span>{doc.type}</span>
                      <span>•</span>
                      <span>{new Date(doc.date).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="dashboard-section full-width">
          <div className="section-header">
            <h2 className="section-title">
              <span>⚡</span>
              <span>Quick Actions</span>
            </h2>
          </div>
          <div className="quick-actions-grid">
            <Link to="/health-ai" className="quick-action-btn">
              <span>📤</span>
              <span>Upload Report</span>
            </Link>
            <Link to="/medications" className="quick-action-btn">
              <span>💊</span>
              <span>Add Medicine</span>
            </Link>
            <Link to="/calendar" className="quick-action-btn">
              <span>📅</span>
              <span>Schedule</span>
            </Link>
            <Link to="/emergency" className="quick-action-btn">
              <span>🚨</span>
              <span>Emergency</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;