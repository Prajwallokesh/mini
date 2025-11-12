const express = require('express');
const router = express.Router();
const multer = require('multer');
const {
  handleChatMessage,
  createSession,
  getSessions,
  getSession,
  getMessages,
  addMessage,
  updateSessionTitle,
  deleteSession,
  deleteAllSessions,
  storeFile
} = require('../controllers/healthAIController');
const authMiddleware = require('../middleware/auth');

const upload = multer({ storage: multer.memoryStorage() });

router.post('/sessions', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { language = 'en' } = req.body;

    const session = await createSession(userId, language);

    res.status(201).json({
      success: true,
      data: session
    });
  } catch (error) {
    console.error('Create session error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to create session',
      error: error.message
    });
  }
});

router.get('/sessions', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const sessions = await getSessions(userId);

    const sessionsWithMessages = await Promise.all(
      sessions.map(async (session) => {
        const messages = await getMessages(session.id);
        return { ...session, messages };
      })
    );

    res.json({
      success: true,
      data: sessionsWithMessages
    });
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch sessions',
      error: error.message
    });
  }
});

router.get('/sessions/:sessionId', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;

    const session = await getSession(sessionId, userId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    const messages = await getMessages(sessionId);

    res.json({
      success: true,
      data: { ...session, messages }
    });
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch session',
      error: error.message
    });
  }
});

router.post('/sessions/:sessionId/messages', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;
    const { role, content, language = 'en', metadata = {} } = req.body;

    const session = await getSession(sessionId, userId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    const message = await addMessage(sessionId, role, content, language, metadata);

    res.status(201).json({
      success: true,
      data: message
    });
  } catch (error) {
    console.error('Add message error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to add message',
      error: error.message
    });
  }
});

router.put('/sessions/:sessionId', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;
    const { title } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        message: 'Title is required'
      });
    }

    const session = await updateSessionTitle(sessionId, userId, title);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    res.json({
      success: true,
      data: session
    });
  } catch (error) {
    console.error('Update session error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to update session',
      error: error.message
    });
  }
});

router.delete('/sessions/:sessionId', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;

    const session = await deleteSession(sessionId, userId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    res.json({
      success: true,
      message: 'Session deleted successfully'
    });
  } catch (error) {
    console.error('Delete session error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to delete session',
      error: error.message
    });
  }
});

router.delete('/sessions', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    await deleteAllSessions(userId);

    res.json({
      success: true,
      message: 'All sessions deleted successfully'
    });
  } catch (error) {
    console.error('Delete all sessions error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to delete sessions',
      error: error.message
    });
  }
});

router.post('/sessions/:sessionId/upload', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    const userId = req.user.id;
    const { sessionId } = req.params;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const session = await getSession(sessionId, userId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    const file = await storeFile(sessionId, req.file.originalname, req.file.mimetype, req.file.buffer);

    res.status(201).json({
      success: true,
      data: file
    });
  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to upload file',
      error: error.message
    });
  }
});

router.post('/chat', authMiddleware, async (req, res) => {
  try {
    const { message, sessionId, language } = req.body;
    const userId = req.user.id;

    const result = await handleChatMessage({
      userId,
      sessionId,
      message,
      language
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to process the message',
      error: error.message
    });
  }
});

module.exports = router;
