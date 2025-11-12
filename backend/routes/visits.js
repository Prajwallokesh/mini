const express = require('express');
const router = express.Router();
const visitController = require('../controllers/visitController');
const authMiddleware = require('../middleware/auth');

router.get('/', authMiddleware, visitController.getVisits);
router.get('/recent', authMiddleware, visitController.getRecentVisits);
router.get('/:id', authMiddleware, visitController.getVisit);
router.post('/', authMiddleware, visitController.createVisit);
router.put('/:id', authMiddleware, visitController.updateVisit);
router.delete('/:id', authMiddleware, visitController.deleteVisit);

module.exports = router;