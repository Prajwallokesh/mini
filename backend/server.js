const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const db = require('./config/database');
const { handleChatMessage } = require('./controllers/healthAIController');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
  },
});

app.set('io', io);

io.use((socket, next) => {
  const authHeader = socket.handshake.headers?.authorization;
  const token = socket.handshake.auth?.token || socket.handshake.query?.token || (authHeader ? authHeader.split(' ')[1] : null);
  if (!token) {
    return next(new Error('Unauthorized'));
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret_key_change_this_in_production');
    socket.data.userId = decoded.id;
    next();
  } catch (error) {
    next(new Error('Unauthorized'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.data.userId;
  const target = userId ? `user:${userId}` : socket.id;
  const emitToTarget = (event, payload) => {
    if (userId) {
      io.to(target).emit(event, payload);
      return;
    }
    socket.emit(event, payload);
  };
  if (userId) {
    socket.join(target);
    socket.emit('notifications:ready');
  }
  socket.on('healthai:message', async (payload = {}) => {
    const message = typeof payload.message === 'string' ? payload.message.trim() : '';
    const sessionId = payload.sessionId || null;
    const clientMessageId = payload.clientMessageId || null;
    const language = payload.language || 'en';
    if (!message) {
      emitToTarget('healthai:error', { sessionId, clientMessageId, error: 'Message is required' });
      return;
    }
    try {
      const result = await handleChatMessage({
        userId,
        sessionId,
        message,
        language,
      });
      emitToTarget('healthai:reply', {
        sessionId: result.sessionId,
        clientMessageId,
        data: result,
      });
    } catch (error) {
      emitToTarget('healthai:error', { sessionId, clientMessageId, error: 'Unable to process the message right now' });
    }
  });
});


// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Ensure uploads directory exists and serve files statically
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

// Database connection check
db.query('SELECT NOW()', (err, result) => {
  if (err) {
    console.error('Database connection error:', err);
  } else {
    console.log('Database connected successfully:', result.rows[0]);
  }
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/medications', require('./routes/medications'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/visits', require('./routes/visits'));
app.use('/api/emergency-contacts', require('./routes/emergency'));
app.use('/api/profiles', require('./routes/profiles'));
app.use('/api/calendar', require('./routes/calendar'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/healthai', require('./routes/healthai'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'HealthVault backend is running', timestamp: new Date() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ 
    success: false, 
    message: 'Internal server error', 
    error: process.env.NODE_ENV === 'development' ? err.message : undefined 
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`HealthVault backend server running on port ${PORT}`);
  console.log(`http://localhost:${PORT}`);
});