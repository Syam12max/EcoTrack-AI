const express = require('express');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/notifications
router.get('/', protect, async (req, res, next) => {
  try {
    const query = {};
    if (req.query.unreadOnly === 'true') {
      query.isRead = false;
    }
    if (req.query.type && req.query.type !== 'all') {
      query.type = req.query.type;
    }
    if (req.user.role !== 'admin') {
      query.$or = [
        { recipient: req.user._id },
        { targetRole: { $in: ['all', req.user.role] } }
      ];
    }

    const items = await Notification.find(query).sort('-createdAt').limit(100);
    const unreadCount = await Notification.countDocuments({ ...query, isRead: false });
    res.json({ count: items.length, unreadCount, data: items });
  } catch (error) {
    next(error);
  }
});

// POST /api/notifications (admin/officer broadcast)
router.post('/', protect, authorize('admin', 'officer'), async (req, res, next) => {
  try {
    const created = await Notification.create(req.body);
    res.status(201).json({ message: 'Notification created', data: created });
  } catch (error) {
    next(error);
  }
});

// PUT /api/notifications/mark-all-read
router.put('/mark-all-read', protect, async (req, res, next) => {
  try {
    await Notification.updateMany({ isRead: false }, { isRead: true });
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', protect, async (req, res, next) => {
  try {
    const updated = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    res.json({ message: 'Notification marked as read', data: updated });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/notifications/:id
router.delete('/:id', protect, authorize('admin', 'officer'), async (req, res, next) => {
  try {
    const deleted = await Notification.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    res.json({ message: 'Notification deleted' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
