const express = require('express');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

// GET /api/users (admin only)
router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const query = {};
    const { search, role, isActive } = req.query;
    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { email: regex }, { department: regex }];
    }
    if (role && role !== 'all') query.role = role;
    if (isActive && isActive !== 'all') query.isActive = isActive === 'true';

    const users = await User.find(query).select('-password').sort('-createdAt');
    res.json({ count: users.length, data: users });
  } catch (error) {
    next(error);
  }
});

// POST /api/users (admin create user)
router.post('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { name, email, password, role, phone, department, assignedZone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'Email already exists' });
    }
    const user = await User.create({
      name,
      email,
      password,
      role: role || 'ranger',
      phone: phone || '',
      department: department || 'Forest Department',
      assignedZone: assignedZone || ''
    });
    const safe = await User.findById(user._id).select('-password');
    await logAudit({
      req,
      action: 'CREATE',
      resource: 'User',
      resourceId: user._id,
      summary: `Created user ${user.email} (${user.role})`
    });
    res.status(201).json({ message: 'User created successfully', data: safe });
  } catch (error) {
    next(error);
  }
});

// PUT /api/users/:id (admin update role/status/profile)
router.put('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { name, role, phone, department, assignedZone, isActive } = req.body;
    const updated = await User.findByIdAndUpdate(
      req.params.id,
      {
        ...(name !== undefined && { name }),
        ...(role !== undefined && { role }),
        ...(phone !== undefined && { phone }),
        ...(department !== undefined && { department }),
        ...(assignedZone !== undefined && { assignedZone }),
        ...(isActive !== undefined && { isActive })
      },
      { new: true, runValidators: true }
    ).select('-password');
    if (!updated) {
      return res.status(404).json({ message: 'User not found' });
    }
    await logAudit({
      req,
      action: 'UPDATE',
      resource: 'User',
      resourceId: updated._id,
      summary: `Updated user ${updated.email} (role: ${updated.role}, active: ${updated.isActive})`
    });
    res.json({ message: 'User updated successfully', data: updated });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/users/:id
router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    if (req.params.id === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own active admin account' });
    }
    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'User not found' });
    }
    await logAudit({
      req,
      action: 'DELETE',
      resource: 'User',
      resourceId: deleted._id,
      summary: `Deleted user ${deleted.email}`
    });
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
