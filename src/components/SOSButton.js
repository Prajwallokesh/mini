import React, { useState } from 'react';
import './SOSButton.css';
import { emergencyAPI } from '../services/api';

const SOSButton = () => {
  const [isPressed, setIsPressed] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSOSClick = () => {
    setShowConfirm(true);
  };

  const handleConfirm = async () => {
    try {
      setIsLoading(true);
      
      // Send SOS alert to backend
      await emergencyAPI.triggerSOS({
        timestamp: new Date().toISOString(),
        message: 'Emergency SOS alert triggered by user',
      });

      setIsPressed(true);
      setShowConfirm(false);
      
      alert('🚨 EMERGENCY ALERT SENT!\n\nEmergency contacts have been notified.\nYour location has been shared.\nHelp is on the way!');
      
      setTimeout(() => {
        setIsPressed(false);
      }, 5000);
    } catch (err) {
      console.error('Failed to send SOS alert:', err);
      setError('Failed to send emergency alert. Please try again or call emergency services directly.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setShowConfirm(false);
    setError(null);
  };

  return (
    <>
      <button
        className={`sos-button ${isPressed ? 'sos-active' : ''}`}
        onClick={handleSOSClick}
        title="Emergency SOS"
      >
        <span className="sos-icon">🚨</span>
        <span className="sos-text">SOS</span>
      </button>

      {showConfirm && (
        <div className="sos-modal-overlay" onClick={handleCancel}>
          <div className="sos-modal" onClick={(e) => e.stopPropagation()}>
            {error && (
              <div className="sos-error-message">
                ⚠️ {error}
              </div>
            )}
            <div className="sos-modal-icon">🚨</div>
            <h2 className="sos-modal-title">Emergency Alert</h2>
            <p className="sos-modal-message">
              Are you sure you want to send an emergency alert?
              This will notify your emergency contacts and share your location.
            </p>
            <div className="sos-modal-actions">
              <button className="btn btn-outline" onClick={handleCancel} disabled={isLoading}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={handleConfirm} disabled={isLoading}>
                {isLoading ? 'Sending...' : 'Send SOS Alert'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SOSButton;