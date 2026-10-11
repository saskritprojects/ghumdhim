import { Router } from 'express';
import { requireAuth } from '../utils/auth.js';
import { uploadImage } from '../middleware/upload.js';

const router = Router();

router.post(
  '/image',
  requireAuth,
  (req, res, next) => {
    uploadImage.single('image')(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          message: err.message || 'Could not upload image',
        });
      }
      return next();
    });
  },
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file received' });
    }

    res.status(201).json({
      message: 'Image uploaded successfully',
      url: `/uploads/${req.file.filename}`,
      filename: req.file.filename,
      mimetype: req.file.mimetype,
    });
  }
);

export default router;
