import React, { useEffect, useMemo, useState } from 'react';
import './Reports.css';
import { reportsAPI } from '../services/api';

const CATEGORY_OPTIONS = [
  'Lab Reports',
  'Imaging',
  'Prescriptions',
  'Insurance',
  'Billing',
  'Other',
];

const createEmptyForm = () => ({
  name: '',
  category: CATEGORY_OPTIONS[0],
  doctor: '',
  hospital: '',
  date: new Date().toISOString().split('T')[0],
  description: '',
});

const normalizeDocument = (doc) => {
  if (!doc || !doc.id) {
    return null;
  }

  return {
    id: doc.id,
    name: doc.name || 'Untitled document',
    category: doc.category || CATEGORY_OPTIONS[0],
    doctor: doc.doctor || '',
    hospital: doc.hospital || '',
    date: doc.date || '',
    description: doc.description || '',
    size: doc.fileSize || doc.size || '',
    type: doc.type || '',
  };
};

const formatDateLabel = (value) => {
  if (!value) {
    return 'Not set';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString();
};

const toInputDate = (value) => {
  if (!value) {
    return '';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toISOString().split('T')[0];
};

const Reports = ({ user }) => {
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formData, setFormData] = useState(createEmptyForm);
  const [formFile, setFormFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);

  useEffect(() => {
    let active = true;
    const fetchDocuments = async () => {
      try {
        setIsLoading(true);
        const response = await reportsAPI.getAll();
        const payload = Array.isArray(response?.data?.data) ? response.data.data : [];
        const normalized = payload.map(normalizeDocument).filter(Boolean);
        if (active) {
          setDocuments(normalized);
          setError('');
        }
      } catch (err) {
        console.error('Failed to fetch documents', err);
        if (active) {
          setError('Unable to load documents at the moment.');
          setDocuments([]);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    fetchDocuments();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const visibleDocuments = useMemo(() => {
    if (filter === 'all') {
      return documents;
    }
    return documents.filter((doc) => doc.category === filter);
  }, [documents, filter]);

  const handleOpenCreate = () => {
    setFormData(createEmptyForm());
    setFormFile(null);
    setEditingId(null);
    setIsFormOpen(true);
    setError('');
  };

  const handleEdit = (doc) => {
    setEditingId(doc.id);
    setFormData({
      name: doc.name || '',
      category: doc.category || CATEGORY_OPTIONS[0],
      doctor: doc.doctor || '',
      hospital: doc.hospital || '',
      date: toInputDate(doc.date),
      description: doc.description || '',
    });
    setFormFile(null);
    setIsFormOpen(true);
    setError('');
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    setFormFile(file || null);
  };

  const handleCloseForm = () => {
    if (processing) {
      return;
    }
    setIsFormOpen(false);
    setFormData(createEmptyForm());
    setFormFile(null);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (processing) {
      return;
    }
    if (!editingId && !formFile) {
      setError('Please select a file to upload.');
      return;
    }
    setProcessing(true);
    try {
      if (editingId) {
        const payload = {
          name: formData.name,
          category: formData.category,
          doctor: formData.doctor,
          hospital: formData.hospital,
          date: formData.date,
          description: formData.description,
        };
        const response = await reportsAPI.update(editingId, payload);
        const updatedDoc = normalizeDocument(response?.data?.data) || normalizeDocument({ id: editingId, ...payload });
        setDocuments((prev) => prev.map((doc) => (doc.id === editingId ? { ...doc, ...updatedDoc } : doc)));
        if (previewDoc?.id === editingId && updatedDoc) {
          setPreviewDoc((prev) => (prev ? { ...prev, ...updatedDoc } : prev));
        }
      } else {
        const payload = new FormData();
        payload.append('file', formFile);
        payload.append('name', formData.name);
        payload.append('category', formData.category);
        payload.append('date', formData.date);
        if (formData.doctor) {
          payload.append('doctor', formData.doctor);
        }
        if (formData.hospital) {
          payload.append('hospital', formData.hospital);
        }
        if (formData.description) {
          payload.append('description', formData.description);
        }
        if (user?.id) {
          payload.append('userId', user.id);
        }
        const response = await reportsAPI.create(payload);
        const createdDoc = normalizeDocument(response?.data?.data);
        if (createdDoc) {
          setDocuments((prev) => [createdDoc, ...prev]);
        }
      }
      setFormData(createEmptyForm());
      setFormFile(null);
      setEditingId(null);
      setIsFormOpen(false);
      setError('');
    } catch (err) {
      console.error('Failed to save document', err);
      setError('Failed to save document. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDelete = async (documentId) => {
    const confirmDelete = window.confirm('Delete this document?');
    if (!confirmDelete) {
      return;
    }
    try {
      await reportsAPI.delete(documentId);
      setDocuments((prev) => prev.filter((doc) => doc.id !== documentId));
      if (previewDoc?.id === documentId) {
        setPreviewDoc(null);
      }
      setError('');
    } catch (err) {
      console.error('Failed to delete document', err);
      setError('Unable to delete the selected document.');
    }
  };

  const handleDownload = async (doc) => {
    try {
      const response = await reportsAPI.download(doc.id);
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.name || 'medical-document';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download document', err);
      setError('Download failed. Please try again.');
    }
  };

  return (
    <div className="main-content">
      <div className="page-container documents-page">
        <header className="page-header documents-header">
          <div>
            <h1 className="page-title">Medical Documents</h1>
            <p className="page-subtitle">Store, manage, and download your medical records.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
            <span>➕</span>
            <span>Add Document</span>
          </button>
        </header>

        {error && (
          <div className="alert alert-error">
            <span>⚠️ {error}</span>
            <button type="button" onClick={() => setError('')} aria-label="Dismiss error">✕</button>
          </div>
        )}

        {isLoading ? (
          <div className="documents-loading">Loading documents...</div>
        ) : (
          <section className="documents-section">
            <div className="documents-toolbar">
              <div className="documents-filters">
                <button
                  type="button"
                  className={`filter-pill ${filter === 'all' ? 'active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  All
                </button>
                {CATEGORY_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={`filter-pill ${filter === option ? 'active' : ''}`}
                    onClick={() => setFilter(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <div className="documents-count">{visibleDocuments.length} of {documents.length}</div>
            </div>

            {visibleDocuments.length === 0 ? (
              <div className="documents-empty">
                <div className="documents-empty-icon">📂</div>
                <h2>No documents found</h2>
                <p>Add medical documents to keep your health history organized.</p>
                <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
                  <span>➕</span>
                  <span>Upload Document</span>
                </button>
              </div>
            ) : (
              <div className="documents-table-wrapper">
                <table className="documents-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Category</th>
                      <th>Doctor</th>
                      <th>Hospital</th>
                      <th>Date</th>
                      <th>Size</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDocuments.map((doc) => (
                      <tr key={doc.id}>
                        <td>
                          <div className="document-name">{doc.name}</div>
                          {doc.type && <div className="document-type">{doc.type}</div>}
                        </td>
                        <td>{doc.category}</td>
                        <td>{doc.doctor || '—'}</td>
                        <td>{doc.hospital || '—'}</td>
                        <td>{formatDateLabel(doc.date)}</td>
                        <td>{doc.size || '—'}</td>
                        <td>
                          <div className="documents-actions">
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreviewDoc(doc)}>
                              View
                            </button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDownload(doc)}>
                              Download
                            </button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEdit(doc)}>
                              Edit
                            </button>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(doc.id)}>
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {isFormOpen && (
          <div className="modal-overlay" onClick={handleCloseForm}>
            <div className="modal documents-modal" onClick={(event) => event.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">{editingId ? 'Update Document' : 'Add Document'}</h2>
                <button type="button" className="modal-close" onClick={handleCloseForm} aria-label="Close modal">✕</button>
              </div>
              <form className="document-form" onSubmit={handleSubmit}>
                <div className="modal-body">
                  <div className="form-grid">
                    <div className="form-field">
                      <label htmlFor="document-name">Document Name</label>
                      <input
                        id="document-name"
                        name="name"
                        type="text"
                        value={formData.name}
                        onChange={handleFormChange}
                        placeholder="E.g. Blood Test Results"
                        required
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="document-category">Category</label>
                      <select
                        id="document-category"
                        name="category"
                        value={formData.category}
                        onChange={handleFormChange}
                        required
                      >
                        {CATEGORY_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label htmlFor="document-doctor">Doctor</label>
                      <input
                        id="document-doctor"
                        name="doctor"
                        type="text"
                        value={formData.doctor}
                        onChange={handleFormChange}
                        placeholder="Attending doctor"
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="document-hospital">Hospital or Clinic</label>
                      <input
                        id="document-hospital"
                        name="hospital"
                        type="text"
                        value={formData.hospital}
                        onChange={handleFormChange}
                        placeholder="Medical facility"
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="document-date">Document Date</label>
                      <input
                        id="document-date"
                        name="date"
                        type="date"
                        value={formData.date}
                        onChange={handleFormChange}
                        required
                      />
                    </div>
                  </div>
                  <div className="form-field">
                    <label htmlFor="document-description">Notes</label>
                    <textarea
                      id="document-description"
                      name="description"
                      value={formData.description}
                      onChange={handleFormChange}
                      placeholder="Add additional context about this document"
                    />
                  </div>
                  {!editingId && (
                    <div className="form-field">
                      <label htmlFor="document-file">Document File</label>
                      <input
                        id="document-file"
                        name="file"
                        type="file"
                        onChange={handleFileChange}
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.txt"
                        required
                      />
                    </div>
                  )}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline" onClick={handleCloseForm} disabled={processing}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={processing}>
                    {processing ? 'Saving...' : 'Save Document'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {previewDoc && (
          <div className="modal-overlay" onClick={() => setPreviewDoc(null)}>
            <div className="modal documents-modal" onClick={(event) => event.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">Document Details</h2>
                <button type="button" className="modal-close" onClick={() => setPreviewDoc(null)} aria-label="Close modal">✕</button>
              </div>
              <div className="modal-body">
                <div className="documents-preview-grid">
                  <div className="document-detail-card">
                    <div className="document-detail-label">Name</div>
                    <div className="document-detail-value">{previewDoc.name}</div>
                  </div>
                  <div className="document-detail-card">
                    <div className="document-detail-label">Category</div>
                    <div className="document-detail-value">{previewDoc.category}</div>
                  </div>
                  <div className="document-detail-card">
                    <div className="document-detail-label">Doctor</div>
                    <div className="document-detail-value">{previewDoc.doctor || 'Not specified'}</div>
                  </div>
                  <div className="document-detail-card">
                    <div className="document-detail-label">Hospital</div>
                    <div className="document-detail-value">{previewDoc.hospital || 'Not specified'}</div>
                  </div>
                  <div className="document-detail-card">
                    <div className="document-detail-label">Date</div>
                    <div className="document-detail-value">{formatDateLabel(previewDoc.date)}</div>
                  </div>
                  <div className="document-detail-card">
                    <div className="document-detail-label">File Size</div>
                    <div className="document-detail-value">{previewDoc.size || 'Unknown'}</div>
                  </div>
                </div>
                {previewDoc.description && (
                  <div className="document-detail-description">
                    <div className="document-detail-label">Notes</div>
                    <div className="document-detail-value">{previewDoc.description}</div>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setPreviewDoc(null)}>
                  Close
                </button>
                <button type="button" className="btn btn-primary" onClick={() => handleDownload(previewDoc)}>
                  Download
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;
