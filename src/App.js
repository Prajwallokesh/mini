import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import './App.css';

// Components
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import Profiles from './pages/Profiles';
import Reports from './pages/Reports';
import Medications from './pages/Medications';
import Calendar from './pages/Calendar';
import Emergency from './pages/Emergency';
import Notifications from './pages/Notifications';
import HealthAIPage from './pages/HealthAIPage';
import MedicalRecords from './pages/MedicalRecords';
import Appointments from './pages/Appointments';
import Visits from './pages/Visits';
import SOSButton from './components/SOSButton';
import { authService } from './services/authService';
import { connectRealtime, disconnectRealtime, medicationsAPI, appointmentsAPI, calendarAPI, notificationsAPI } from './services/api';

const AppContent = ({ isAuthenticated, currentUser, handleLogin, handleLogout, handleSignup, profiles, setProfiles }) => {
  const location = useLocation();
  const isHealthAIPage = location.pathname === '/health-ai';

  return (
    <div className="App">
      {isAuthenticated && <Navbar user={currentUser} onLogout={handleLogout} />}
      
      <Routes>
        <Route 
          path="/login" 
          element={
            isAuthenticated ? 
            <Navigate to="/dashboard" /> : 
            <Login onLogin={handleLogin} />
          } 
        />
        <Route 
          path="/signup" 
          element={
            isAuthenticated ? 
            <Navigate to="/dashboard" /> : 
            <Signup onSignup={handleSignup} />
          } 
        />
        <Route 
          path="/forgot-password" 
          element={
            isAuthenticated ? 
            <Navigate to="/dashboard" /> : 
            <ForgotPassword />
          } 
        />
        <Route 
          path="/dashboard" 
          element={
            isAuthenticated ? 
            <Dashboard user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/profiles" 
          element={
            isAuthenticated ? 
            <Profiles user={currentUser} profiles={profiles} setProfiles={setProfiles} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/reports" 
          element={
            isAuthenticated ? 
            <Reports user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/medications" 
          element={
            isAuthenticated ? 
            <Medications user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/calendar" 
          element={
            isAuthenticated ? 
            <Calendar user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/emergency" 
          element={
            isAuthenticated ? 
            <Emergency user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/notifications" 
          element={
            isAuthenticated ? 
            <Notifications user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/health-ai" 
          element={
            isAuthenticated ? 
            <HealthAIPage user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/medical-records" 
          element={
            isAuthenticated ? 
            <MedicalRecords user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/appointments" 
          element={
            isAuthenticated ? 
            <Appointments user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/visits" 
          element={
            isAuthenticated ? 
            <Visits user={currentUser} /> : 
            <Navigate to="/login" />
          } 
        />
        <Route 
          path="/" 
          element={<Navigate to={isAuthenticated ? "/dashboard" : "/login"} />} 
        />
      </Routes>

      {isAuthenticated && !isHealthAIPage && (
        <SOSButton />
      )}
    </div>
  );
};

const ReminderHub = ({ isAuthenticated }) => {
  const timersRef = useRef(new Map());
  const medicationsRef = useRef([]);
  const appointmentsRef = useRef([]);
  const calendarRef = useRef([]);
  const audioRef = useRef(null);
  const syncingRef = useRef(false);

  const ensureNotificationPermission = useCallback(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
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

  const playTone = useCallback((frequency = 880) => {
    try {
      if (typeof window === 'undefined') {
        return;
      }
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) {
        return;
      }
      if (!audioRef.current) {
        audioRef.current = new AudioCtor();
      }
      const ctx = audioRef.current;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1);
      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 1.05);
    } catch (err) {
      console.warn('Reminder tone failed:', err);
    }
  }, []);

  const dispatchReminder = useCallback(async ({ type, title, description, priority = 'high' }) => {
    const payload = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      type,
      title,
      description,
    };
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('reminder:trigger', { detail: payload }));
    }
    showBrowserNotification(title, description);
    if (type === 'appointments') {
      playTone(660);
    } else if (type === 'calendar') {
      playTone(520);
    } else {
      playTone(880);
    }
    try {
      await notificationsAPI.create({
        type,
        title,
        description,
        priority,
      });
    } catch (err) {
      console.warn('Reminder notification creation failed:', err);
    }
  }, [playTone, showBrowserNotification]);

  const setTimer = useCallback((key, timestamp, type, handler) => {
    const delay = timestamp - Date.now();
    if (delay <= 0) {
      handler();
      return;
    }
    const existing = timersRef.current.get(key);
    if (existing && existing.nextTrigger === timestamp) {
      return;
    }
    if (existing) {
      window.clearTimeout(existing.timerId);
    }
    const timerId = window.setTimeout(() => {
      timersRef.current.delete(key);
      handler();
    }, delay);
    timersRef.current.set(key, { timerId, nextTrigger: timestamp, type });
  }, []);

  const normalizeDate = useCallback((value) => {
    if (!value) {
      return '';
    }
    return value.toString().slice(0, 10);
  }, []);

  const normalizeTime = useCallback((value) => {
    if (!value) {
      return '';
    }
    const text = value.toString();
    if (text.length >= 5) {
      return text.slice(0, 5);
    }
    return text;
  }, []);

  const mapApiMedicationToState = useCallback((med) => {
    if (!med) {
      return null;
    }
    const times = Array.isArray(med.times)
      ? med.times
          .map((entry) => (typeof entry === 'string' ? entry : entry?.time))
          .filter(Boolean)
          .map((timeValue) => normalizeTime(timeValue))
      : [];
    return {
      id: med.id,
      name: med.name || '',
      active: med.active !== undefined ? med.active : true,
      startDate: med.start_date ? normalizeDate(med.start_date) : normalizeDate(med.startDate),
      endDate: med.end_date ? normalizeDate(med.end_date) : normalizeDate(med.endDate),
      times,
    };
  }, [normalizeDate, normalizeTime]);

  const computeNextMedicationTrigger = useCallback((med, timeStr) => {
    if (!med || !timeStr) {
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
    const buildBoundary = (value) => {
      if (!value) {
        return null;
      }
      const base = new Date(value);
      if (Number.isNaN(base.getTime())) {
        return null;
      }
      const result = new Date(base);
      result.setHours(hours, minutes, 0, 0);
      return result;
    };
    const startBoundary = buildBoundary(med.startDate);
    const endBoundary = buildBoundary(med.endDate);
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

  const scheduleMedicationTime = useCallback((med, timeStr) => {
    if (!med || !med.id) {
      return;
    }
    const key = `med-${med.id}-${timeStr}`;
    const target = computeNextMedicationTrigger(med, timeStr);
    if (!target) {
      const existing = timersRef.current.get(key);
      if (existing) {
        window.clearTimeout(existing.timerId);
        timersRef.current.delete(key);
      }
      return;
    }
    setTimer(key, target.getTime(), 'medication', async () => {
      const latest = medicationsRef.current.find((item) => item.id === med.id) || med;
      if (latest.active === false) {
        return;
      }
      const name = latest.name || 'Medication';
      const title = 'Medication Reminder';
      const description = `Time to take ${name} at ${timeStr}.`;
      await dispatchReminder({ type: 'medications', title, description, priority: 'high' });
      scheduleMedicationTime(latest, timeStr);
    });
  }, [computeNextMedicationTrigger, dispatchReminder, setTimer]);

  const scheduleMedications = useCallback((medList) => {
    medicationsRef.current = medList.filter(Boolean);
    const activeKeys = new Set();
    medicationsRef.current.forEach((med) => {
      if (!med.id || med.active === false) {
        return;
      }
      const times = Array.isArray(med.times) ? med.times.filter(Boolean) : [];
      times.forEach((timeStr) => {
        const normalized = normalizeTime(timeStr);
        const key = `med-${med.id}-${normalized}`;
        activeKeys.add(key);
        scheduleMedicationTime(med, normalized);
      });
    });
    timersRef.current.forEach((value, key) => {
      if (value.type === 'medication' && !activeKeys.has(key)) {
        window.clearTimeout(value.timerId);
        timersRef.current.delete(key);
      }
    });
  }, [normalizeTime, scheduleMedicationTime]);

  const mapApiAppointmentToState = useCallback((apt) => {
    if (!apt) {
      return null;
    }
    return {
      id: apt.id,
      doctor: apt.doctor || '',
      date: normalizeDate(apt.date),
      time: normalizeTime(apt.time),
      status: apt.status || 'scheduled',
    };
  }, [normalizeDate, normalizeTime]);

  const computeAppointmentTrigger = useCallback((apt) => {
    if (!apt || !apt.date || !apt.time) {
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

  const scheduleAppointment = useCallback((apt) => {
    if (!apt || !apt.id) {
      return;
    }
    const baseTarget = computeAppointmentTrigger(apt);
    if (!baseTarget) {
      // Clear all existing timers for this appointment
      const existingKeys = Array.from(timersRef.current.keys()).filter(key => key.startsWith(`apt-${apt.id}-`));
      existingKeys.forEach(key => {
        const existing = timersRef.current.get(key);
        if (existing) {
          window.clearTimeout(existing.timerId);
          timersRef.current.delete(key);
        }
      });
      return;
    }

    // Schedule reminders at different intervals
    const reminderIntervals = [
      { minutes: 60, label: '1 hour' },
      { minutes: 15, label: '15 minutes' },
      { minutes: 0, label: 'now' }
    ];

    reminderIntervals.forEach(({ minutes, label }) => {
      const reminderTime = new Date(baseTarget.getTime() - (minutes * 60 * 1000));
      if (reminderTime <= new Date()) {
        return; // Skip past reminders
      }

      const key = `apt-${apt.id}-${minutes}`;
      const existing = timersRef.current.get(key);
      if (existing && existing.nextTrigger === reminderTime.getTime()) {
        return; // Already scheduled
      }

      if (existing) {
        window.clearTimeout(existing.timerId);
      }

      setTimer(key, reminderTime.getTime(), 'appointment', async () => {
        const latest = appointmentsRef.current.find((item) => item.id === apt.id) || apt;
        if (latest.status && latest.status !== 'scheduled') {
          return; // Skip if appointment is no longer scheduled
        }

        const doctor = latest.doctor || 'your provider';
        const timeText = latest.time || baseTarget.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateText = latest.date || baseTarget.toISOString().slice(0, 10);

        let title, description;
        if (minutes === 0) {
          title = 'Appointment Reminder';
          description = `Appointment with ${doctor} at ${timeText} on ${dateText}.`;
        } else {
          title = 'Upcoming Appointment Reminder';
          description = `Appointment with ${doctor} in ${label} at ${timeText} on ${dateText}.`;
        }

        await dispatchReminder({ type: 'appointments', title, description, priority: 'high' });

        // Reschedule the reminder if it's not the final one
        if (minutes > 0) {
          scheduleAppointment(latest);
        }
      });
    });
  }, [computeAppointmentTrigger, dispatchReminder, setTimer]);

  const scheduleAppointments = useCallback((aptList) => {
    appointmentsRef.current = aptList.filter(Boolean);
    const activeKeys = new Set();
    appointmentsRef.current.forEach((apt) => {
      if (!apt.id) {
        return;
      }
      // Add all possible reminder keys for this appointment
      activeKeys.add(`apt-${apt.id}-60`); // 1 hour before
      activeKeys.add(`apt-${apt.id}-15`); // 15 minutes before
      activeKeys.add(`apt-${apt.id}-0`);  // at appointment time
      scheduleAppointment(apt);
    });
    timersRef.current.forEach((value, key) => {
      if (value.type === 'appointment' && !activeKeys.has(key)) {
        window.clearTimeout(value.timerId);
        timersRef.current.delete(key);
      }
    });
  }, [scheduleAppointment]);

  const mapApiCalendarEventToState = useCallback((event) => {
    if (!event) {
      return null;
    }
    return {
      id: event.id,
      title: event.title || '',
      date: normalizeDate(event.date),
      time: normalizeTime(event.time),
      type: event.type || 'other',
    };
  }, [normalizeDate, normalizeTime]);

  const computeCalendarTrigger = useCallback((event) => {
    if (!event || !event.date) {
      return null;
    }
    const baseTime = event.time ? event.time : '09:00';
    const target = new Date(`${event.date}T${normalizeTime(baseTime) || '09:00'}`);
    if (Number.isNaN(target.getTime()) || target <= new Date()) {
      return null;
    }
    return target;
  }, [normalizeTime]);

  const scheduleCalendarEvent = useCallback((event) => {
    if (!event || !event.id) {
      return [];
    }
    const baseKey = `cal-${event.id}`;
    const clearTimerByKey = (key) => {
      const existing = timersRef.current.get(key);
      if (existing) {
        window.clearTimeout(existing.timerId);
        timersRef.current.delete(key);
      }
    };
    const target = computeCalendarTrigger(event);
    if (!target) {
      const relatedKeys = Array.from(timersRef.current.keys()).filter((key) => key === baseKey || key.startsWith(`${baseKey}-`));
      relatedKeys.forEach((key) => clearTimerByKey(key));
      return [];
    }
    clearTimerByKey(baseKey);
    const activeKeys = [];
    const normalizedType = (event.type || '').toLowerCase();
    const resolveLatest = () => calendarRef.current.find((item) => item.id === event.id) || event;
    if (normalizedType === 'appointment') {
      const reminderIntervals = [
        { minutes: 60, label: '1 hour' },
        { minutes: 15, label: '15 minutes' },
        { minutes: 0, label: 'now' },
      ];
      reminderIntervals.forEach(({ minutes, label }) => {
        const reminderTime = new Date(target.getTime() - minutes * 60000);
        const key = `${baseKey}-${minutes}`;
        if (reminderTime.getTime() <= Date.now()) {
          clearTimerByKey(key);
          return;
        }
        activeKeys.push(key);
        setTimer(key, reminderTime.getTime(), 'calendar', async () => {
          const latest = resolveLatest();
          const titleBase = latest.title || 'Appointment';
          const timeText =
            normalizeTime(latest.time) || target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const dateText = latest.date || target.toISOString().slice(0, 10);
          const title = minutes === 0 ? 'Appointment Reminder' : 'Upcoming Appointment Reminder';
          const description =
            minutes === 0
              ? `${titleBase} at ${timeText} on ${dateText}.`
              : `${titleBase} in ${label} at ${timeText} on ${dateText}.`;
          await dispatchReminder({ type: 'appointments', title, description, priority: 'high' });
        });
      });
    } else {
      const key = `${baseKey}-event`;
      activeKeys.push(key);
      setTimer(key, target.getTime(), 'calendar', async () => {
        const latest = resolveLatest();
        const title = latest.title || 'Calendar Reminder';
        const timeText =
          normalizeTime(latest.time) || target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateText = latest.date || target.toISOString().slice(0, 10);
        const reminderType = normalizedType === 'medication' ? 'medications' : 'calendar';
        const priority = normalizedType === 'medication' ? 'high' : 'medium';
        const description = `${title} at ${timeText} on ${dateText}.`;
        await dispatchReminder({ type: reminderType, title, description, priority });
      });
    }
    return activeKeys;
  }, [computeCalendarTrigger, dispatchReminder, normalizeTime, setTimer]);

  const scheduleCalendarEvents = useCallback((eventList) => {
    calendarRef.current = eventList.filter(Boolean);
    const activeKeys = new Set();
    calendarRef.current.forEach((event) => {
      if (!event.id) {
        return;
      }
      const keys = scheduleCalendarEvent(event);
      if (Array.isArray(keys)) {
        keys.forEach((key) => activeKeys.add(key));
      }
    });
    timersRef.current.forEach((value, key) => {
      if (value.type === 'calendar' && !activeKeys.has(key)) {
        window.clearTimeout(value.timerId);
        timersRef.current.delete(key);
      }
    });
  }, [scheduleCalendarEvent]);

  const syncReminders = useCallback(async () => {
    if (syncingRef.current) {
      return;
    }
    syncingRef.current = true;
    try {
      const [medicationsResult, appointmentsResult, calendarResult] = await Promise.allSettled([
        medicationsAPI.getAll(),
        appointmentsAPI.getAll(),
        calendarAPI.getAll(),
      ]);
      if (medicationsResult.status === 'fulfilled') {
        const medsRaw = Array.isArray(medicationsResult.value.data?.data) ? medicationsResult.value.data.data : [];
        const mappedMeds = medsRaw.map((med) => mapApiMedicationToState(med)).filter(Boolean);
        scheduleMedications(mappedMeds);
      }
      if (appointmentsResult.status === 'fulfilled') {
        const aptsRaw = Array.isArray(appointmentsResult.value.data?.data) ? appointmentsResult.value.data.data : [];
        const mappedApts = aptsRaw.map((apt) => mapApiAppointmentToState(apt)).filter(Boolean);
        scheduleAppointments(mappedApts);
      }
      if (calendarResult.status === 'fulfilled') {
        const eventsRaw = Array.isArray(calendarResult.value.data?.data) ? calendarResult.value.data.data : [];
        const mappedEvents = eventsRaw.map((event) => mapApiCalendarEventToState(event)).filter(Boolean);
        scheduleCalendarEvents(mappedEvents);
      }
    } catch (err) {
      console.error('Reminder sync failed:', err);
    } finally {
      syncingRef.current = false;
    }
  }, [mapApiAppointmentToState, mapApiCalendarEventToState, mapApiMedicationToState, scheduleAppointments, scheduleCalendarEvents, scheduleMedications]);

  useEffect(() => {
    const timersMap = timersRef.current;
    if (!isAuthenticated) {
      timersMap.forEach((value) => {
        window.clearTimeout(value.timerId);
      });
      timersMap.clear();
      medicationsRef.current = [];
      appointmentsRef.current = [];
      calendarRef.current = [];
      if (typeof window !== 'undefined' && window.__HEALTHVAULT_REMINDER_HUB__) {
        delete window.__HEALTHVAULT_REMINDER_HUB__;
      }
      return;
    }
    if (typeof window !== 'undefined') {
      window.__HEALTHVAULT_REMINDER_HUB__ = true;
    }
    ensureNotificationPermission();
    let cancelled = false;
    const run = async () => {
      if (cancelled) {
        return;
      }
      await syncReminders();
    };
    run();
    const intervalId = window.setInterval(run, 300000);
    const handleRefresh = () => {
      if (cancelled) {
        return;
      }
      run();
    };
    window.addEventListener('reminders:refresh', handleRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener('reminders:refresh', handleRefresh);
      window.clearInterval(intervalId);
      timersMap.forEach((value) => {
        window.clearTimeout(value.timerId);
      });
      timersMap.clear();
      medicationsRef.current = [];
      appointmentsRef.current = [];
      calendarRef.current = [];
      if (typeof window !== 'undefined' && window.__HEALTHVAULT_REMINDER_HUB__) {
        delete window.__HEALTHVAULT_REMINDER_HUB__;
      }
    };
  }, [ensureNotificationPermission, isAuthenticated, syncReminders]);

  return null;
};

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const socketRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    const user = localStorage.getItem('currentUser');
    const storedProfiles = localStorage.getItem('profiles');
    
    if (token && user) {
      try {
        setCurrentUser(JSON.parse(user));
        setIsAuthenticated(true);
      } catch (error) {
        console.error('Failed to parse user data:', error);
        handleLogout();
      }
    }
    
    if (storedProfiles) {
      try {
        setProfiles(JSON.parse(storedProfiles));
      } catch (error) {
        console.error('Failed to parse profiles:', error);
      }
    }
    
    setIsLoading(false);
  }, []);

  useEffect(() => {
    const handleUserUpdated = (event) => {
      const detail = event?.detail;
      if (detail && typeof detail === 'object') {
        setCurrentUser(detail);
        try {
          localStorage.setItem('currentUser', JSON.stringify(detail));
        } catch (storageError) {
          console.error('Failed to persist updated user:', storageError);
        }
        return;
      }
      const storedUser = localStorage.getItem('currentUser');
      if (!storedUser) return;
      try {
        setCurrentUser(JSON.parse(storedUser));
      } catch (parseError) {
        console.error('Failed to parse stored user:', parseError);
      }
    };

    window.addEventListener('currentUserUpdated', handleUserUpdated);
    return () => window.removeEventListener('currentUserUpdated', handleUserUpdated);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      if (socketRef.current) {
        const existingSocket = socketRef.current;
        existingSocket.off('notifications:ready');
        existingSocket.off('notification:new');
        existingSocket.off('notification:update');
        existingSocket.off('notification:delete');
        existingSocket.off('notification:mark-all-read');
        disconnectRealtime();
        socketRef.current = null;
      }
      return;
    }
    const socket = connectRealtime();
    if (!socket) {
      return;
    }
    socketRef.current = socket;
    const createDispatcher = (name) => (payload) => {
      window.dispatchEvent(new CustomEvent(name, { detail: payload }));
    };
    const handleReady = createDispatcher('realtime:notifications:ready');
    const handleNew = createDispatcher('realtime:notification:new');
    const handleUpdate = createDispatcher('realtime:notification:update');
    const handleDelete = createDispatcher('realtime:notification:delete');
    const handleMarkAll = createDispatcher('realtime:notification:mark-all');
    socket.on('notifications:ready', handleReady);
    socket.on('notification:new', handleNew);
    socket.on('notification:update', handleUpdate);
    socket.on('notification:delete', handleDelete);
    socket.on('notification:mark-all-read', handleMarkAll);
    return () => {
      socket.off('notifications:ready', handleReady);
      socket.off('notification:new', handleNew);
      socket.off('notification:update', handleUpdate);
      socket.off('notification:delete', handleDelete);
      socket.off('notification:mark-all-read', handleMarkAll);
      if (socketRef.current === socket) {
        disconnectRealtime();
        socketRef.current = null;
      }
    };
  }, [isAuthenticated]);

  const handleLogin = (user) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    authService.logout();
    disconnectRealtime();
    socketRef.current = null;
    setCurrentUser(null);
    setIsAuthenticated(false);
    setProfiles([]);
  };

  const handleSignup = (user) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
  };

  if (isLoading) {
    return (
      <div className="App" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <Router>
      <ReminderHub isAuthenticated={isAuthenticated} />
      <AppContent 
        isAuthenticated={isAuthenticated} 
        currentUser={currentUser} 
        handleLogin={handleLogin} 
        handleLogout={handleLogout}
        handleSignup={handleSignup}
        profiles={profiles}
        setProfiles={setProfiles}
      />
    </Router>
  );
}

export default App;