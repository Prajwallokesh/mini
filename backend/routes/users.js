const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');

router.get('/profile', authMiddleware, userController.getProfile);
router.put('/profile', authMiddleware, userController.updateProfile);
router.get('/medical-records', authMiddleware, userController.getMedicalRecords);
router.put('/medical-records', authMiddleware, userController.updateMedicalRecords);

module.exports = router;