import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import './Notifications.css';
import { notificationsAPI } from '../services/api';

const MODULE_METADATA = {
  general: { label: 'General', icon: '🔔' },
  dashboard: { label: 'Dashboard', icon: '📊' },
  medications: { label: 'Medications', icon: '💊' },
  appointments: { label: 'Appointments', icon: '📅' },
  reports: { label: 'Reports', icon: '📄' },
  emergency: { label: 'Emergency', icon: '🚨' },
  visits: { label: 'Medical Visits', icon: '🩺' },
  calendar: { label: 'Calendar', icon: '🗓️' },
  health_ai: { label: 'Health AI', icon: '🤖' },
};

const normalizeModuleKey = (value) => {
  if (!value) {
    return 'general';
  }
  const directKey = typeof value === 'string' ? value : `${value}`;
  const normalized = directKey.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  if (MODULE_METADATA[normalized]) {
    return normalized;
  }
  if (MODULE_METADATA[directKey]) {
    return directKey;
  }
  return 'general';
};

const mapPriority = (value) => {
  if (!value) {
    return 'medium';
  }
  return value.toString().toLowerCase();
};

const formatNotificationRecord = (raw) => {
  const moduleKey = normalizeModuleKey(raw.type);
  const meta = MODULE_METADATA[moduleKey] || MODULE_METADATA.general;
  const createdAt = raw.created_at || raw.createdAt || raw.timestamp || raw.time;
  const parsedDate = createdAt ? new Date(createdAt) : null;
  const timeText = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? formatDistanceToNow(parsedDate, { addSuffix: true })
    : '';
  return {
    id: raw.id,
    title: raw.title || meta.label,
    message: raw.description || raw.message || '',
    priority: mapPriority(raw.priority),
    read: Boolean(raw.is_read ?? raw.read ?? false),
    icon: raw.icon || meta.icon,
    timeText,
    timestamp: parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.getTime() : 0,
  };
};

