import axios from 'axios';
import { io } from 'socket.io-client';

// Backend API base URL
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const REALTIME_BASE_URL = API_BASE_URL.endsWith('/api') ? API_BASE_URL.slice(0, -4) : API_BASE_URL;

let socketInstance = null;
let socketToken = null;

const buildRealtimeConnection = (token) => {
  if (!token) {
    return null;
  }
  if (socketInstance) {
    if (socketToken !== token) {
      socketToken = token;
      socketInstance.auth = { token };
      if (socketInstance.disconnected) {
        socketInstance.connect();
      }
    }
    return socketInstance;
  }
  socketToken = token;
  socketInstance = io(REALTIME_BASE_URL, {
    transports: ['websocket', 'polling'],
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
  });
  socketInstance.on('reconnect_attempt', () => {
    socketInstance.auth = { token: socketToken };
  });
  socketInstance.on('connect_error', (error) => {
    if (error?.message === 'Unauthorized') {
      socketInstance.disconnect();
    }
  });
  return socketInstance;
};

export const connectRealtime = (token) => {
  const resolvedToken = token || localStorage.getItem('authToken');
  return buildRealtimeConnection(resolvedToken);
};

export const getRealtimeSocket = () => socketInstance;

export const disconnectRealtime = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    socketToken = null;
  }
};

// Create axios instance
const apiClient = axios.create({
  baseURL: API_BASE_URL,
});

const HEALTHAI_BASE_URL = process.env.REACT_APP_HEALTHAI_API_URL || 'http://localhost:4000/api';

const healthAiClient = axios.create({
  baseURL: HEALTHAI_BASE_URL,
});

// Add JWT token to every request
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

healthAiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle response errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - logout user
      localStorage.removeItem('authToken');
      localStorage.removeItem('currentUser');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

healthAiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error)
);

// ==================== AUTH ENDPOINTS ====================
export const authAPI = {
  // User Registration
  register: (userData) =>
    apiClient.post('/auth/register', userData),

  // User Login
  login: (email, password) =>
    apiClient.post('/auth/login', { email, password }),

  // Verify Token
  verifyToken: () =>
    apiClient.get('/auth/verify'),

  // Refresh Token
  refreshToken: (token) =>
    apiClient.post('/auth/refresh', { token }),

  // Request Password Reset
  requestPasswordReset: (email) =>
    apiClient.post('/auth/forgot-password', { email }),

  // Reset Password
  resetPassword: (token, password) =>
    apiClient.post('/auth/reset-password', { token, password }),
};

// ==================== USER ENDPOINTS ====================
export const usersAPI = {
  // Get Current User Profile
  getCurrentProfile: () =>
    apiClient.get('/users/profile'),

  // Update User Profile
  updateProfile: (userData) =>
    apiClient.put('/users/profile', userData),

  // Get User Medical Records
  getMedicalRecords: () =>
    apiClient.get('/users/medical-records'),

  // Update Medical Records
  updateMedicalRecords: (records) =>
    apiClient.put('/users/medical-records', records),

  // Get All Users (admin)
  getAllUsers: () =>
    apiClient.get('/users'),

  // Get User by ID
  getUserById: (userId) =>
    apiClient.get(`/users/${userId}`),

  // Delete User
  deleteUser: (userId) =>
    apiClient.delete(`/users/${userId}`),
};

// ==================== MEDICATIONS ENDPOINTS ====================
export const medicationsAPI = {
  // Get All Medications
  getAll: () =>
    apiClient.get('/medications'),

  // Get Medication by ID
  getById: (medicationId) =>
    apiClient.get(`/medications/${medicationId}`),

  // Create New Medication
  create: (medicationData) =>
    apiClient.post('/medications', medicationData),

  // Update Medication
  update: (medicationId, medicationData) =>
    apiClient.put(`/medications/${medicationId}`, medicationData),

  // Delete Medication
  delete: (medicationId) =>
    apiClient.delete(`/medications/${medicationId}`),

  // Get Medication by Date Range
  getByDateRange: (startDate, endDate) =>
    apiClient.get('/medications/date-range', {
      params: { startDate, endDate },
    }),

  // Mark Medication as Taken
  markAsTaken: (medicationId, takenAt) =>
    apiClient.post(`/medications/${medicationId}/taken`, { takenAt }),

  // Get Medication Schedule
  getSchedule: () =>
    apiClient.get('/medications/schedule'),
};

