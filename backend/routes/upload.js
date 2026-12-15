const express = require('express');
const router = express.Router();
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { authenticate } = require('../middleware/auth');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const isCloudinaryConfigured = () => {
  const name = process.env.CLOUDINARY_CLOUD_NAME || '';
  const key = process.env.CLOUDINARY_API_KEY || '';
  const secret = process.env.CLOUDINARY_API_SECRET || '';
  return Boolean(name && key && secret && !name.startsWith('YOUR_') && !key.startsWith('YOUR_') && !secret.startsWith('YOUR_'));
};

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      return cb(Object.assign(new Error('Only JPEG, PNG, WebP, and SVG images are allowed'), { statusCode: 400 }));
    }
    cb(null, true);
  },
});

router.post('/image', authenticate, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return errorResponse(res, 'Image file is required', 400);
    }
    if (!isCloudinaryConfigured()) {
      return errorResponse(
        res,
        'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env.',
        503
      );
    }

    const folder = (req.body.folder || 'quickbasket').replace(/[^a-zA-Z0-9/_-]/g, '');
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        },
        (err, resUpload) => (err ? reject(err) : resolve(resUpload))
      );
      stream.end(req.file.buffer);
    });

    return successResponse(
      res,
      { url: result.secure_url, public_id: result.public_id },
      'Image uploaded',
      201
    );
  } catch (err) {
    logger.error('Cloudinary upload error:', err);
    return errorResponse(res, err.message, err.statusCode || 500);
  }
});

router.delete('/image/:publicId', authenticate, async (req, res) => {
  try {
    if (!isCloudinaryConfigured()) {
      return errorResponse(res, 'Cloudinary is not configured', 503);
    }
    await cloudinary.uploader.destroy(req.params.publicId);
    return successResponse(res, null, 'Image deleted');
  } catch (err) {
    logger.error('Cloudinary delete error:', err);
    return errorResponse(res, err.message, 500);
  }
});

module.exports = router;
