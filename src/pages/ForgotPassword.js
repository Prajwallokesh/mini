import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import './Auth.css';
import { authService } from '../services/authService';

const ForgotPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const token = searchParams.get('token');
  const isResetMode = Boolean(token);
  const [email, setEmail] = useState('');
  const [passwordData, setPasswordData] = useState({ password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const validateEmail = () => {
    const nextErrors = {};
    if (!email) {
      nextErrors.email = 'Email is required';
    } else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email)) {
      nextErrors.email = 'Enter a valid email address';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validatePasswords = () => {
    const nextErrors = {};
    if (!passwordData.password) {
      nextErrors.password = 'Password is required';
    } else if (passwordData.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters';
    }
    if (!passwordData.confirmPassword) {
      nextErrors.confirmPassword = 'Confirm your password';
    } else if (passwordData.password !== passwordData.confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleRequestSubmit = async (event) => {
    event.preventDefault();
    if (!validateEmail()) {
      return;
    }
    setIsLoading(true);
    setFeedback(null);
    const response = await authService.requestPasswordReset(email);
    if (response.success) {
      setFeedback({ type: 'success', message: 'If an account exists, a reset link has been sent to your email.' });
      setEmail('');
    } else {
      setFeedback({ type: 'error', message: response.error });
    }
    setIsLoading(false);
  };

  const handleResetSubmit = async (event) => {
    event.preventDefault();
    if (!validatePasswords()) {
      return;
    }
    setIsLoading(true);
    setFeedback(null);
    const response = await authService.resetPassword(token, passwordData.password);
    if (response.success) {
      setFeedback({ type: 'success', message: 'Password updated. Redirecting to login...' });
      setPasswordData({ password: '', confirmPassword: '' });
      setTimeout(() => navigate('/login'), 2000);
    } else {
      setFeedback({ type: 'error', message: response.error });
    }
    setIsLoading(false);
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const pageTitle = isResetMode ? 'Reset Password' : 'Forgot Password';
  const pageSubtitle = isResetMode
    ? 'Create a new password to secure your account'
    : 'Enter your email and we will send you a reset link';

  return (
    <div className="auth-container">
      <div className="auth-background">
        <div className="auth-shape shape-1"></div>
        <div className="auth-shape shape-2"></div>
        <div className="auth-shape shape-3"></div>
      </div>

      <div className="auth-content-centered">
        <div className="auth-card recovery-card">
          <div className="auth-header">
            <div className="auth-logo">
              <img src="/logo.png" alt="HealthVault" className="logo-image" />
              <span className="logo-text">HealthVault</span>
            </div>
            <h1 className="auth-title">{pageTitle}</h1>
            <p className="auth-subtitle">{pageSubtitle}</p>
          </div>

          <form
            onSubmit={isResetMode ? handleResetSubmit : handleRequestSubmit}
            className="auth-form"
          >
            {feedback && (
              <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`}>
                <span>{feedback.message}</span>
              </div>
            )}

            {isResetMode ? (
              <div className="form-section">
                <h2 className="section-title">Choose a secure password</h2>
                <div className="input-group">
                  <label htmlFor="password" className="input-label">
                    New Password *
                  </label>
                  <div className="input-wrapper has-toggle">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      name="password"
                      value={passwordData.password}
                      onChange={handlePasswordChange}
                      className={`input-field ${errors.password ? 'input-error' : ''}`}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="password-toggle-icon">
                        <path
                          d="M2 12s4-6.5 10-6.5 10 6.5 10 6.5-4 6.5-10 6.5S2 12 2 12Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle
                          cx="12"
                          cy="12"
                          r="3"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                      </svg>
                    </button>
                  </div>
                  {errors.password && <span className="error-message">{errors.password}</span>}
                </div>

                <div className="input-group">
                  <label htmlFor="confirmPassword" className="input-label">
                    Confirm Password *
                  </label>
                  <div className="input-wrapper">
                    <input
                      type="password"
                      id="confirmPassword"
                      name="confirmPassword"
                      value={passwordData.confirmPassword}
                      onChange={handlePasswordChange}
                      className={`input-field ${errors.confirmPassword ? 'input-error' : ''}`}
                      autoComplete="new-password"
                    />
                  </div>
                  {errors.confirmPassword && (
                    <span className="error-message">{errors.confirmPassword}</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="form-section">
                <h2 className="section-title">Account Email</h2>
                <div className="input-group">
                  <label htmlFor="email" className="input-label">
                    Email Address *
                  </label>
                  <div className="input-wrapper">
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (errors.email) {
                          setErrors((prev) => ({ ...prev, email: '' }));
                        }
                      }}
                      className={`input-field ${errors.email ? 'input-error' : ''}`}
                      autoComplete="email"
                    />
                  </div>
                  {errors.email && <span className="error-message">{errors.email}</span>}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span className="spinner-small"></span>
                  <span>{isResetMode ? 'Updating...' : 'Sending link...'}</span>
                </>
              ) : (
                <span>{isResetMode ? 'Update Password' : 'Send Reset Link'}</span>
              )}
            </button>

            <div className="auth-footer">
              <p>
                Remembered your password?{' '}
                <Link to="/login" className="auth-link">Go back to login</Link>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