// ==================== APPOINTMENTS ENDPOINTS ====================
export const appointmentsAPI = {
  // Get All Appointments
  getAll: () =>
    apiClient.get('/appointments'),

  // Get Appointment by ID
  getById: (appointmentId) =>
    apiClient.get(`/appointments/${appointmentId}`),

  // Create New Appointment
  create: (appointmentData) =>
    apiClient.post('/appointments', appointmentData),

  // Update Appointment
  update: (appointmentId, appointmentData) =>
    apiClient.put(`/appointments/${appointmentId}`, appointmentData),

  // Delete Appointment
  delete: (appointmentId) =>
    apiClient.delete(`/appointments/${appointmentId}`),

  // Get Upcoming Appointments
  getUpcoming: () =>
    apiClient.get('/appointments/upcoming'),

  // Get Appointments by Date
  getByDate: (date) =>
    apiClient.get('/appointments/by-date', { params: { date } }),

  // Confirm Appointment
  confirmAppointment: (appointmentId) =>
    apiClient.post(`/appointments/${appointmentId}/confirm`),

  // Cancel Appointment
  cancelAppointment: (appointmentId, reason) =>
    apiClient.post(`/appointments/${appointmentId}/cancel`, { reason }),
};

// ==================== REPORTS ENDPOINTS ====================
export const reportsAPI = {
  // Get All Reports
  getAll: () =>
    apiClient.get('/reports'),

  // Get Report by ID
  getById: (reportId) =>
    apiClient.get(`/reports/${reportId}`),

  // Upload Report (FormData)
  create: (formData) =>
    apiClient.post('/reports', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  // Update Report Metadata
  update: (reportId, reportData) =>
    apiClient.put(`/reports/${reportId}`, reportData),

  // Delete Report
  delete: (reportId) =>
    apiClient.delete(`/reports/${reportId}`),

  // Download Report
  download: (reportId) =>
    apiClient.get(`/reports/${reportId}/download`, {
      responseType: 'blob',
    }),

  // Get Reports by Type
  getByType: (type) =>
    apiClient.get('/reports', { params: { type } }),

  // Get Recent Reports
  getRecent: (limit = 10) =>
    apiClient.get('/reports/recent', { params: { limit } }),

  // Search Reports
  search: (query) =>
    apiClient.get('/reports/search', { params: { q: query } }),
};

// ==================== VISITS ENDPOINTS ====================
export const visitsAPI = {
  // Get All Visits
  getAll: () =>
    apiClient.get('/visits'),

  // Get Visit by ID
  getById: (visitId) =>
    apiClient.get(`/visits/${visitId}`),

  // Create New Visit
  create: (visitData) =>
    apiClient.post('/visits', visitData),

  // Update Visit
  update: (visitId, visitData) =>
    apiClient.put(`/visits/${visitId}`, visitData),

  // Delete Visit
  delete: (visitId) =>
    apiClient.delete(`/visits/${visitId}`),

  // Get Recent Visits
  getRecent: (limit = 10) =>
    apiClient.get('/visits/recent', { params: { limit } }),

  // Get Visits by Date Range
  getByDateRange: (startDate, endDate) =>
    apiClient.get('/visits/date-range', {
      params: { startDate, endDate },
    }),

  // Get Visits by Doctor
  getByDoctor: (doctorName) =>
    apiClient.get('/visits/by-doctor', { params: { doctor: doctorName } }),
};

// ==================== EMERGENCY CONTACTS ENDPOINTS ====================
export const emergencyAPI = {
  // Get All Emergency Contacts
  getAll: () =>
    apiClient.get('/emergency-contacts'),

  // Get Emergency Contact by ID
  getById: (contactId) =>
    apiClient.get(`/emergency-contacts/${contactId}`),

  // Create New Emergency Contact
  create: (contactData) =>
    apiClient.post('/emergency-contacts', contactData),

  // Update Emergency Contact
  update: (contactId, contactData) =>
    apiClient.put(`/emergency-contacts/${contactId}`, contactData),

  // Delete Emergency Contact
  delete: (contactId) =>
    apiClient.delete(`/emergency-contacts/${contactId}`),

  // Notify Emergency Contact
  notify: (contactId, message) =>
    apiClient.post(`/emergency-contacts/${contactId}/notify`, { message }),

  // Get Primary Emergency Contact
  getPrimary: () =>
    apiClient.get('/emergency-contacts/primary'),

  // Send Alert to All Contacts
  sendAlertToAll: (message) =>
    apiClient.post('/emergency-contacts/send-alert', { message }),

  // Trigger SOS Emergency
  triggerSOS: (sosData) =>
    apiClient.post('/emergency-contacts/sos', sosData),
};

// ==================== PROFILES (Family Members) ENDPOINTS ====================
export const profilesAPI = {
  // Get All Family Profiles
  getAll: () =>
    apiClient.get('/profiles'),

  // Get Profile by ID
  getById: (profileId) =>
    apiClient.get(`/profiles/${profileId}`),

  // Create New Family Profile
  create: (profileData) =>
    apiClient.post('/profiles', profileData),

  // Update Family Profile
  update: (profileId, profileData) =>
    apiClient.put(`/profiles/${profileId}`, profileData),

  // Delete Family Profile
  delete: (profileId) =>
    apiClient.delete(`/profiles/${profileId}`),

  // Add Family Member
  addFamilyMember: (memberData) =>
    apiClient.post('/profiles/add-member', memberData),

  // Remove Family Member
  removeFamilyMember: (memberId) =>
    apiClient.delete(`/profiles/members/${memberId}`),

  // Get Family Members
  getFamilyMembers: () =>
    apiClient.get('/profiles/family-members'),

  // Share Medical Records with Family
  shareRecords: (profileId, recordIds) =>
    apiClient.post(`/profiles/${profileId}/share-records`, { recordIds }),
};

// ==================== CALENDAR ENDPOINTS ====================
export const calendarAPI = {
  getAll: (params = {}) =>
    apiClient.get('/calendar', { params }),

  getById: (eventId) =>
    apiClient.get(`/calendar/${eventId}`),

  create: (eventData) =>
    apiClient.post('/calendar', eventData),

  update: (eventId, eventData) =>
    apiClient.put(`/calendar/${eventId}`, eventData),

  delete: (eventId) =>
    apiClient.delete(`/calendar/${eventId}`),

  getByDate: (date) =>
    apiClient.get(`/calendar/date/${date}`),

  getByMonth: (month, year) =>
    apiClient.get(`/calendar/month/${year}/${month}`),
};

// ==================== HEALTH AI ENDPOINTS ====================
export const healthAIAPI = {
  chat: (payload) =>
    healthAiClient.post('/chat', payload),

  uploadReport: (formData) =>
    healthAiClient.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

// ==================== NOTIFICATIONS ENDPOINTS ====================
export const notificationsAPI = {
  // Get All Notifications
  getAll: () =>
    apiClient.get('/notifications'),

  // Get Notification by ID
  getById: (notificationId) =>
    apiClient.get(`/notifications/${notificationId}`),

  // Create New Notification
  create: (notificationData) =>
    apiClient.post('/notifications', notificationData),

  // Update Notification
  update: (notificationId, notificationData) =>
    apiClient.put(`/notifications/${notificationId}`, notificationData),

  // Mark Notification as Read
  markAsRead: (notificationId) =>
    apiClient.put(`/notifications/${notificationId}/read`),

  // Mark All as Read
  markAllAsRead: () =>
    apiClient.post('/notifications/mark-all-read'),

  // Delete Notification
  delete: (notificationId) =>
    apiClient.delete(`/notifications/${notificationId}`),

  // Get Unread Count
  getUnreadCount: () =>
    apiClient.get('/notifications/unread-count'),

  // Get Notifications by Type
  getByType: (type) =>
    apiClient.get('/notifications/by-type', { params: { type } }),

  // Subscribe to Notifications
  subscribe: (subscriptionData) =>
    apiClient.post('/notifications/subscribe', subscriptionData),

  // Send Notification
  send: (recipientId, notificationData) =>
    apiClient.post(`/notifications/send/${recipientId}`, notificationData),
};

// ==================== HEALTH CHECK ====================
export const healthAPI = {
  // Check Backend Health
  check: () =>
    apiClient.get('/health'),
};

export default apiClient;