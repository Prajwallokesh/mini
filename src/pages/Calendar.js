import React, { useState, useEffect, useMemo, useCallback } from 'react';
import './Calendar.css';
import { calendarAPI, notificationsAPI } from '../services/api';

const defaultEventForm = {
  title: '',
  time: '09:00',
  type: 'appointment',
  description: '',
  date: '',
  location: '',
  color: '',
  completed: false,
  relatedId: '',
  relatedType: '',
};

const formatDateToISO = (value) => {
  if (!value) return '';
  const dateInstance = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dateInstance.getTime())) return '';
  const year = dateInstance.getFullYear();
  const month = String(dateInstance.getMonth() + 1).padStart(2, '0');
  const day = String(dateInstance.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatTimeForInput = (value) => {
  if (!value) return '09:00';
  return value.length >= 5 ? value.slice(0, 5) : value;
};

const formatTimeForApi = (value) => {
  if (!value) return null;
  const date = new Date(`1970-01-01T${value}`);
  return Number.isNaN(date.getTime()) ? null : date.toTimeString().split(' ')[0];
};

const eventTypeConfig = {
  medication: { icon: '💊', color: '#10B981', label: 'Medication' },
  appointment: { icon: '👨‍⚕️', color: '#3B82F6', label: 'Appointment' },
  vaccination: { icon: '💉', color: '#F59E0B', label: 'Vaccination' },
  other: { icon: '📅', color: '#6B7280', label: 'Other' },
};

const getEventColor = (type) => eventTypeConfig[type]?.color || eventTypeConfig.other.color;
const getEventIcon = (type) => eventTypeConfig[type]?.icon || eventTypeConfig.other.icon;
const getEventLabel = (type) => eventTypeConfig[type]?.label || eventTypeConfig.other.label;

const mapApiEventToState = (event) => {
  if (!event) return { ...defaultEventForm };

  const dateISO = formatDateToISO(event.date);
  const timeForInput = formatTimeForInput(event.time);

  return {
    id: event.id,
    title: event.title || '',
    type: event.type || 'appointment',
    description: event.description || event.details || '',
    time: timeForInput,
    date: dateISO,
    completed: Boolean(event.completed),
    color: event.color || getEventColor(event.type || 'other'),
    location: event.location || '',
    relatedId: event.related_id,
    relatedType: event.related_type,
  };
};

const mapStateEventToApi = (event) => ({
  title: event.title,
  type: event.type,
  description: event.description || null,
  date: event.date,
  time: formatTimeForApi(event.time),
  completed: Boolean(event.completed),
  color: event.color || null,
  location: event.location || null,
  related_id: event.relatedId || event.related_id || null,
  related_type: event.relatedType || event.related_type || null,
});

const createMonthGrid = (year, month) => {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDayOfWeek = firstDay.getDay();
  const days = [];

  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startingDayOfWeek - 1; i >= 0; i -= 1) {
    const date = new Date(year, month - 1, prevMonthLastDay - i);
    days.push({
      day: date.getDate(),
      isCurrentMonth: false,
      date,
    });
  }

  for (let i = 1; i <= daysInMonth; i += 1) {
    const date = new Date(year, month, i);
    days.push({
      day: i,
      isCurrentMonth: true,
      date,
    });
  }

  let nextDay = 1;
  while (days.length < 42) {
    const date = new Date(year, month + 1, nextDay);
    days.push({
      day: nextDay,
      isCurrentMonth: false,
      date,
    });
    nextDay += 1;
  }

  return days;
};

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const Calendar = ({ user }) => {
  void user;

  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [showAddEventForm, setShowAddEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [newEventForm, setNewEventForm] = useState({ ...defaultEventForm });
  const [reminderMessages, setReminderMessages] = useState([]);

  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  const loadMonthEvents = useCallback(async (month, year) => {
    try {
      setIsLoading(true);
      const response = await calendarAPI.getAll({ month: month + 1, year });
      const fetchedEvents = Array.isArray(response.data?.data) ? response.data.data : [];
      const normalizedEvents = fetchedEvents.map((item) => mapApiEventToState(item));
      setEvents(normalizedEvents);
      setError(null);
    } catch (err) {
      console.error('Failed to fetch events:', err);
      setEvents([]);
      setError('Failed to load calendar events');
    } finally {
      setIsLoading(false);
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

  const notifyCalendarEvent = useCallback(async (payload) => {
    try {
      await notificationsAPI.create({
        type: 'calendar',
        priority: 'medium',
        ...payload,
      });
    } catch (notifyError) {
      console.warn('Failed to create calendar event notification:', notifyError);
    }
  }, []);

  useEffect(() => {
    loadMonthEvents(currentMonth, currentYear);
  }, [currentMonth, currentYear, loadMonthEvents]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const handleReminder = (event) => {
      const detail = event?.detail;
      if (!detail || detail.type !== 'calendar') {
        return;
      }
      addReminderMessage(detail.title || 'Calendar Reminder', detail.description || '');
    };
    window.addEventListener('reminder:trigger', handleReminder);
    return () => {
      window.removeEventListener('reminder:trigger', handleReminder);
    };
  }, [addReminderMessage]);

  const eventsByDate = useMemo(() => {
    return events.reduce((acc, event) => {
      if (!event.date) {
        return acc;
      }
      if (!acc[event.date]) {
        acc[event.date] = [];
      }
      acc[event.date].push(event);
      acc[event.date].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      return acc;
    }, {});
  }, [events]);

  const getEventsForDate = useCallback((date) => {
    const iso = formatDateToISO(date);
    if (!iso) return [];
    return eventsByDate[iso] || [];
  }, [eventsByDate]);

  const buildEventDateTime = useCallback((event) => {
    if (!event?.date) return null;
    const baseTime = event.time && event.time.length >= 5 ? event.time.slice(0, 5) : '00:00';
    const composed = new Date(`${event.date}T${baseTime}`);
    if (!Number.isNaN(composed.getTime())) return composed;
    const fallback = new Date(event.date);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }, []);

  const todayEvents = useMemo(() => getEventsForDate(new Date()), [getEventsForDate]);

  const upcomingEvents = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return events
      .map((event) => ({ event, dateTime: buildEventDateTime(event) }))
      .filter(({ dateTime }) => dateTime && dateTime >= startOfToday)
      .sort((a, b) => {
        if (!a.dateTime || !b.dateTime) return 0;
        return a.dateTime - b.dateTime;
      })
      .slice(0, 5)
      .map(({ event }) => event);
  }, [events, buildEventDateTime]);

  const isInCurrentMonth = useCallback((dateString) => {
    if (!dateString) return false;
    const parsed = new Date(dateString);
    if (Number.isNaN(parsed.getTime())) return false;
    return parsed.getFullYear() === currentYear && parsed.getMonth() === currentMonth;
  }, [currentMonth, currentYear]);

  const days = useMemo(() => createMonthGrid(currentYear, currentMonth), [currentYear, currentMonth]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedDate) return [];
    return getEventsForDate(selectedDate);
  }, [selectedDate, getEventsForDate]);

  const isToday = (date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const previousMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    setSelectedDate(null);
  };

  const nextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    setSelectedDate(null);
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  const handleDayClick = (date, isCurrentMonthFlag) => {
    if (!isCurrentMonthFlag) {
      setCurrentDate(new Date(date.getFullYear(), date.getMonth(), 1));
    }
    setSelectedDate(date);
    setShowEventModal(true);
  };

  const handleAddEventClick = (date = null) => {
    const base =
      date instanceof Date && !Number.isNaN(date.getTime())
        ? date
        : selectedDate instanceof Date && !Number.isNaN(selectedDate.getTime())
        ? selectedDate
        : new Date(currentYear, currentMonth, 1);

    setSelectedDate(base);
    setNewEventForm({
      ...defaultEventForm,
      date: formatDateToISO(base),
    });
    setEditingEvent(null);
    setShowAddEventForm(true);
  };

  const handleEditEvent = (event) => {
    const mappedEvent = mapApiEventToState(event);
    setEditingEvent(mappedEvent);
    setSelectedDate(mappedEvent.date ? new Date(mappedEvent.date) : selectedDate);
    setNewEventForm({
      ...defaultEventForm,
      ...mappedEvent,
      time: mappedEvent.time || defaultEventForm.time,
      date: mappedEvent.date,
      color: mappedEvent.color || getEventColor(mappedEvent.type),
    });
    setShowAddEventForm(true);
  };

  const handleEventFormChange = (e) => {
    const { name, value } = e.target;
    setNewEventForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleEventFormSubmit = async (e) => {
    e.preventDefault();

    if (!newEventForm.date) {
      setError('Please select a date for the event');
      return;
    }

    try {
      const payload = mapStateEventToApi({ ...newEventForm, completed: Boolean(newEventForm.completed) });

      if (editingEvent) {
        const response = await calendarAPI.update(editingEvent.id, payload);
        const updatedEvent = mapApiEventToState(response.data?.data || newEventForm);
        const belongs = isInCurrentMonth(updatedEvent.date);

        setEvents((prevEvents) => {
          const filtered = prevEvents.filter((eventItem) => eventItem.id !== editingEvent.id);
          return belongs ? [...filtered, updatedEvent] : filtered;
        });

        if (!belongs && updatedEvent.date) {
          const targetDate = new Date(updatedEvent.date);
          if (!Number.isNaN(targetDate.getTime())) {
            setCurrentDate(targetDate);
            setSelectedDate(targetDate);
          }
        } else if (updatedEvent.date) {
          const targetDate = new Date(updatedEvent.date);
          if (!Number.isNaN(targetDate.getTime())) {
            setSelectedDate(targetDate);
          }
        }

        setEditingEvent(null);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'calendar' } }));
        }
      } else {
        const response = await calendarAPI.create(payload);
        const createdEvent = mapApiEventToState(response.data?.data || newEventForm);
        const belongs = isInCurrentMonth(createdEvent.date);

        if (belongs) {
          setEvents((prevEvents) => [...prevEvents, createdEvent]);
        } else if (createdEvent.date) {
          const targetDate = new Date(createdEvent.date);
          if (!Number.isNaN(targetDate.getTime())) {
            setCurrentDate(targetDate);
          }
        }

        if (createdEvent.date) {
          const targetDate = new Date(createdEvent.date);
          if (!Number.isNaN(targetDate.getTime())) {
            setSelectedDate(targetDate);
          }
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'calendar' } }));
        }

        // Create notification for the new calendar event
        await notifyCalendarEvent({
          title: `New ${getEventLabel(createdEvent.type)}: ${createdEvent.title}`,
          description: createdEvent.description || `Scheduled for ${createdEvent.date}${createdEvent.time ? ` at ${createdEvent.time}` : ''}`,
        });
      }

      setNewEventForm({ ...defaultEventForm });
      setShowAddEventForm(false);
      setError(null);
    } catch (err) {
      console.error('Failed to save event:', err);
      setError('Failed to save event');
    }
  };

  const toggleEventComplete = async (eventId) => {
    const targetEvent = events.find((event) => event.id === eventId);
    if (!targetEvent) {
      return;
    }

    try {
      const payload = mapStateEventToApi({ ...targetEvent, completed: !targetEvent.completed });
      const response = await calendarAPI.update(eventId, payload);
      const updatedEvent = mapApiEventToState(response.data?.data || { ...targetEvent, completed: !targetEvent.completed });

      setEvents((prevEvents) =>
        prevEvents.map((eventItem) => (eventItem.id === eventId ? { ...eventItem, ...updatedEvent } : eventItem)),
      );
      setError(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'calendar' } }));
      }
    } catch (err) {
      console.error('Failed to update event:', err);
      setError('Failed to update event');
    }
  };

  const deleteEvent = async (eventId) => {
    if (!eventId) return;

    const targetEvent = events.find((eventItem) => eventItem.id === eventId);
    const confirmationTitle = targetEvent?.title ? `Delete "${targetEvent.title}"?` : 'Delete this event?';
    const confirmationMessage = targetEvent?.date
      ? `${confirmationTitle}\n${new Date(targetEvent.date).toLocaleDateString()} ${targetEvent.time || ''}`
      : confirmationTitle;

    if (!window.confirm(confirmationMessage)) {
      return;
    }

    try {
      await calendarAPI.delete(eventId);
      setEvents((prevEvents) => prevEvents.filter((eventItem) => eventItem.id !== eventId));
      setError(null);

      if (editingEvent?.id === eventId) {
        setEditingEvent(null);
        setShowAddEventForm(false);
        setNewEventForm({ ...defaultEventForm });
      }

      if (selectedDate) {
        const remainingEvents = getEventsForDate(selectedDate).filter((eventItem) => eventItem.id !== eventId);
        if (remainingEvents.length === 0) {
          setShowEventModal(false);
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('reminders:refresh', { detail: { scope: 'calendar' } }));
      }
    } catch (err) {
      console.error('Failed to delete event:', err);
      setError('Failed to delete event');
    }
  };

  if (isLoading) {
    return (
      <div className="main-content">
        <div className="page-container">
          <div style={{ textAlign: 'center', padding: '40px 20px' }}>
            <div style={{ fontSize: '24px' }}>Loading calendar...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-content">
      <div className="page-container">
        {error && (
          <div
            style={{
              backgroundColor: '#fee2e2',
              color: '#991b1b',
              padding: '12px 16px',
              borderRadius: '8px',
              marginBottom: '20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>⚠️ {error}</span>
            <button
              onClick={() => setError(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '16px' }}
            >
              ✕
            </button>
          </div>
        )}

        {reminderMessages.map((reminder) => (
          <div key={reminder.id} className="calendar-reminder-banner">
            <div className="calendar-reminder-icon" aria-hidden="true">🗓️</div>
            <div className="calendar-reminder-content">
              <p className="calendar-reminder-title">{reminder.title}</p>
              <p className="calendar-reminder-text">{reminder.description}</p>
            </div>
            <button
              type="button"
              className="calendar-reminder-dismiss"
              onClick={() => dismissReminder(reminder.id)}
            >
              Dismiss
            </button>
          </div>
        ))}

        <div className="page-header">
          <div>
            <h1 className="page-title">Health Calendar</h1>
            <p className="page-subtitle">Track medications, appointments, and health events</p>
          </div>
          <div className="calendar-actions">
            <button className="btn btn-outline" onClick={goToToday}>
              Today
            </button>
            <button className="btn btn-primary" onClick={() => handleAddEventClick(selectedDate || currentDate)}>
              <span>➕</span>
              <span>Add Event</span>
            </button>
          </div>
        </div>

        <div className="calendar-layout">
          <div className="calendar-main">
            <div className="calendar-header">
              <button className="calendar-nav-btn" onClick={previousMonth}>
                ←
              </button>
              <h2 className="calendar-title">
                {monthNames[currentMonth]} {currentYear}
              </h2>
              <button className="calendar-nav-btn" onClick={nextMonth}>
                →
              </button>
            </div>

            <div className="calendar-grid">
              {daysOfWeek.map((day) => (
                <div key={day} className="calendar-day-header">
                  {day}
                </div>
              ))}

              {days.map((dayObj, index) => {
                const dayEvents = getEventsForDate(dayObj.date);
                const isTodayDate = isToday(dayObj.date);

                return (
                  <div
                    key={`${dayObj.date.toISOString()}-${index}`}
                    className={`calendar-day ${!dayObj.isCurrentMonth ? 'other-month' : ''} ${
                      isTodayDate ? 'today' : ''
                    }`}
                    onClick={() => handleDayClick(dayObj.date, dayObj.isCurrentMonth)}
                  >
                    <div className="day-number">{dayObj.day}</div>
                    <div className="day-events">
                      {dayEvents.slice(0, 3).map((event) => (
                        <div
                          key={event.id}
                          className="day-event"
                          style={{ backgroundColor: getEventColor(event.type) }}
                          title={event.title}
                        >
                          <span className="event-icon">{getEventIcon(event.type)}</span>
                          <span className="event-title">{event.title}</span>
                        </div>
                      ))}
                      {dayEvents.length > 3 && (
                        <div className="day-event-more">
                          +{dayEvents.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="calendar-sidebar">
            <div className="sidebar-section">
              <h3 className="sidebar-title">
                <span>📅</span>
                <span>Today's Schedule</span>
              </h3>
              {todayEvents.length === 0 ? (
                <p className="sidebar-empty">No events today</p>
              ) : (
                <div className="events-list">
                  {todayEvents.map((event) => (
                    <div key={event.id} className="event-item">
                      <div className="event-item-icon" style={{ color: getEventColor(event.type) }}>
                        {getEventIcon(event.type)}
                      </div>
                      <div className="event-item-content">
                        <div className="event-item-title">{event.title}</div>
                        <div className="event-item-time">{event.time}</div>
                      </div>
                      <button
                        className={`event-check ${event.completed ? 'completed' : ''}`}
                        onClick={() => toggleEventComplete(event.id)}
                        title={event.completed ? 'Mark incomplete' : 'Mark complete'}
                      >
                        {event.completed ? '✓' : '○'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sidebar-section">
              <h3 className="sidebar-title">
                <span>📆</span>
                <span>Upcoming Events</span>
              </h3>
              <div className="events-list">
                {upcomingEvents.map((event) => (
                  <div key={event.id} className="event-item">
                    <div className="event-item-icon" style={{ color: getEventColor(event.type) }}>
                      {getEventIcon(event.type)}
                    </div>
                    <div className="event-item-content">
                      <div className="event-item-title">{event.title}</div>
                      <div className="event-item-date">
                        {event.date ? new Date(event.date).toLocaleDateString() : ''}
                        {event.time ? ` at ${event.time}` : ''}
                      </div>
                    </div>
                  </div>
                ))}
                {upcomingEvents.length === 0 && (
                  <p className="sidebar-empty">No upcoming events</p>
                )}
              </div>
            </div>

            <div className="sidebar-section">
              <h3 className="sidebar-title">
                <span>🎨</span>
                <span>Event Types</span>
              </h3>
              <div className="legend-list">
                <div className="legend-item">
                  <div className="legend-color" style={{ backgroundColor: '#10B981' }}></div>
                  <span>💊 Medication</span>
                </div>
                <div className="legend-item">
                  <div className="legend-color" style={{ backgroundColor: '#3B82F6' }}></div>
                  <span>👨‍⚕️ Appointment</span>
                </div>
                <div className="legend-item">
                  <div className="legend-color" style={{ backgroundColor: '#F59E0B' }}></div>
                  <span>💉 Vaccination</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {showEventModal && selectedDate && (
          <div className="modal-overlay" onClick={() => setShowEventModal(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">Events for {selectedDate.toLocaleDateString()}</h2>
                <button className="modal-close" onClick={() => setShowEventModal(false)}>
                  ✕
                </button>
              </div>
              <div className="modal-body">
                {selectedDayEvents.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">📅</div>
                    <h3 className="empty-state-title">No events scheduled</h3>
                    <p className="empty-state-description">Add medications, appointments, or other health events</p>
                  </div>
                ) : (
                  <div className="events-list">
                    {selectedDayEvents.map((event) => (
                      <div key={event.id} className="event-item-detailed">
                        <div className="event-item-icon" style={{ color: getEventColor(event.type) }}>
                          {getEventIcon(event.type)}
                        </div>
                        <div className="event-item-content">
                          <div className="event-item-title">{event.title}</div>
                          <div className="event-meta">
                            <span>🕒 {event.time || 'No time set'}</span>
                            <span>
                              <span className="badge" style={{ backgroundColor: event.color || getEventColor(event.type) }}>
                                {getEventLabel(event.type)}
                              </span>
                            </span>
                            {event.location && <span>📍 {event.location}</span>}
                          </div>
                          {event.description && <p className="event-description">{event.description}</p>}
                        </div>
                        <div className="event-actions">
                          <button
                            className={`event-check ${event.completed ? 'completed' : ''}`}
                            onClick={() => toggleEventComplete(event.id)}
                            title={event.completed ? 'Mark incomplete' : 'Mark complete'}
                          >
                            {event.completed ? '✓' : '○'}
                          </button>
                          <button className="event-action-button" onClick={() => handleEditEvent(event)}>
                            ✏️ Edit
                          </button>
                          <button className="event-action-button danger" onClick={() => deleteEvent(event.id)}>
                            🗑 Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button className="btn btn-primary" onClick={() => handleAddEventClick(selectedDate)}>
                  <span>➕</span>
                  <span>Add Event</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {showAddEventForm && newEventForm.date && (
          <div className="modal-overlay" onClick={() => setShowAddEventForm(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">{editingEvent ? 'Edit Event' : 'Add Event'}</h2>
                <button className="modal-close" onClick={() => setShowAddEventForm(false)}>
                  ✕
                </button>
              </div>
              <form onSubmit={handleEventFormSubmit}>
                <div className="modal-body">
                  <div className="input-group">
                    <label className="input-label">Event Title *</label>
                    <input
                      type="text"
                      name="title"
                      value={newEventForm.title}
                      onChange={handleEventFormChange}
                      className="input-field"
                      placeholder="e.g., Doctor Appointment"
                      required
                    />
                  </div>

                  <div className="form-row">
                    <div className="input-group">
                      <label className="input-label">Date</label>
                      <input
                        type="text"
                        value={newEventForm.date ? new Date(newEventForm.date).toLocaleDateString() : ''}
                        className="input-field"
                        disabled
                      />
                    </div>
                    <div className="input-group">
                      <label className="input-label">Time *</label>
                      <input
                        type="time"
                        name="time"
                        value={newEventForm.time}
                        onChange={handleEventFormChange}
                        className="input-field"
                        required
                      />
                    </div>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Event Type *</label>
                    <select
                      name="type"
                      value={newEventForm.type}
                      onChange={handleEventFormChange}
                      className="input-field"
                      required
                    >
                      <option value="appointment">👨‍⚕️ Appointment</option>
                      <option value="medication">💊 Medication</option>
                      <option value="vaccination">💉 Vaccination</option>
                      <option value="other">📅 Other</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label className="input-label">Description</label>
                    <textarea
                      name="description"
                      value={newEventForm.description}
                      onChange={handleEventFormChange}
                      className="input-field"
                      rows="3"
                      placeholder="Add any details about this event"
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline" onClick={() => setShowAddEventForm(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {editingEvent ? 'Update' : 'Add'} Event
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

export default Calendar;
