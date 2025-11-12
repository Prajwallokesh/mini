import React, { useState, useEffect, useRef, useCallback } from 'react';
import './Emergency.css';
import { emergencyAPI } from '../services/api';

const GOOGLE_MAPS_API_KEY = 'AIzaSyDf8fmG-LH14KqvPA33y-ZCKqBFhmWzD0s';
const DEFAULT_LOCATION = { lat: 13.009711, lng: 76.102898 };
let googleMapsPromise = null;

const loadGoogleMaps = () => {
  if (window.google?.maps?.places) {
    return Promise.resolve(window.google.maps);
  }
  if (googleMapsPromise) {
    return googleMapsPromise;
  }
  googleMapsPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById('google-maps-script');
    if (existingScript) {
      if (existingScript.getAttribute('data-loaded')) {
        resolve(window.google.maps);
        return;
      }
      existingScript.addEventListener('load', () => resolve(window.google.maps));
      existingScript.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places,geometry`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      script.setAttribute('data-loaded', 'true');
      resolve(window.google.maps);
    };
    script.onerror = reject;
    document.body.appendChild(script);
  });
  return googleMapsPromise;
};

const Emergency = () => {
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showContactModal, setShowContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    relationship: '',
    phone: '',
    email: '',
    isPrimary: false,
  });

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [hospitals, setHospitals] = useState([]);
  const [hospitalStatus, setHospitalStatus] = useState('idle');
  const [selectedHospitalId, setSelectedHospitalId] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [userLocation, setUserLocation] = useState(null);

  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const userMarkerRef = useRef(null);
  const markersRef = useRef([]);
  const directionsRendererRef = useRef(null);
  const mapInitializedRef = useRef(false);
  const hospitalsRef = useRef([]);
  const userLocationRef = useRef(null);

  useEffect(() => {
    const loadContacts = async () => {
      try {
        setIsLoading(true);
        const response = await emergencyAPI.getAll();
        const contacts = Array.isArray(response.data?.data) ? response.data.data : [];
        setEmergencyContacts(contacts);
        setError(null);
      } catch (err) {
        console.error('Failed to load contacts:', err);
        setError('Failed to load emergency contacts');
      } finally {
        setIsLoading(false);
      }
    };

    loadContacts();
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(() => {
        if (!cancelled) {
          setMapReady(true);
        }
      })
      .catch((err) => {
        console.error('Failed to load Google Maps:', err);
        if (!cancelled) {
          setMapError('Google Maps is currently unavailable.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const createMarkerIcon = useCallback((color, scale) => {
    if (!window.google?.maps) {
      return null;
    }
    return {
      path: window.google.maps.SymbolPath.CIRCLE,
      fillColor: color,
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2,
      scale,
    };
  }, []);

  const calculateDistance = useCallback((origin, destination) => {
    if (!origin || !destination) {
      return null;
    }
    if (window.google?.maps?.geometry?.spherical) {
      const originLatLng = new window.google.maps.LatLng(origin.lat, origin.lng);
      const destinationLatLng = new window.google.maps.LatLng(destination.lat, destination.lng);
      return window.google.maps.geometry.spherical.computeDistanceBetween(originLatLng, destinationLatLng);
    }
    const toRad = (value) => (value * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(destination.lat - origin.lat);
    const dLng = toRad(destination.lng - origin.lng);
    const lat1 = toRad(origin.lat);
    const lat2 = toRad(destination.lat);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }, []);

  const focusHospital = useCallback(
    (hospital) => {
      const origin = userLocationRef.current;
      if (!window.google?.maps || !hospital || !hospital.location || !origin) {
        return;
      }
      setSelectedHospitalId(hospital.id);
      markersRef.current.forEach(({ id, marker }) => {
        const icon = createMarkerIcon(id === hospital.id ? '#22C55E' : '#EF4444', id === hospital.id ? 9 : 7);
        if (icon) {
          marker.setIcon(icon);
        }
        marker.setZIndex(id === hospital.id ? 999 : 1);
      });
      if (!mapInstanceRef.current) {
        return;
      }
      mapInstanceRef.current.panTo(hospital.location);
      mapInstanceRef.current.setZoom(14);
      if (!directionsRendererRef.current) {
        directionsRendererRef.current = new window.google.maps.DirectionsRenderer({
          suppressMarkers: true,
          preserveViewport: false,
          polylineOptions: { strokeColor: '#2563EB', strokeWeight: 6, strokeOpacity: 0.85 },
        });
        directionsRendererRef.current.setMap(mapInstanceRef.current);
      }
      const service = new window.google.maps.DirectionsService();
      service.route(
        {
          origin,
          destination: hospital.location,
          travelMode: window.google.maps.TravelMode.DRIVING,
        },
        (result, status) => {
          if (status === window.google.maps.DirectionsStatus.OK && result?.routes?.[0]?.legs?.[0]) {
            directionsRendererRef.current.setDirections(result);
            const leg = result.routes[0].legs[0];
            setRouteInfo({
              distance: leg.distance?.text || '',
              duration: leg.duration?.text || '',
              destination: leg.end_address || hospital.address,
            });
          } else {
            setRouteInfo(null);
          }
        },
      );
    },
    [createMarkerIcon],
  );

  const handleSelectHospital = useCallback(
    (hospitalId) => {
      const hospital = hospitalsRef.current.find((item) => item.id === hospitalId);
      if (hospital) {
        focusHospital(hospital);
      }
    },
    [focusHospital],
  );

  const fetchHospitals = useCallback(
    (origin) => {
      if (!window.google?.maps || !mapInstanceRef.current) {
        return;
      }
      markersRef.current.forEach(({ marker }) => marker.setMap(null));
      markersRef.current = [];
      if (directionsRendererRef.current) {
        directionsRendererRef.current.setMap(null);
        directionsRendererRef.current = null;
      }
      hospitalsRef.current = [];
      setHospitals([]);
      setSelectedHospitalId(null);
      setRouteInfo(null);
      setHospitalStatus('loading');
      setMapError(null);
      const service = new window.google.maps.places.PlacesService(mapInstanceRef.current);
      service.nearbySearch(
        {
          location: origin,
          radius: 7000,
          type: 'hospital',
          keyword: 'hospital',
        },
        (results, status) => {
          if (status !== window.google.maps.places.PlacesServiceStatus.OK || !results) {
            setHospitalStatus('error');
            setMapError('No hospitals found nearby.');
            return;
          }
          const trimmed = results
            .filter((place) => place.geometry?.location)
            .slice(0, 12)
            .map((place) => ({
              id: place.place_id,
              name: place.name,
              address: place.vicinity || place.formatted_address || '',
              rating: place.rating,
              ratingsTotal: place.user_ratings_total,
              location: {
                lat: place.geometry.location.lat(),
                lng: place.geometry.location.lng(),
              },
              openNow: place.opening_hours?.open_now ?? null,
            }));
          if (trimmed.length === 0) {
            setHospitalStatus('empty');
            setMapError('No hospitals found nearby.');
            return;
          }
          const formatDistance = (meters) => {
            if (meters == null) {
              return '';
            }
            if (meters < 1000) {
              return `${Math.round(meters)} m`;
            }
            const value = meters / 1000;
            return `${value >= 10 ? Math.round(value) : value.toFixed(1)} km`;
          };
          const enriched = trimmed
            .map((item) => {
              const distanceMeters = calculateDistance(origin, item.location);
              return {
                ...item,
                distanceMeters,
                distanceText: formatDistance(distanceMeters),
              };
            })
            .sort((a, b) => (a.distanceMeters ?? Number.POSITIVE_INFINITY) - (b.distanceMeters ?? Number.POSITIVE_INFINITY));
          hospitalsRef.current = enriched;
          setHospitals(enriched);
          setHospitalStatus('ready');
          enriched.forEach((item) => {
            const icon = createMarkerIcon('#EF4444', 7);
            const marker = new window.google.maps.Marker({
              map: mapInstanceRef.current,
              position: item.location,
              icon,
              title: item.name,
            });
            marker.addListener('click', () => focusHospital(item));
            markersRef.current.push({ id: item.id, marker });
          });
          if (enriched[0]) {
            focusHospital(enriched[0]);
          }
        },
      );
    },
    [createMarkerIcon, focusHospital],
  );

  const initializeMap = useCallback(
    (center) => {
      if (!window.google?.maps || !mapRef.current) {
        return;
      }
      if (!mapInstanceRef.current) {
        mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
          center,
          zoom: 13,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
      } else {
        mapInstanceRef.current.setCenter(center);
        mapInstanceRef.current.setZoom(13);
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.setMap(null);
      }
      const icon = createMarkerIcon('#2563EB', 9);
      userMarkerRef.current = new window.google.maps.Marker({
        map: mapInstanceRef.current,
        position: center,
        icon,
        title: 'Your Location',
        zIndex: 1000,
      });
      fetchHospitals(center);
    },
    [createMarkerIcon, fetchHospitals],
  );

  const applyLocation = useCallback(
    (coords) => {
      userLocationRef.current = coords;
      setUserLocation(coords);
      initializeMap(coords);
    },
    [initializeMap],
  );

  const fallbackToDefaultLocation = useCallback(() => {
    applyLocation(DEFAULT_LOCATION);
  }, [applyLocation]);

  const requestUserLocation = useCallback(() => {
    setIsLocating(true);
    setMapError(null);
    if (!navigator.geolocation) {
      fallbackToDefaultLocation();
      setIsLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        applyLocation(coords);
        setIsLocating(false);
      },
      (err) => {
        console.error('Geolocation error:', err);
        fallbackToDefaultLocation();
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }, [applyLocation, fallbackToDefaultLocation]);

  useEffect(() => {
    if (mapReady) {
      requestUserLocation();
    }
  }, [mapReady, requestUserLocation]);

  const handleRefreshHospitals = () => {
    const origin = userLocationRef.current || userLocation;
    if (origin) {
      fetchHospitals(origin);
    } else {
      requestUserLocation();
    }
  };

  const handleAddContact = () => {
    setEditingContact(null);
    setFormData({
      name: '',
      relationship: '',
      phone: '',
      email: '',
      isPrimary: false,
    });
    setShowContactModal(true);
  };

  const handleEditContact = (contact) => {
    setEditingContact(contact);
    setFormData({
      name: contact?.name || '',
      relationship: contact?.relationship || '',
      phone: contact?.phone || '',
      email: contact?.email || '',
      isPrimary: !!contact?.isPrimary,
    });
    setShowContactModal(true);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingContact) {
        const response = await emergencyAPI.update(editingContact.id, formData);
        const updatedContact = response.data?.data || formData;
        setEmergencyContacts((prev) =>
          prev.map((contact) => (contact.id === editingContact.id ? { ...contact, ...updatedContact } : contact)),
        );
      } else {
        const response = await emergencyAPI.create(formData);
        const newContact = response.data?.data || formData;
        if (newContact?.id) {
          setEmergencyContacts((prev) => [...prev, newContact]);
        }
      }
      setShowContactModal(false);
      setEditingContact(null);
      setError(null);
    } catch (err) {
      console.error('Failed to save contact:', err);
      setError('Failed to save contact');
    }
  };

  const handleDeleteContact = async (id) => {
    if (!window.confirm('Delete this emergency contact?')) {
      return;
    }
    try {
      await emergencyAPI.delete(id);
      setEmergencyContacts((prev) => prev.filter((contact) => contact.id !== id));
      setError(null);
    } catch (err) {
      console.error('Failed to delete contact:', err);
      setError('Failed to delete contact');
    }
  };

  const setPrimaryContact = async (id) => {
    try {
      const target = emergencyContacts.find((contact) => contact.id === id);
      await emergencyAPI.update(id, { ...target, isPrimary: true });
      setEmergencyContacts((prev) =>
        prev.map((contact) => ({
          ...contact,
          isPrimary: contact.id === id,
        })),
      );
      setError(null);
    } catch (err) {
      console.error('Failed to set primary contact:', err);
      setError('Failed to update contact');
    }
  };

  if (isLoading && emergencyContacts.length === 0) {
    return (
      <div className="main-content">
        <div className="page-container">
          <div className="emergency-loading">Loading emergency hub...</div>
        </div>
      </div>
    );
  }

  const selectedHospital = hospitals.find((item) => item.id === selectedHospitalId);
  const directionLink = selectedHospital && userLocation
    ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${selectedHospital.location.lat},${selectedHospital.location.lng}&destination_place_id=${selectedHospital.id}`
    : null;

  return (
    <div className="main-content">
      <div className="page-container emergency-page">
        {error && (
          <div className="emergency-error">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        <div className="emergency-heading">
          <div>
            <h1 className="page-title">Emergency Response Hub</h1>
            <p className="page-subtitle">Reach trusted contacts and navigate to nearby hospitals instantly.</p>
          </div>
          <button className="sos-button">
            <span>🚨</span>
            <span>SOS ALERT</span>
          </button>
        </div>

        <div className="emergency-content">
          <section className="panel contacts-panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Emergency Contacts</h2>
                <span className="panel-subtitle">Call the people who need to know first.</span>
              </div>
              <button className="btn btn-primary btn-sm" onClick={handleAddContact}>
                <span>➕</span>
                <span>Add Contact</span>
              </button>
            </div>
            <div className="contacts-scroll">
              {emergencyContacts.filter((contact) => contact && contact.id).length === 0 ? (
                <div className="empty-state">No emergency contacts yet. Add your first contact.</div>
              ) : (
                emergencyContacts
                  .filter((contact) => contact && contact.id)
                  .map((contact) => (
                    <div key={contact.id} className={`contact-card ${contact?.isPrimary ? 'primary' : ''}`}>
                      {contact?.isPrimary && <div className="primary-badge">Primary</div>}
                      <div className="contact-header">
                        <div className="contact-avatar">{contact?.name?.charAt(0).toUpperCase() || '?'}</div>
                        <div className="contact-info">
                          <h3 className="contact-name">{contact?.name || 'Unknown'}</h3>
                          <p className="contact-relationship">{contact?.relationship || 'Relationship not set'}</p>
                        </div>
                      </div>
                      <div className="contact-details">
                        <div className="contact-detail-item">
                          <span className="detail-icon">📱</span>
                          <span>{contact?.phone || 'No phone'}</span>
                        </div>
                        <div className="contact-detail-item">
                          <span className="detail-icon">📧</span>
                          <span>{contact?.email || 'No email'}</span>
                        </div>
                      </div>
                      <div className="contact-actions">
                        {!contact?.isPrimary && (
                          <button className="btn btn-outline btn-sm" onClick={() => setPrimaryContact(contact.id)}>
                            Set Primary
                          </button>
                        )}
                        <button className="btn btn-outline btn-sm" onClick={() => handleEditContact(contact)}>
                          Edit
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteContact(contact.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </section>

          <section className="panel map-panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Nearby Hospitals</h2>
                <span className="panel-subtitle">Powered by Google Maps</span>
              </div>
              <div className="map-actions">
                <button className="btn btn-outline btn-sm" onClick={handleRefreshHospitals} disabled={isLocating}>
                  Refresh
                </button>
              </div>
            </div>

            <div className="map-wrapper">
              <div className="map-canvas-container">
                <div className="map-canvas" ref={mapRef} />
                {(!mapReady || isLocating) && !mapError && (
                  <div className="map-overlay">
                    <div className="map-spinner" />
                    <div className="overlay-text">Locating nearby hospitals...</div>
                  </div>
                )}
                {mapError && (
                  <div className="map-overlay">
                    <div className="overlay-text">{mapError}</div>
                    <button className="btn btn-primary btn-sm" onClick={handleRefreshHospitals}>
                      Try Again
                    </button>
                  </div>
                )}
              </div>

              <div className="hospital-list">
                {hospitalStatus === 'loading' && <div className="map-message">Searching for hospitals...</div>}
                {hospitalStatus === 'empty' && <div className="map-message">No hospitals found nearby.</div>}
                {hospitalStatus === 'error' && !mapError && (
                  <div className="map-message map-message-error">Unable to load hospital data.</div>
                )}
                {hospitalStatus === 'ready' &&
                  hospitals.map((hospital) => (
                    <div
                      key={hospital.id}
                      className={`hospital-card ${selectedHospitalId === hospital.id ? 'active' : ''}`}
                      onClick={() => handleSelectHospital(hospital.id)}
                    >
                      <div className="hospital-header">
                        <div>
                          <div className="hospital-name">{hospital.name}</div>
                          <div className="hospital-address">{hospital.address}</div>
                        </div>
                        {hospital.rating && (
                          <div className="hospital-rating">
                            ⭐ {hospital.rating.toFixed(1)}
                            {hospital.ratingsTotal ? ` · ${hospital.ratingsTotal}` : ''}
                          </div>
                        )}
                      </div>
                      <div className="hospital-meta">
                        {hospital.openNow === true && <span className="badge success">Open now</span>}
                        {hospital.openNow === false && <span className="badge danger">Closed</span>}
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {routeInfo && selectedHospital && (
              <div className="route-summary">
                <div className="route-line">
                  <span>{selectedHospital.name}</span>
                  <span>{routeInfo.distance} • {routeInfo.duration}</span>
                </div>
                <div className="route-destination">{routeInfo.destination}</div>
                {directionLink && (
                  <a className="btn btn-primary btn-sm" href={directionLink} target="_blank" rel="noopener noreferrer">
                    Get Directions
                  </a>
                )}
              </div>
            )}
          </section>
        </div>

        {showContactModal && (
          <div className="modal-overlay" onClick={() => setShowContactModal(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">{editingContact ? 'Edit Emergency Contact' : 'Add Emergency Contact'}</h2>
                <button className="modal-close" onClick={() => setShowContactModal(false)}>
                  ✕
                </button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="input-group">
                    <label className="input-label">Name</label>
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
                    <label className="input-label">Relationship</label>
                    <input
                      type="text"
                      name="relationship"
                      value={formData.relationship}
                      onChange={handleChange}
                      className="input-field"
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Phone</label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className="input-field"
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Email</label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className="input-field"
                    />
                  </div>
                  <label className="checkbox-field">
                    <input
                      type="checkbox"
                      name="isPrimary"
                      checked={formData.isPrimary}
                      onChange={handleChange}
                    />
                    <span>Mark as primary contact</span>
                  </label>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline" onClick={() => setShowContactModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Save Contact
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

export default Emergency;
