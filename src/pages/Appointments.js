import React, { useState, useEffect, useRef, useCallback } from 'react';
import './Calendar.css'; // Reusing calendar CSS
import { appointmentsAPI, notificationsAPI } from '../services/api';

const Appointments = ({ user }) => {
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingApt, setEditingApt] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    date: '',
    time: '',
    doctor: '',
    specialty: '',
    hospital: '',
    appointmentType: '',
    notes: '',
  });
  const [reminderMessages, setReminderMessages] = useState([]);
  const reminderTimersRef = useRef([]);
  const appointmentsRef = useRef([]);
  const audioContextRef = useRef(null);

  const notifyAppointment = useCallback(async (payload) => {
    try {
      await notificationsAPI.create({
        type: 'appointments',
        priority: 'medium',
        ...payload,
      });
    } catch (notifyError) {
      console.warn('Failed to create appointment notification:', notifyError);
    }
  }, []);

  const dismissReminder = useCallback((id) => {
    setReminderMessages((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addReminderMessage = useCallback((title, description) => {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title,
      description,
    };
    setReminderMessages((prev) => [...prev, entry]);
  }, []);

  const playAlarm = useCallback(() => {
    try {
      if (typeof window === 'undefined') {
        return;
      }
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) {
        return;
      }
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtor();
      }
      const ctx = audioContextRef.current;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(660, ctx.currentTime);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1);
      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 1.05);
    } catch (error) {
      console.warn('Appointment alarm playback failed:', error);
    }
  }, []);

  const showBrowserNotification = useCallback((title, body) => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  }, []);

  const clearReminderTimers = useCallback(() => {
    reminderTimersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    reminderTimersRef.current = [];
  }, []);

  const computeAppointmentTrigger = useCallback((apt) => {
    if (!apt?.date || !apt?.time) {
      return null;
    }
    if (apt.status && apt.status !== 'scheduled') {
      return null;
    }
    const target = new Date(`${apt.date}T${apt.time}`);
    if (Number.isNaN(target.getTime()) || target <= new Date()) {
      return null;
    }
    return target;
  }, []);

  const scheduleAppointmentReminder = useCallback((apt) => {
    const target = computeAppointmentTrigger(apt);
    if (!target) {
      return;
    }
    const delay = target.getTime() - Date.now();
    if (delay <= 0) {
      return;
    }
    const timerId = window.setTimeout(async () => {
      const latest = appointmentsRef.current.find((item) => item.id === apt.id) || apt;
      const appointmentDoctor = latest?.doctor || 'your provider';
      const appointmentTime = latest?.time || target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const appointmentDate = latest?.date || target.toISOString().slice(0, 10);
      const title = 'Appointment Reminder';
      const description = `Appointment with ${appointmentDoctor} at ${appointmentTime} on ${appointmentDate}.`;
      addReminderMessage(title, description);
      showBrowserNotification(title, description);
      playAlarm();
      reminderTimersRef.current = reminderTimersRef.current.filter((storedId) => storedId !== timerId);
      try {
        await notifyAppointment({
          title,
          description,
          priority: 'high',
        });
      } catch (err) {
        console.warn('Failed to log appointment reminder:', err);
      }
    }, delay);
    reminderTimersRef.current.push(timerId);
  }, [addReminderMessage, computeAppointmentTrigger, notifyAppointment, playAlarm, showBrowserNotification]);

  // Fetch appointments
  useEffect(() => {
    const fetchAppointments = async () => {
      try {
        setIsLoading(true);
        const response = await appointmentsAPI.getAll();
        // Backend returns { success: true, data: [...] }
        setAppointments(Array.isArray(response.data?.data) ? response.data.data : []);
        setError(null);
      } catch (err) {
        console.error('Failed to fetch appointments:', err);
        setError('Failed to load appointments');
        setAppointments([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAppointments();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const handleReminder = (event) => {
      const detail = event?.detail;
      if (!detail || detail.type !== 'appointments') {
        return;
      }
      addReminderMessage(detail.title || 'Appointment Reminder', detail.description || '');
    };
    window.addEventListener('reminder:trigger', handleReminder);
    return () => {
      window.removeEventListener('reminder:trigger', handleReminder);
    };
  }, [addReminderMessage]);

  useEffect(() => {
    appointmentsRef.current = appointments;
    if (typeof window !== 'undefined' && window.__HEALTHVAULT_REMINDER_HUB__) {
      clearReminderTimers();
      return () => {
        clearReminderTimers();
      };
    }
    clearReminderTimers();
    appointments.forEach((apt) => scheduleAppointmentReminder(apt));
    return () => {
      clearReminderTimers();
    };
  }, [appointments, clearReminderTimers, scheduleAppointmentReminder]);

  const handleAddAppointment = () => {
    setEditingApt(null);
    setFormData({
      date: '',
      time: '',
      doctor: '',
      specialty: '',
      hospital: '',
      appointmentType: '',
      notes: '',
    });
    setShowModal(true);
  };

  const handleEditAppointment = (apt) => {
    setEditingApt(apt);
    setFormData(apt);
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      if (editingApt) {
        const response = await appointmentsAPI.update(editingApt.id, formData);
        const updatedApt = response.data?.data || formData;
        setAppointments(appointments.map(a =>
          a.id === editingApt.id ? { ...a, ...updatedApt } : a
        ));
        await notifyAppointment({
          title: 'Appointment updated',
          description: `Appointment with ${updatedApt.doctor || formData.doctor} updated`,
        });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'appointments' } }));
        }
      } else {
        const response = await appointmentsAPI.create(formData);
        const newApt = response.data?.data || formData;
        if (newApt && newApt.id) {
          setAppointments([...appointments, newApt]);
          await notifyAppointment({
            title: 'Appointment scheduled',
            description: `Appointment with ${newApt.doctor} scheduled for ${newApt.date}`,
          });
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'appointments' } }));
          }
        }
      }
      setShowModal(false);
      setError(null);
    } catch (err) {
      console.error('Failed to save appointment:', err);
      setError('Failed to save appointment');
    } finally {
      setIsSaving(false);
    }
  };

  const deleteAppointment = async (id) => {
    if (window.confirm('Delete this appointment?')) {
      try {
        const appointment = appointments.find((item) => item.id === id);
        await appointmentsAPI.delete(id);
        setAppointments(appointments.filter(a => a.id !== id));
        if (appointment) {
          await notifyAppointment({
            title: 'Appointment cancelled',
            description: `Appointment with ${appointment.doctor} on ${appointment.date} was cancelled`,
            priority: 'low',
          });
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'appointments' } }));
        }
      } catch (err) {
        console.error('Failed to delete appointment:', err);
        setError('Failed to delete appointment');
      }
    }
  };

  if (isLoading) {
    return <div className="main-content"><div className="page-container"><p>Loading appointments...</p></div></div>;
  }

  // Sort appointments by date
  const sortedAppointments = [...appointments].sort((a, b) => new Date(a.date) - new Date(b.date));

  return (
    <div className="main-content">
      <div className="page-container">
        {error && (
          <div className="error-alert">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        {reminderMessages.map((reminder) => (
          <div key={reminder.id} className="reminder-banner">
            <div className="reminder-banner-icon" aria-hidden="true">📅</div>
            <div className="reminder-banner-content">
              <p className="reminder-banner-title">{reminder.title}</p>
              <p className="reminder-banner-text">{reminder.description}</p>
            </div>
            <button
              type="button"
              className="reminder-banner-dismiss"
              onClick={() => dismissReminder(reminder.id)}
            >
              Dismiss
            </button>
          </div>
        ))}
        
        <div className="page-header">
          <div>
            <h1 className="page-title">📅 Appointments</h1>
            <p className="page-subtitle">Manage your doctor appointments</p>
          </div>
          <button className="btn btn-primary" onClick={handleAddAppointment}>
            <span>➕</span>
            <span>Add Appointment</span>
          </button>
        </div>

        {/* Stats */}
        <div className="appointment-stats">
          <div className="stat-item">
            <span className="stat-number">{appointments.filter(a => new Date(a.date) >= new Date()).length}</span>
            <span className="stat-text">Upcoming</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{appointments.filter(a => new Date(a.date) < new Date()).length}</span>
            <span className="stat-text">Completed</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{appointments.length}</span>
            <span className="stat-text">Total</span>
          </div>
        </div>

        {/* Appointments List */}
        <div className="appointments-container">
          {sortedAppointments.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📅</div>
              <h3>No appointments yet</h3>
              <p>Schedule your first appointment with a healthcare provider</p>
              <button className="btn btn-primary" onClick={handleAddAppointment}>
                Schedule Appointment
              </button>
            </div>
          ) : (
            <div className="appointments-list">
              {sortedAppointments.map(apt => (
                <div key={apt.id} className="appointment-card">
                  <div className="appointment-date">
                    <div className="date-day">{new Date(apt.date).getDate()}</div>
                    <div className="date-month">{new Date(apt.date).toLocaleString('default', { month: 'short' })}</div>
                  </div>
                  <div className="appointment-info">
                    <h3 className="appointment-doctor">{apt.doctor}</h3>
                    <p className="appointment-specialty">{apt.specialty}</p>
                    <p className="appointment-hospital">{apt.hospital}</p>
                    <div className="appointment-meta">
                      <span className="meta-item">🕐 {apt.time}</span>
                      <span className="meta-item">📝 {apt.appointmentType}</span>
                    </div>
                    {apt.notes && (
                      <p className="appointment-notes">Notes: {apt.notes}</p>
                    )}
                  </div>
                  <div className="appointment-actions">
                    <button 
                      className="btn btn-icon"
                      onClick={() => handleEditAppointment(apt)}
                      title="Edit"
                    >
                      ✏️
                    </button>
                    <button 
                      className="btn btn-icon btn-danger"
                      onClick={() => deleteAppointment(apt.id)}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal */}
        {showModal && (
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">
                  {editingApt ? 'Edit Appointment' : 'Add Appointment'}
                </h2>
                <button className="modal-close" onClick={() => setShowModal(false)}>
                  ✕
                </button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="form-row">
                    <div className="input-group">
                      <label className="input-label">Doctor Name *</label>
                      <input
                        type="text"
                        name="doctor"
                        value={formData.doctor}
                        onChange={handleChange}
                        className="input-field"
                        placeholder="e.g., Dr. Sarah Johnson"
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label className="input-label">Specialty *</label>
                      <input
                        type="text"
                        name="specialty"
                        value={formData.specialty}
                        onChange={handleChange}
                        className="input-field"
                        placeholder="e.g., General Physician"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="input-group">
                      <label className="input-label">Date *</label>
                      <input
                        type="date"
                        name="date"
                        value={formData.date}
                        onChange={handleChange}
                        className="input-field"
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label className="input-label">Time *</label>
                      <input
                        type="time"
                        name="time"
                        value={formData.time}
                        onChange={handleChange}
                        className="input-field"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="input-group">
                      <label className="input-label">Hospital/Clinic *</label>
                      <input
                        type="text"
                        name="hospital"
                        value={formData.hospital}
                        onChange={handleChange}
                        className="input-field"
                        placeholder="Hospital or clinic name"
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label className="input-label">Appointment Type *</label>
                      <select
                        name="appointmentType"
                        value={formData.appointmentType}
                        onChange={handleChange}
                        className="input-field"
                        required
                      >
                        <option value="">Select Type</option>
                        <option value="Checkup">Checkup</option>
                        <option value="Consultation">Consultation</option>
                        <option value="Follow-up">Follow-up</option>
                        <option value="Treatment">Treatment</option>
                        <option value="Test">Test</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Notes</label>
                    <textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleChange}
                      className="input-field"
                      placeholder="Any additional notes..."
                      rows="3"
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setShowModal(false)}
                    disabled={isSaving}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={isSaving}>
                    {isSaving ? 'Saving...' : (editingApt ? 'Update' : 'Add')}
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

export default Appointments;