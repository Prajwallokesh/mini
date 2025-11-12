const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middleware/auth');

router.get('/', authMiddleware, reportController.getReports);
router.get('/recent', authMiddleware, reportController.getRecentReports);
router.get('/:id/download', authMiddleware, reportController.downloadReport);
router.get('/:id', authMiddleware, reportController.getReport);
router.post('/', authMiddleware, reportController.upload.single('file'), reportController.createReport);
router.put('/:id', authMiddleware, reportController.updateReport);
router.delete('/:id', authMiddleware, reportController.deleteReport);

module.exports = router;