const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const authMiddleware = require('../middleware/auth');

router.get('/', authMiddleware, profileController.getProfiles);
router.get('/:id', authMiddleware, profileController.getProfile);
router.post('/', authMiddleware, profileController.createProfile);
router.put('/:id', authMiddleware, profileController.updateProfile);
router.delete('/:id', authMiddleware, profileController.deleteProfile);

module.exports = router;