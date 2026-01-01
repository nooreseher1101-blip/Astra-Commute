require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Database Connection
const db = require('./db');
console.log('SQLite Database Connected');

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/buses', require('./routes/buses'));
app.use('/api/routes', require('./routes/routes'));
app.use('/api/schedules', require('./routes/schedules'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/driver', require('./routes/driver'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/ai', require('./routes/ai'));

// Feedback endpoint
app.post('/api/feedback', (req, res) => {
  const { studentId, category, comment, rating } = req.body;
  try {
    const db = require('./db');
    db.prepare('INSERT INTO feedback (student_id, category, comment, rating) VALUES (?, ?, ?, ?)').run(studentId, category, comment, rating);
    res.json({ success: true });
  } catch (err) {
    console.error('Feedback submission error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Default Route
app.get('/', (req, res) => {
  res.send('Campus Bus Management System API is running...');
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
