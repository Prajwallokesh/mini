const express = require('express');
const router = express.Router();
const calendarController = require('../controllers/calendarController');
const authMiddleware = require('../middleware/auth');

router.get('/', authMiddleware, calendarController.getCalendarEvents);
router.get('/month/:year/:month', authMiddleware, calendarController.getMonthEvents);
router.get('/date/:date', authMiddleware, calendarController.getDateEvents);
router.get('/:id', authMiddleware, calendarController.getCalendarEvent);
router.post('/', authMiddleware, calendarController.createCalendarEvent);
router.put('/:id', authMiddleware, calendarController.updateCalendarEvent);
router.delete('/:id', authMiddleware, calendarController.deleteCalendarEvent);

module.exports = router;