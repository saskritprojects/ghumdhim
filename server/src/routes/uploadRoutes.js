import { Router } from 'express';
import { optionalAuth, requireAuth } from '../utils/auth.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();
const ticketUploadHits = new Map();

function allowTicketUpload(ip) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const recent = (ticketUploadHits.get(ip) || []).filter(
    (stamp) => now - stamp < windowMs
  );
  if (recent.length >= 30) return false;
  recent.push(now);
  ticketUploadHits.set(ip, recent);
  return true;
}

function sendUploadedImage(req, res) {
  if (!req.file) {
    return res.status(400).json({ message: 'No image file received' });
  }

  return res.status(201).json({
    message: 'Image uploaded successfully',
    url: `/uploads/${req.file.filename}`,
    filename: req.file.filename,
    mimetype: req.file.mimetype,
  });
}

function handleImageUpload(req, res, next) {
  uploadImage.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        message: err.message || 'Could not upload image',
      });
    }
    return next();
  });
}

router.post('/image', requireAuth, handleImageUpload, sendUploadedImage);

router.post(
  '/ticket-image',
  optionalAuth,
  (req, res, next) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    if (!allowTicketUpload(String(ip))) {
      return res.status(429).json({
        message: 'Too many image uploads. Please try again later.',
      });
    }
    return next();
  },
  handleImageUpload,
  sendUploadedImage
);

export default router;