const Notifications = ({ user }) => {
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchNotifications = useCallback(async (initial = false) => {
    try {
      if (initial) {
        setIsLoading(true);
      }
      const response = await notificationsAPI.getAll();
      const payload = Array.isArray(response.data?.data) ? response.data.data : [];
      const formatted = payload.map(formatNotificationRecord).sort((a, b) => b.timestamp - a.timestamp);
      setNotifications(formatted);
      setError(null);
      setLastUpdated(Date.now());
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
      setError('Failed to load notifications');
      setNotifications([]);
    } finally {
      if (initial) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchNotifications(true);
    const interval = setInterval(() => fetchNotifications(false), 10000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  useEffect(() => {
    const applyRecord = (detail) => {
      if (!detail) {
        fetchNotifications(false);
        return;
      }
      const formatted = formatNotificationRecord(detail);
      setNotifications((prev) => {
        const index = prev.findIndex((item) => item.id === formatted.id);
        if (index >= 0) {
          const next = [...prev];
          next[index] = formatted;
          return next.sort((a, b) => b.timestamp - a.timestamp);
        }
        return [formatted, ...prev].sort((a, b) => b.timestamp - a.timestamp);
      });
      setLastUpdated(Date.now());
    };
    const handleReady = () => {
      fetchNotifications(false);
    };
    const handleNew = (event) => applyRecord(event?.detail);
    const handleUpdate = (event) => applyRecord(event?.detail);
    const handleDelete = (event) => {
      const targetId = event?.detail?.id;
      if (!targetId) {
        return;
      }
      setNotifications((prev) => prev.filter((notif) => notif.id !== targetId));
      setLastUpdated(Date.now());
    };
    const handleMarkAll = () => {
      setNotifications((prev) => prev.map((notif) => ({ ...notif, read: true })));
      setLastUpdated(Date.now());
    };
    window.addEventListener('realtime:notifications:ready', handleReady);
    window.addEventListener('realtime:notification:new', handleNew);
    window.addEventListener('realtime:notification:update', handleUpdate);
    window.addEventListener('realtime:notification:delete', handleDelete);
    window.addEventListener('realtime:notification:mark-all', handleMarkAll);
    return () => {
      window.removeEventListener('realtime:notifications:ready', handleReady);
      window.removeEventListener('realtime:notification:new', handleNew);
      window.removeEventListener('realtime:notification:update', handleUpdate);
      window.removeEventListener('realtime:notification:delete', handleDelete);
      window.removeEventListener('realtime:notification:mark-all', handleMarkAll);
    };
  }, [fetchNotifications]);

  const unreadCount = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);

  const handleMarkAsRead = async (id) => {
    try {
      await notificationsAPI.markAsRead(id);
      setNotifications((prev) => prev.map((notif) => (notif.id === id ? { ...notif, read: true } : notif)));
      setLastUpdated(Date.now());
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
      setError('Failed to update notification');
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationsAPI.markAllAsRead();
      setNotifications((prev) => prev.map((notif) => ({ ...notif, read: true })));
      setLastUpdated(Date.now());
    } catch (err) {
      console.error('Failed to mark all as read:', err);
      setError('Failed to update notifications');
    }
  };

  const handleDelete = async (id) => {
    try {
      await notificationsAPI.delete(id);
      setNotifications((prev) => prev.filter((notif) => notif.id !== id));
      setLastUpdated(Date.now());
    } catch (err) {
      console.error('Failed to delete notification:', err);
      setError('Failed to delete notification');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to clear all notifications?')) {
      return;
    }
    try {
      await Promise.all(notifications.map((notif) => notificationsAPI.delete(notif.id)));
      setNotifications([]);
      setLastUpdated(Date.now());
    } catch (err) {
      console.error('Failed to clear notifications:', err);
      setError('Failed to clear notifications');
    }
  };

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notif) => {
      if (filter === 'unread') {
        return !notif.read;
      }
      if (filter === 'read') {
        return notif.read;
      }
      return true;
    });
  }, [notifications, filter]);

  const lastUpdatedText = useMemo(() => {
    if (!lastUpdated) {
      return '';
    }
    return formatDistanceToNow(new Date(lastUpdated), { addSuffix: true });
  }, [lastUpdated]);

  const getPriorityColor = (priority) => {
    const value = priority ? priority.toString().toLowerCase() : '';
    switch (value) {
      case 'high':
        return 'priority-high';
      case 'medium':
        return 'priority-medium';
      case 'low':
        return 'priority-low';
      default:
        return '';
    }
  };

  if (isLoading) {
    return <div className="main-content"><div className="page-container"><p>Loading notifications...</p></div></div>;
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
        <div className="notifications-header">
          <div>
            <h1 className="page-title">Notifications 🔔</h1>
            <p className="page-subtitle">
              {unreadCount > 0
                ? `You have ${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}`
                : 'All caught up! No new notifications'}
            </p>
            {lastUpdatedText && (
              <div className="realtime-status">
                <span className="realtime-dot" />
                <span className="realtime-text">Live</span>
                <span className="realtime-updated">Updated {lastUpdatedText}</span>
              </div>
            )}
          </div>
          <div className="notifications-actions">
            {unreadCount > 0 && (
              <button className="btn btn-outline" onClick={handleMarkAllAsRead}>
                <span>✓</span>
                <span>Mark All Read</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button className="btn btn-outline btn-danger" onClick={handleClearAll}>
                <span>🗑️</span>
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="notifications-filters">
          <button
            className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({notifications.length})
          </button>
          <button
            className={`filter-tab ${filter === 'unread' ? 'active' : ''}`}
            onClick={() => setFilter('unread')}
          >
            Unread ({unreadCount})
          </button>
          <button
            className={`filter-tab ${filter === 'read' ? 'active' : ''}`}
            onClick={() => setFilter('read')}
          >
            Read ({notifications.length - unreadCount})
          </button>
        </div>

        <div className="notifications-container">
          {filteredNotifications.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🔔</div>
              <h3>No notifications</h3>
              <p>
                {filter === 'unread'
                  ? "You're all caught up! No unread notifications."
                  : filter === 'read'
                  ? 'No read notifications yet.'
                  : "You don't have any notifications yet."}
              </p>
            </div>
          ) : (
            <div className="notifications-list">
              {filteredNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`notification-card ${!notif.read ? 'unread' : ''} ${getPriorityColor(notif.priority)}`}
                >
                  <div className="notification-indicator"></div>
                  <div className="notification-icon">{notif.icon}</div>
                  <div className="notification-content">
                    <div className="notification-header-content">
                      <div className="notification-title-group">
                        <h3 className="notification-title">{notif.title}</h3>
                      </div>
                      <span className="notification-time">{notif.timeText}</span>
                    </div>
                    <p className="notification-message">{notif.message}</p>
                    <div className="notification-actions">
                      {!notif.read && (
                        <button
                          className="notif-action-btn"
                          onClick={() => handleMarkAsRead(notif.id)}
                          title="Mark as read"
                        >
                          <span>✓</span>
                          <span>Mark as read</span>
                        </button>
                      )}
                      <button
                        className="notif-action-btn delete-btn"
                        onClick={() => handleDelete(notif.id)}
                        title="Delete notification"
                      >
                        <span>🗑️</span>
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Notifications;