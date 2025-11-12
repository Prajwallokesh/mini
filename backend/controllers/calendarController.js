const pool = require('../config/database');

// Get all calendar events
const getEvents = async (req, res) => {
  try {
    const userId = req.userId;
    const { month, year } = req.query;

    let query = 'SELECT * FROM calendar_events WHERE user_id = $1';
    const params = [userId];

    if (month && year) {
      query += ` AND EXTRACT(MONTH FROM date) = $${params.length + 1} AND EXTRACT(YEAR FROM date) = $${params.length + 2}`;
      params.push(month, year);
    }

    query += ' ORDER BY date ASC, time ASC';

    const result = await pool.query(query, params);

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch events',
      error: error.message
    });
  }
};

// Get events for a specific date
const getEventsByDate = async (req, res) => {
  try {
    const userId = req.userId;
    const { date } = req.params;

    const result = await pool.query(
      'SELECT * FROM calendar_events WHERE user_id = $1 AND date = $2 ORDER BY time ASC',
      [userId, date]
    );

    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching events by date:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch events',
      error: error.message
    });
  }
};

// Get single event
const getEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'SELECT * FROM calendar_events WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching event:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch event',
      error: error.message
    });
  }
};

// Create event
const createEvent = async (req, res) => {
  try {
    const userId = req.userId;
    const { title, type, date, time, completed, related_id, related_type } = req.body;

    if (!title || !type || !date) {
      return res.status(400).json({
        success: false,
        message: 'Please provide required fields: title, type, date'
      });
    }

    const result = await pool.query(
      `INSERT INTO calendar_events (user_id, title, type, date, time, completed, related_id, related_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [userId, title, type, date, time, completed || false, related_id, related_type]
    );

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create event',
      error: error.message
    });
  }
};

// Update event
const updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const { title, type, date, time, completed, related_id, related_type } = req.body;

    const result = await pool.query(
      `UPDATE calendar_events 
       SET title = COALESCE($1, title),
           type = COALESCE($2, type),
           date = COALESCE($3, date),
           time = COALESCE($4, time),
           completed = COALESCE($5, completed),
           related_id = COALESCE($6, related_id),
           related_type = COALESCE($7, related_type),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8 AND user_id = $9
       RETURNING *`,
      [title, type, date, time, completed, related_id, related_type, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Event updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating event:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update event',
      error: error.message
    });
  }
};

// Delete event
const deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const result = await pool.query(
      'DELETE FROM calendar_events WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Event deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting event:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete event',
      error: error.message
    });
  }
};

module.exports = {
  getCalendarEvents: getEvents,
  getMonthEvents: getEvents,
  getDateEvents: getEventsByDate,
  getCalendarEvent: getEvent,
  createCalendarEvent: createEvent,
  updateCalendarEvent: updateEvent,
  deleteCalendarEvent: deleteEvent
};