const express = require('express');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');

// Route files
const authRoutes = require('./routes/auth');
const subjectRoutes = require('./routes/subjects');
const noteRoutes = require('./routes/notes');
const paperRoutes = require('./routes/papers');
const dailyNoteRoutes = require('./routes/dailyNotes');
const informationRoutes = require('./routes/information');
const searchRoutes = require('./routes/search');
const notificationRoutes = require('./routes/notifications');

// Initialize Firebase
const { initializeFirebase } = require('./config/firebase');
initializeFirebase();

const app = express();

// Body parser
app.use(express.json());

// Enable CORS
app.use(cors());

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'API is running' });
});

// Mount routers
app.use('/api/auth', authRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/papers', paperRoutes);
app.use('/api/daily-notes', dailyNoteRoutes);
app.use('/api/information', informationRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/notifications', notificationRoutes);

// Error handler middleware
app.use(errorHandler);

module.exports = app;
