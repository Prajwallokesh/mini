export const STORAGE_KEY = 'hv_documents';
export const VISITS_STORAGE_KEY = 'hv_visits';

export const defaultDocuments = [
  {
    id: 1,
    name: 'Blood Test Report.pdf',
    category: 'Lab Reports',
    type: 'Lab Report',
    date: '2024-01-15',
    size: '2.4 MB',
    doctor: 'Dr. Sarah Johnson',
    hospital: 'City Medical Center',
  },
  {
    id: 2,
    name: 'X-Ray Chest.jpg',
    category: 'Imaging',
    type: 'Imaging',
    date: '2024-01-10',
    size: '1.8 MB',
    doctor: 'Dr. Michael Chen',
    hospital: 'General Hospital',
  },
  {
    id: 3,
    name: 'Prescription - Antibiotics.pdf',
    category: 'Prescriptions',
    type: 'Prescription',
    date: '2024-01-08',
    size: '0.8 MB',
    doctor: 'Dr. Emily Brown',
    hospital: 'Family Clinic',
  },
  {
    id: 4,
    name: 'Insurance Card.pdf',
    category: 'Insurance',
    type: 'Insurance',
    date: '2024-01-01',
    size: '0.5 MB',
    doctor: 'N/A',
    hospital: 'HealthCare Insurance Co.',
  },
];

export const defaultVisits = [
  {
    id: 1,
    date: '2024-01-15',
    time: '10:30 AM',
    doctor: 'Dr. Sarah Johnson',
    specialty: 'General Physician',
    hospital: 'City Medical Center',
    reason: 'Annual Health Checkup',
    status: 'completed',
  },
  {
    id: 2,
    date: '2024-01-10',
    time: '02:15 PM',
    doctor: 'Dr. Michael Chen',
    specialty: 'Radiologist',
    hospital: 'General Hospital',
    reason: 'Chest X-Ray',
    status: 'completed',
  },
  {
    id: 3,
    date: '2024-02-05',
    time: '11:00 AM',
    doctor: 'Dr. Emily Brown',
    specialty: 'Cardiologist',
    hospital: 'Heart Care Center',
    reason: 'Follow-up Consultation',
    status: 'scheduled',
  },
];

const getParsedStorage = (key, fallback) => {
  try {
    const rawValue = localStorage.getItem(key);
    return rawValue ? JSON.parse(rawValue) : fallback;
  } catch (error) {
    console.error(`Failed to parse ${key} from localStorage`, error);
    return fallback;
  }
};

const setStorageValue = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Failed to store ${key} in localStorage`, error);
  }
};

export const getDocuments = () => getParsedStorage(STORAGE_KEY, defaultDocuments);

export const saveDocuments = (items) => {
  setStorageValue(STORAGE_KEY, items);
  return items;
};

export const getRecentDocuments = (items, count = 4) => {
  const list = items || getDocuments();
  return [...list]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, count);
};

export const addDocument = (doc) => {
  const current = getDocuments();
  const newDocument = {
    ...doc,
    id: Date.now(),
    date: doc.date || new Date().toISOString().split('T')[0],
  };
  const updated = [newDocument, ...current];
  saveDocuments(updated);
  return newDocument;
};

export const updateDocument = (id, updates) => {
  const current = getDocuments();
  const updated = current.map((doc) =>
    doc.id === id ? { ...doc, ...updates } : doc
  );
  saveDocuments(updated);
  return updated.find((doc) => doc.id === id);
};

export const deleteDocument = (id) => {
  const current = getDocuments();
  const updated = current.filter((doc) => doc.id !== id);
  saveDocuments(updated);
  return updated;
};

export const getVisits = () => getParsedStorage(VISITS_STORAGE_KEY, defaultVisits);

export const saveVisits = (items) => {
  setStorageValue(VISITS_STORAGE_KEY, items);
  return items;
};

export const addVisit = (visit) => {
  const current = getVisits();
  const newVisit = {
    ...visit,
    id: Date.now(),
  };
  const updated = [newVisit, ...current];
  saveVisits(updated);
  return newVisit;
};