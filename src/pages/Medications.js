import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import './Medications.css';
import { medicationsAPI, notificationsAPI } from '../services/api';

const defaultFormState = {
  name: '',
  dosage: '',
  frequency: 'Once Daily',
  times: [''],
  startDate: '',
  endDate: '',
  instructions: '',
  prescribedBy: '',
};

const formatDateForInput = (dateValue) => {
  if (!dateValue) return '';
  return dateValue.slice(0, 10);
};

const formatTimeForInput = (timeValue) => {
  if (!timeValue || typeof timeValue !== 'string') return '';
  return timeValue.length >= 5 ? timeValue.slice(0, 5) : timeValue;
};

const normalizeTimeForApi = (timeValue) => {
  if (!timeValue) return null;
  return timeValue.length === 5 ? `${timeValue}:00` : timeValue;
};

const mapApiMedicationToState = (med) => {
  if (!med) {
    return { ...defaultFormState, id: undefined, active: true };
  }

  const times = Array.isArray(med.times)
    ? med.times
        .map((entry) =>
          typeof entry === 'string' ? entry : entry?.time
        )
        .filter(Boolean)
        .map(formatTimeForInput)
    : [];

  return {
    id: med.id,
    name: med.name || '',
    dosage: med.dosage || '',
    frequency: med.frequency || 'Once Daily',
    times,
    startDate: med.start_date ? formatDateForInput(med.start_date) : med.startDate || '',
    endDate: med.end_date ? formatDateForInput(med.end_date) : med.endDate || '',
    instructions: med.instructions || '',
    prescribedBy: med.prescribed_by || med.prescribedBy || '',
    active: med.active !== undefined ? med.active : true,
  };
};

const mapStateMedicationToApi = (med) => {
  const times = Array.isArray(med?.times)
    ? med.times
        .map((timeValue) => normalizeTimeForApi(timeValue))
        .filter(Boolean)
    : [];

  const payload = {
    name: med.name,
    dosage: med.dosage,
    frequency: med.frequency,
    start_date: med.startDate,
    end_date: med.endDate || null,
    instructions: med.instructions || null,
    prescribed_by: med.prescribedBy || null,
    times,
  };

  if (Object.prototype.hasOwnProperty.call(med, 'active') && typeof med.active === 'boolean') {
    payload.active = med.active;
  }

  return payload;
};

const formatDisplayDate = (value) => {
  if (!value) {
    return 'Not set';
  }
  const instance = new Date(value);
  if (Number.isNaN(instance.getTime())) {
    return 'Not set';
  }
  return instance.toLocaleDateString();
};

const calculateCourseProgress = (med) => {
  if (!med.startDate || !med.endDate) {
    return 0;
  }
  const start = new Date(med.startDate);
  const end = new Date(med.endDate);
  const today = new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    return 0;
  }
  if (today <= start) {
    return 0;
  }
  if (today >= end) {
    return 100;
  }
  const total = end.getTime() - start.getTime();
  const elapsed = today.getTime() - start.getTime();
  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
};

