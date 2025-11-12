const express = require('express');
const router = express.Router();
const emergencyController = require('../controllers/emergencyController');
const authMiddleware = require('../middleware/auth');

router.get('/', authMiddleware, emergencyController.getEmergencyContacts);
router.get('/:id', authMiddleware, emergencyController.getEmergencyContact);
router.post('/', authMiddleware, emergencyController.createEmergencyContact);
router.put('/:id', authMiddleware, emergencyController.updateEmergencyContact);
router.delete('/:id', authMiddleware, emergencyController.deleteEmergencyContact);
router.put('/:id/set-primary', authMiddleware, emergencyController.setPrimaryContact);
router.post('/sos', authMiddleware, emergencyController.triggerSOS);

module.exports = router;