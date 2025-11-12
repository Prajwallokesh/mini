import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaChartLine, FaRobot, FaFileAlt, FaPills, FaCalendarAlt, FaExclamationTriangle, FaBell, FaUser, FaCog, FaSignOutAlt, FaBars, FaTimes, FaHeartbeat } from 'react-icons/fa';
import './Navbar.css';
import { notificationsAPI } from '../services/api';

const Navbar = ({ user, onLogout }) => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const response = await notificationsAPI.getUnreadCount();
      const count = Number(response.data?.data?.unreadCount ?? 0);
      setUnreadCount(Number.isNaN(count) ? 0 : count);
    } catch (err) {
      console.error('Failed to fetch notifications count:', err);
    }
  }, []);

  useEffect(() => {
    refreshUnreadCount();
    const interval = setInterval(refreshUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [refreshUnreadCount]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const handleRealtimeUpdate = () => {
      refreshUnreadCount();
    };
    window.addEventListener('realtime:notification:new', handleRealtimeUpdate);
    window.addEventListener('realtime:notification:update', handleRealtimeUpdate);
    window.addEventListener('realtime:notification:delete', handleRealtimeUpdate);
    window.addEventListener('realtime:notification:mark-all', handleRealtimeUpdate);
    return () => {
      window.removeEventListener('realtime:notification:new', handleRealtimeUpdate);
      window.removeEventListener('realtime:notification:update', handleRealtimeUpdate);
      window.removeEventListener('realtime:notification:delete', handleRealtimeUpdate);
      window.removeEventListener('realtime:notification:mark-all', handleRealtimeUpdate);
    };
  }, [refreshUnreadCount]);

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: FaChartLine },
    { path: '/visits', label: 'Medical Visits', icon: FaHeartbeat },
    { path: '/health-ai', label: 'Health AI', icon: FaRobot },
    { path: '/reports', label: 'Reports', icon: FaFileAlt },
    { path: '/medications', label: 'Medications', icon: FaPills },
    { path: '/calendar', label: 'Calendar', icon: FaCalendarAlt },
    { path: '/emergency', label: 'Emergency', icon: FaExclamationTriangle },
  ];

  const avatarSource = user?.profilePic || user?.profile_picture || user?.avatar || user?.avatarUrl || user?.profilePicture;

  const isActive = (path) => location.pathname === path;

  // Close profile menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (isProfileMenuOpen && !event.target.closest('.profile-menu')) {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isProfileMenuOpen]);

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-brand">
          <Link to="/dashboard" className="brand-link">
            <img src="/logo.png" alt="HealthVault" className="brand-logo" />
            <span className="brand-name">HealthVault</span>
          </Link>
        </div>

        {/* Desktop Navigation */}
        <div className="navbar-menu">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-link ${isActive(item.path) ? 'active' : ''}`}
            >
              <span className="nav-icon"><item.icon /></span>
              <span className="nav-label">{item.label}</span>
            </Link>
          ))}
        </div>

        {/* User Profile */}
        <div className="navbar-actions">
          <div className="navbar-notification">
            <Link to="/notifications" className="navbar-icon-button">
              <FaBell />
              {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
            </Link>
          </div>

          <div className="profile-menu">
            <button
              className="profile-button"
              onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
              aria-label="User menu"
              aria-expanded={isProfileMenuOpen}
            >
              <div className="profile-avatar">
                {avatarSource ? (
                  <img src={avatarSource} alt={user?.name || 'Profile'} className="profile-pic" />
                ) : (
                  <FaUser />
                )}
              </div>
            </button>

            {isProfileMenuOpen && (
              <div className="profile-dropdown">
                <div className="dropdown-header">
                  <div className="dropdown-avatar-large">
                    {avatarSource ? (
                      <img src={avatarSource} alt={user?.name || 'Profile'} className="profile-pic" />
                    ) : (
                      <FaUser />
                    )}
                  </div>
                  <div className="dropdown-user-info">
                    <div className="dropdown-name">{user?.name}</div>
                    <div className="dropdown-email">{user?.email}</div>
                  </div>
                </div>
                <div className="dropdown-divider"></div>
                <Link 
                  to="/profiles" 
                  className="dropdown-item"
                  onClick={() => setIsProfileMenuOpen(false)}
                >
                  <span className="dropdown-item-icon"><FaUser /></span>
                  <div className="dropdown-item-content">
                    <span className="dropdown-item-title">My Profile</span>
                    <span className="dropdown-item-subtitle">View and edit profile</span>
                  </div>
                </Link>
                <Link 
                  to="/dashboard" 
                  className="dropdown-item"
                  onClick={() => setIsProfileMenuOpen(false)}
                >
                  <span className="dropdown-item-icon"><FaChartLine /></span>
                  <div className="dropdown-item-content">
                    <span className="dropdown-item-title">Dashboard</span>
                    <span className="dropdown-item-subtitle">Health overview</span>
                  </div>
                </Link>
                <Link 
                  to="/emergency" 
                  className="dropdown-item"
                  onClick={() => setIsProfileMenuOpen(false)}
                >
                  <span className="dropdown-item-icon"><FaCog /></span>
                  <div className="dropdown-item-content">
                    <span className="dropdown-item-title">Settings</span>
                    <span className="dropdown-item-subtitle">Preferences & privacy</span>
                  </div>
                </Link>
                <div className="dropdown-divider"></div>
                <button onClick={onLogout} className="dropdown-item logout-item">
                  <span className="dropdown-item-icon"><FaSignOutAlt /></span>
                  <div className="dropdown-item-content">
                    <span className="dropdown-item-title">Logout</span>
                    <span className="dropdown-item-subtitle">Sign out of account</span>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="mobile-menu-toggle"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <FaTimes /> : <FaBars />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {isMobileMenuOpen && (
        <div className="mobile-menu">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`mobile-nav-link ${isActive(item.path) ? 'active' : ''}`}
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <span className="nav-icon"><item.icon /></span>
              <span className="nav-label">{item.label}</span>
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
};

export default Navbar;