const Medications = ({ user }) => {
  const [medications, setMedications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [formData, setFormData] = useState({ ...defaultFormState, times: [''] });

  const notifyMedication = useCallback(async (payload) => {
    try {
      await notificationsAPI.create({
        type: 'medications',
        priority: 'medium',
        ...payload,
      });
    } catch (notifyError) {
      console.warn('Failed to create medication notification:', notifyError);
    }
  }, []);

  const [reminderMessages, setReminderMessages] = useState([]);
  const reminderTimersRef = useRef([]);
  const medicationsRef = useRef([]);
  const audioContextRef = useRef(null);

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
      oscillator.frequency.setValueAtTime(880, ctx.currentTime);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1);
      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 1.05);
    } catch (err) {
      console.warn('Alarm playback failed:', err);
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

  const computeNextMedicationTrigger = useCallback((med, timeStr) => {
    if (!timeStr) {
      return null;
    }
    const parts = timeStr.split(':');
    if (parts.length < 2) {
      return null;
    }
    const hours = Number(parts[0]);
    const minutes = Number(parts[1]);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) {
      return null;
    }
    const now = new Date();
    const combineBoundary = (dateValue) => {
      if (!dateValue) {
        return null;
      }
      const base = new Date(dateValue);
      if (Number.isNaN(base.getTime())) {
        return null;
      }
      const result = new Date(base);
      result.setHours(hours, minutes, 0, 0);
      return result;
    };
    const startBoundary = combineBoundary(med.startDate);
    const endBoundary = combineBoundary(med.endDate);
    let candidate = new Date(now);
    candidate.setHours(hours, minutes, 0, 0);
    if (startBoundary && candidate < startBoundary) {
      candidate = new Date(startBoundary);
    }
    if (candidate <= now) {
      candidate.setDate(candidate.getDate() + 1);
    }
    if (startBoundary) {
      while (candidate < startBoundary) {
        candidate.setDate(candidate.getDate() + 1);
      }
    }
    if (endBoundary && candidate > endBoundary) {
      return null;
    }
    return candidate;
  }, []);

  const clearReminderTimers = useCallback(() => {
    reminderTimersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    reminderTimersRef.current = [];
  }, []);

  const scheduleReminderForEntry = useCallback((med, timeStr) => {
    const target = computeNextMedicationTrigger(med, timeStr);
    if (!target) {
      return;
    }
    const delay = target.getTime() - Date.now();
    if (delay <= 0) {
      return;
    }
    const timerId = window.setTimeout(async () => {
      const latestMed = medicationsRef.current.find((item) => item.id === med.id) || med;
      if (!latestMed.active) {
        return;
      }
      const medicationName = latestMed.name || 'Medication';
      const title = 'Medication Reminder';
      const description = `Time to take ${medicationName} at ${timeStr}.`;
      addReminderMessage(title, description);
      showBrowserNotification(title, description);
      playAlarm();
      try {
        await notifyMedication({
          title,
          description,
          priority: 'high',
        });
      } catch (err) {
        console.warn('Failed to log medication reminder:', err);
      }
      scheduleReminderForEntry(latestMed, timeStr);
    }, delay);
    reminderTimersRef.current.push(timerId);
  }, [addReminderMessage, computeNextMedicationTrigger, notifyMedication, playAlarm, showBrowserNotification]);

  const scheduleMedicationReminders = useCallback((medList) => {
    clearReminderTimers();
    medList.forEach((med) => {
      if (!med || !med.active) {
        return;
      }
      const times = Array.isArray(med.times) ? med.times.filter(Boolean) : [];
      times.forEach((timeStr) => {
        scheduleReminderForEntry(med, timeStr);
      });
    });
  }, [clearReminderTimers, scheduleReminderForEntry]);

  // Fetch medications from backend
  useEffect(() => {
    const fetchMedications = async () => {
      try {
        setIsLoading(true);
        const response = await medicationsAPI.getAll();
        // Backend returns { success: true, data: [...] }
        const medsFromApi = Array.isArray(response.data?.data) ? response.data.data : [];
        const normalizedMeds = medsFromApi.map((med) => mapApiMedicationToState(med));
        setMedications(normalizedMeds);
        setError(null);
      } catch (err) {
        console.error('Failed to fetch medications:', err);
        setError('Failed to load medications');
        setMedications([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMedications();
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
      if (!detail || detail.type !== 'medications') {
        return;
      }
      addReminderMessage(detail.title || 'Medication Reminder', detail.description || '');
    };
    window.addEventListener('reminder:trigger', handleReminder);
    return () => {
      window.removeEventListener('reminder:trigger', handleReminder);
    };
  }, [addReminderMessage]);

  useEffect(() => {
    medicationsRef.current = medications;
    if (typeof window !== 'undefined' && window.__HEALTHVAULT_REMINDER_HUB__) {
      clearReminderTimers();
      return () => {
        clearReminderTimers();
      };
    }
    scheduleMedicationReminders(medications);
    return () => {
      clearReminderTimers();
    };
  }, [medications, scheduleMedicationReminders, clearReminderTimers]);

  const handleAddMedication = () => {
    setEditingMed(null);
    setFormData({ ...defaultFormState, times: [''] });
    setShowModal(true);
  };

  const handleEditMedication = (med) => {
    setEditingMed(med);
    const mappedMed = mapApiMedicationToState(med);
    setFormData({
      name: mappedMed.name,
      dosage: mappedMed.dosage,
      frequency: mappedMed.frequency,
      times: mappedMed.times.length > 0 ? mappedMed.times : [''],
      startDate: mappedMed.startDate,
      endDate: mappedMed.endDate,
      instructions: mappedMed.instructions,
      prescribedBy: mappedMed.prescribedBy,
      active: mappedMed.active,
    });
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleTimeChange = (index, value) => {
    const newTimes = [...formData.times];
    newTimes[index] = value;
    setFormData(prev => ({ ...prev, times: newTimes }));
  };

  const addTimeSlot = () => {
    setFormData(prev => ({ ...prev, times: [...prev.times, ''] }));
  };

  const removeTimeSlot = (index) => {
    setFormData(prev => ({
      ...prev,
      times: prev.times.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (editingMed) {
        const payload = mapStateMedicationToApi(formData);
        const response = await medicationsAPI.update(editingMed.id, payload);
        const updatedMed = mapApiMedicationToState(response.data?.data || formData);
        setMedications(medications.map((m) =>
          m.id === editingMed.id ? { ...m, ...updatedMed } : m
        ));
        await notifyMedication({
          title: 'Medication updated',
          description: `${updatedMed.name || formData.name} schedule updated`,
        });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'medications' } }));
        }
      } else {
        const payload = mapStateMedicationToApi(formData);
        const response = await medicationsAPI.create(payload);
        const newMed = mapApiMedicationToState(response.data?.data || formData);
        if (newMed && newMed.id) {
          setMedications((prev) => [...prev, newMed]);
          await notifyMedication({
            title: 'Medication added',
            description: `${newMed.name} has been added to your regimen`,
          });
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'medications' } }));
          }
        }
      }
      setShowModal(false);
    } catch (err) {
      console.error('Failed to save medication:', err);
      setError('Failed to save medication');
    }
  };

  const toggleMedication = async (id) => {
    try {
      const med = medications.find(m => m.id === id);
      if (!med) {
        return;
      }
      const nextActive = !med.active;
      const response = await medicationsAPI.update(id, { ...med, active: nextActive });
      const updatedMed = response.data?.data || { ...med, active: nextActive };
      setMedications(medications.map(m =>
        m.id === id ? { ...m, ...updatedMed } : m
      ));
      await notifyMedication({
        title: nextActive ? 'Medication resumed' : 'Medication paused',
        description: `${med.name} reminders ${nextActive ? 'resumed' : 'paused'}`,
        priority: 'low',
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'medications' } }));
      }
    } catch (err) {
      console.error('Failed to update medication:', err);
      setError('Failed to update medication');
    }
  };

  const deleteMedication = async (id) => {
    if (window.confirm('Are you sure you want to delete this medication?')) {
      try {
        const med = medications.find((item) => item.id === id);
        await medicationsAPI.delete(id);
        setMedications(medications.filter(m => m.id !== id));
        if (med) {
          await notifyMedication({
            title: 'Medication removed',
            description: `${med.name} has been removed from your regimen`,
            priority: 'low',
          });
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'medications' } }));
        }
      } catch (err) {
        console.error('Failed to delete medication:', err);
        setError('Failed to delete medication');
      }
    }
  };

  const activeMeds = useMemo(() => medications.filter((med) => med.active), [medications]);
  const inactiveMeds = useMemo(() => medications.filter((med) => !med.active), [medications]);
  const dailyDoseTotal = useMemo(
    () => activeMeds.reduce(
      (total, med) => total + (Array.isArray(med.times) ? med.times.filter(Boolean).length : 0),
      0,
    ),
    [activeMeds],
  );
  const dueTodayCount = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return activeMeds.filter((med) => {
      const start = med.startDate ? new Date(med.startDate) : null;
      const end = med.endDate ? new Date(med.endDate) : null;
      if (start && Number.isNaN(start.getTime())) {
        return false;
      }
      if (end && Number.isNaN(end.getTime())) {
        return false;
      }
      if (start && start > todayStart) {
        return false;
      }
      if (end && end < todayStart) {
        return false;
      }
      return true;
    }).length;
  }, [activeMeds]);

  if (isLoading) {
    return (
      <div className="main-content">
        <div className="page-container">
          <div style={{ textAlign: 'center', padding: '40px 20px' }}>
            <div style={{ fontSize: '24px' }}>Loading medications...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-content">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">💊 Medication Reminders</h1>
            <p className="page-subtitle">Stay on schedule with smart alerts and alarms</p>
          </div>
          <button className="btn btn-primary" onClick={handleAddMedication}>
            Add Medication
          </button>
        </div>

        {error && (
          <div className="error-banner">
            <span>{error}</span>
            <button type="button" className="error-banner-dismiss" onClick={() => setError(null)}>
              Dismiss
            </button>
          </div>
        )}

        {reminderMessages.map((reminder) => (
          <div key={reminder.id} className="reminder-banner">
            <div className="reminder-banner-icon" aria-hidden="true">⏰</div>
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

        <div className="med-summary">
          <div className="summary-card">
            <div className="summary-icon" aria-hidden="true">💊</div>
            <div className="summary-content">
              <div className="summary-value">{activeMeds.length}</div>
              <div className="summary-label">Active medications</div>
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-icon" aria-hidden="true">⏰</div>
            <div className="summary-content">
              <div className="summary-value">{dailyDoseTotal}</div>
              <div className="summary-label">Scheduled doses today</div>
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-icon" aria-hidden="true">📅</div>
            <div className="summary-content">
              <div className="summary-value">{dueTodayCount}</div>
              <div className="summary-label">Courses active today</div>
            </div>
          </div>
        </div>

        {/* Active Medications */}
        <div className="medications-section">
          <h2 className="section-title">Active Medications</h2>

          {activeMeds.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-visual" aria-hidden="true">💊</div>
              <h3 className="empty-state-title">No active medications</h3>
              <p className="empty-state-description">
                Add your medications to get reminders and track your doses.
              </p>
              <button className="btn btn-primary" onClick={handleAddMedication}>
                Add Medication
              </button>
            </div>
          ) : (
            <div className="medications-grid">
              {activeMeds.map((med) => {
                const scheduleTimes = Array.isArray(med.times) ? med.times.filter(Boolean) : [];
                const displayTimes = scheduleTimes.length > 0 ? scheduleTimes.join(', ') : 'Not scheduled';
                const progress = calculateCourseProgress(med);
                const courseDates = `${formatDisplayDate(med.startDate)} • ${formatDisplayDate(med.endDate)}`;
                return (
                  <div key={med.id} className="medication-card">
                    <div className="medication-card-header">
                      <div className="medication-card-header-main">
                        <span className="medication-card-emoji" aria-hidden="true">💊</span>
                        <div className="medication-card-text">
                          <h3 className="med-name">{med.name || 'Untitled medication'}</h3>
                          <span className="med-dosage">{med.dosage || 'Dosage not set'}</span>
                        </div>
                      </div>
                      <div className="med-actions">
                        <button
                          type="button"
                          className="med-action-btn"
                          onClick={() => handleEditMedication(med)}
                        >
                          ✏️ 
                        </button>
                        <button
                          type="button"
                          className="med-action-btn"
                          onClick={() => toggleMedication(med.id)}
                        >
                          ⏸️ 
                        </button>
                        <button
                          type="button"
                          className="med-action-btn danger"
                          onClick={() => deleteMedication(med.id)}
                        >
                          🗑️ 
                        </button>
                      </div>
                    </div>

                    <div className="medication-card-body">
                      <div className="med-details">
                        <div className="med-detail-item">
                          <span className="detail-icon" aria-hidden="true">🔁</span>
                          <div className="detail-text">
                            <span className="detail-label">Frequency</span>
                            <span className="detail-value">{med.frequency || 'Not set'}</span>
                          </div>
                        </div>
                        <div className="med-detail-item">
                          <span className="detail-icon" aria-hidden="true">⏰</span>
                          <div className="detail-text">
                            <span className="detail-label">Times</span>
                            <span className="detail-value">{displayTimes}</span>
                          </div>
                        </div>
                        <div className="med-detail-item">
                          <span className="detail-icon" aria-hidden="true">📆</span>
                          <div className="detail-text">
                            <span className="detail-label">Course</span>
                            <span className="detail-value">{courseDates}</span>
                          </div>
                        </div>
                        {med.instructions && (
                          <div className="med-detail-item">
                            <span className="detail-icon" aria-hidden="true">📝</span>
                            <div className="detail-text">
                              <span className="detail-label">Instructions</span>
                              <span className="detail-value">{med.instructions}</span>
                            </div>
                          </div>
                        )}
                        {med.prescribedBy && (
                          <div className="med-detail-item">
                            <span className="detail-icon" aria-hidden="true">🧑‍⚕️</span>
                            <div className="detail-text">
                              <span className="detail-label">Prescriber</span>
                              <span className="detail-value">{med.prescribedBy}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="med-progress">
                        <div className="progress-bar">
                          <div className="progress-fill" style={{ width: `${progress}%` }}></div>
                        </div>
                        <span className="progress-text">
                          {progress > 0
                            ? `Course progress: ${progress}%`
                            : 'Set start and end dates to track progress'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Inactive Medications */}
        {inactiveMeds.length > 0 && (
          <div className="medications-section">
            <h2 className="section-title">Inactive Medications</h2>
            <div className="medications-list-simple">
              {inactiveMeds.map((med) => (
                <div key={med.id} className="medication-item-simple">
                  <div className="med-info-simple">
                    <span className="med-name-simple">{med.name || 'Untitled medication'}</span>
                    <span className="med-dosage-simple">{med.dosage || 'Dosage not set'}</span>
                  </div>
                  <div className="med-actions-simple">
                    <button
                      type="button"
                      className="med-action-btn neutral"
                      onClick={() => toggleMedication(med.id)}
                    >
                      ▶️ Resume
                    </button>
                    <button
                      type="button"
                      className="med-action-btn neutral"
                      onClick={() => handleEditMedication(med)}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      type="button"
                      className="med-action-btn neutral danger"
                      onClick={() => deleteMedication(med.id)}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Add/Edit Modal */}
        {showModal && (
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">
                  {editingMed ? 'Edit Medication' : 'Add Medication'}
                </h2>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setShowModal(false)}
                  aria-label="Close modal"
                >
                  ×
                </button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="form-row">
                    <div className="input-group">
                      <label className="input-label">Medication Name *</label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        className="input-field"
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label className="input-label">Dosage *</label>
                      <input
                        type="text"
                        name="dosage"
                        value={formData.dosage}
                        onChange={handleChange}
                        className="input-field"
                        required
                      />
                    </div>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Frequency *</label>
                    <select
                      name="frequency"
                      value={formData.frequency}
                      onChange={handleChange}
                      className="input-field"
                      required
                    >
                      <option value="Once Daily">Once Daily</option>
                      <option value="Twice Daily">Twice Daily</option>
                      <option value="Three Times Daily">Three Times Daily</option>
                      <option value="Four Times Daily">Four Times Daily</option>
                      <option value="As Needed">As Needed</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Times *</label>
                    {formData.times.map((time, index) => (
                      <div key={index} className="time-input-group">
                        <input
                          type="time"
                          value={time}
                          onChange={(e) => handleTimeChange(index, e.target.value)}
                          className="input-field"
                          required
                        />
                        {formData.times.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => removeTimeSlot(index)}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={addTimeSlot}
                    >
                      Add Time
                    </button>
                  </div>

                  <div className="form-row">
                    <div className="input-group">
                      <label className="input-label">Start Date *</label>
                      <input
                        type="date"
                        name="startDate"
                        value={formData.startDate}
                        onChange={handleChange}
                        className="input-field"
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label className="input-label">End Date *</label>
                      <input
                        type="date"
                        name="endDate"
                        value={formData.endDate}
                        onChange={handleChange}
                        className="input-field"
                        required
                      />
                    </div>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Instructions</label>
                    <textarea
                      name="instructions"
                      value={formData.instructions}
                      onChange={handleChange}
                      className="input-field"
                      rows="3"
                    />
                  </div>

                  <div className="input-group">
                    <label className="input-label">Prescribed By</label>
                    <input
                      type="text"
                      name="prescribedBy"
                      value={formData.prescribedBy}
                      onChange={handleChange}
                      className="input-field"
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {editingMed ? 'Update' : 'Add'} Medication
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

export default Medications;