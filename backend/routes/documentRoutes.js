const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const Document = require('../models/Document');
const { protect, authorize } = require('../middleware/auth');
const { logAudit } = require('../utils/auditLogger');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads', 'documents');
fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_MIMES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif'
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIMES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and image files (PNG, JPG, WEBP, GIF) are allowed'));
    }
  }
});

function parseTags(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

// GET /api/documents
router.get('/', protect, async (req, res, next) => {
  try {
    const query = {};
    const { search, category, status, forest, sort = 'newest' } = req.query;
    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ title: regex }, { summary: regex }, { version: regex }, { originalFileName: regex }];
    }
    if (category && category !== 'all') query.category = category;
    if (status && status !== 'all') query.status = status;
    if (forest && forest !== 'all') query.forest = forest;

    const sortMap = {
      newest: '-createdAt',
      oldest: 'createdAt',
      title: 'title',
      size: '-fileSize'
    };

    const docs = await Document.find(query)
      .sort(sortMap[sort] || '-createdAt')
      .populate('forest', 'name code')
      .populate('uploadedBy', 'name role');
    res.json({ count: docs.length, data: docs });
  } catch (error) {
    next(error);
  }
});

// GET /api/documents/:id/download (JWT protected secure download / inline preview)
router.get('/:id/download', protect, async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Document not found' });
    }
    if (!doc.storedFileName) {
      return res.status(404).json({ message: 'No uploaded binary file attached to this document' });
    }

    const filePath = path.resolve(uploadDir, path.basename(doc.storedFileName));
    if (!filePath.startsWith(path.resolve(uploadDir)) || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Stored file not found on disk' });
    }

    const inline = req.query.inline === 'true';
    const disposition = inline ? 'inline' : 'attachment';
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `${disposition}; filename="${doc.originalFileName || doc.storedFileName}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    next(error);
  }
});

// GET /api/documents/:id
router.get('/:id', protect, async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id)
      .populate('forest', 'name code')
      .populate('uploadedBy', 'name role');
    if (!doc) return res.status(404).json({ message: 'Document not found' });
    res.json({ data: doc });
  } catch (error) {
    next(error);
  }
});

// POST /api/documents (supports both multipart/form-data with file and JSON body)
router.post(
  '/',
  protect,
  authorize('admin', 'officer', 'ranger'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const payload = {
        title: req.body.title,
        category: req.body.category || 'Survey Report',
        version: req.body.version || '1.0',
        fileUrl: req.body.fileUrl || '',
        summary: req.body.summary || '',
        tags: parseTags(req.body.tags),
        status: req.body.status || 'Active',
        uploadedBy: req.user._id
      };
      if (req.body.forest) payload.forest = req.body.forest;

      if (req.file) {
        payload.originalFileName = req.file.originalname;
        payload.storedFileName = req.file.filename;
        payload.mimeType = req.file.mimetype;
        payload.fileSize = req.file.size;
      }

      const created = await Document.create(payload);
      const populated = await Document.findById(created._id)
        .populate('forest', 'name code')
        .populate('uploadedBy', 'name role');

      await logAudit({
        req,
        action: req.file ? 'UPLOAD' : 'CREATE',
        resource: 'Document',
        resourceId: created._id,
        summary: `${req.file ? 'Uploaded file for' : 'Created'} document: ${created.title}`
      });

      res.status(201).json({ message: 'Document saved successfully', data: populated });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/documents/:id
router.put(
  '/:id',
  protect,
  authorize('admin', 'officer', 'ranger'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const existing = await Document.findById(req.params.id);
      if (!existing) return res.status(404).json({ message: 'Document not found' });

      const updates = {
        ...(req.body.title !== undefined && { title: req.body.title }),
        ...(req.body.category !== undefined && { category: req.body.category }),
        ...(req.body.version !== undefined && { version: req.body.version }),
        ...(req.body.fileUrl !== undefined && { fileUrl: req.body.fileUrl }),
        ...(req.body.summary !== undefined && { summary: req.body.summary }),
        ...(req.body.status !== undefined && { status: req.body.status }),
        ...(req.body.tags !== undefined && { tags: parseTags(req.body.tags) })
      };
      if (req.body.forest !== undefined) {
        updates.forest = req.body.forest || null;
      }

      if (req.file) {
        if (existing.storedFileName) {
          const oldPath = path.resolve(uploadDir, path.basename(existing.storedFileName));
          if (oldPath.startsWith(path.resolve(uploadDir)) && fs.existsSync(oldPath)) {
            fs.unlinkSync(oldPath);
          }
        }
        updates.originalFileName = req.file.originalname;
        updates.storedFileName = req.file.filename;
        updates.mimeType = req.file.mimetype;
        updates.fileSize = req.file.size;
      }

      const updated = await Document.findByIdAndUpdate(req.params.id, updates, {
        new: true,
        runValidators: true
      })
        .populate('forest', 'name code')
        .populate('uploadedBy', 'name role');

      await logAudit({
        req,
        action: 'UPDATE',
        resource: 'Document',
        resourceId: updated._id,
        summary: `Updated document: ${updated.title}`
      });

      res.json({ message: 'Document updated successfully', data: updated });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/documents/:id
router.delete('/:id', protect, authorize('admin', 'officer'), async (req, res, next) => {
  try {
    const deleted = await Document.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Document not found' });

    if (deleted.storedFileName) {
      const filePath = path.resolve(uploadDir, path.basename(deleted.storedFileName));
      if (filePath.startsWith(path.resolve(uploadDir)) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await logAudit({
      req,
      action: 'DELETE',
      resource: 'Document',
      resourceId: deleted._id,
      summary: `Deleted document: ${deleted.title}`
    });

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
