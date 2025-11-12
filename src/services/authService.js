import { authAPI, usersAPI } from './api';

// ==================== AUTHENTICATION HELPER FUNCTIONS ====================

export const authService = {
  // ========== LOGIN ==========
  async login(email, password) {
    try {
      const response = await authAPI.login(email, password);
      // Backend returns data nested under 'data' property
      const { token, user } = response.data.data;

      // Store token and user data
      localStorage.setItem('authToken', token);
      localStorage.setItem('currentUser', JSON.stringify(user));

      return {
        success: true,
        user,
        token,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Login failed',
      };
    }
  },

  // ========== REGISTER ==========
  async register(name, email, password) {
    try {
      const response = await authAPI.register({
        name,
        email,
        password,
      });

      // Backend returns data nested under 'data' property
      const { token, user } = response.data.data;

      // Store token and user data
      localStorage.setItem('authToken', token);
      localStorage.setItem('currentUser', JSON.stringify(user));

      return {
        success: true,
        user,
        token,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Registration failed',
      };
    }
  },

  // ========== REQUEST PASSWORD RESET ==========
  async requestPasswordReset(email) {
    try {
      await authAPI.requestPasswordReset(email);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Failed to send reset link',
      };
    }
  },

  // ========== RESET PASSWORD ==========
  async resetPassword(token, password) {
    try {
      await authAPI.resetPassword(token, password);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Failed to reset password',
      };
    }
  },

  // ========== LOGOUT ==========
  logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    return { success: true };
  },

  // ========== GET CURRENT USER ==========
  getCurrentUser() {
    const user = localStorage.getItem('currentUser');
    return user ? JSON.parse(user) : null;
  },

  // ========== GET AUTH TOKEN ==========
  getToken() {
    return localStorage.getItem('authToken');
  },

  // ========== CHECK IF AUTHENTICATED ==========
  isAuthenticated() {
    return !!localStorage.getItem('authToken') && !!localStorage.getItem('currentUser');
  },

  // ========== VERIFY TOKEN ==========
  async verifyToken() {
    try {
      const response = await authAPI.verifyToken();
      return response.data.valid;
    } catch (error) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('currentUser');
      return false;
    }
  },

  // ========== UPDATE PROFILE ==========
  async updateProfile(userData) {
    try {
      const response = await usersAPI.updateProfile(userData);
      const updatedUser = response.data.user;

      // Update stored user data
      localStorage.setItem('currentUser', JSON.stringify(updatedUser));

      return {
        success: true,
        user: updatedUser,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Update failed',
      };
    }
  },

  // ========== GET PROFILE ==========
  async getProfile() {
    try {
      const response = await usersAPI.getCurrentProfile();
      return {
        success: true,
        user: response.data.user,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Failed to fetch profile',
      };
    }
  },

  // ========== GET MEDICAL RECORDS ==========
  async getMedicalRecords() {
    try {
      const response = await usersAPI.getMedicalRecords();
      return {
        success: true,
        records: response.data.records,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Failed to fetch medical records',
      };
    }
  },

  // ========== UPDATE MEDICAL RECORDS ==========
  async updateMedicalRecords(records) {
    try {
      const response = await usersAPI.updateMedicalRecords(records);
      return {
        success: true,
        records: response.data.records,
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Failed to update medical records',
      };
    }
  },

  // ========== HELPER: HANDLE ERROR RESPONSE ==========
  getErrorMessage(error) {
    if (error.response?.data?.message) {
      return error.response.data.message;
    }
    if (error.response?.data?.error) {
      return error.response.data.error;
    }
    if (error.message) {
      return error.message;
    }
    return 'An error occurred';
  },
};

export default authService;