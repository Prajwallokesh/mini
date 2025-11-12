const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const authMiddleware = require('../middleware/auth');

router.get('/', authMiddleware, notificationController.getNotifications);
router.get('/unread', authMiddleware, notificationController.getUnreadNotifications);
router.get('/:id', authMiddleware, notificationController.getNotification);
router.post('/', authMiddleware, notificationController.createNotification);
router.put('/:id/read', authMiddleware, notificationController.markAsRead);
router.put('/:id', authMiddleware, notificationController.updateNotification);
router.delete('/:id', authMiddleware, notificationController.deleteNotification);
router.post('/mark-all-read', authMiddleware, notificationController.markAllAsRead);

module.exports = router;