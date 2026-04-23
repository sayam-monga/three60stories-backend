const express = require('express');
const multer = require('multer');
const {
  createProperty,
  getProperties,
  addRoom,
  generateMagicLink,
  uploadRoomImage
} = require('./properties.controller');
const requireAuth = require('../../middlewares/requireAuth');
const requireRole = require('../../middlewares/requireRole');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } }); // 50MB Limit

// All routes require authentication
router.use(requireAuth);

router.route('/')
  .post(requireRole(['SUPER_ADMIN']), createProperty)
  .get(getProperties);

router.post('/:id/rooms', requireRole(['SUPER_ADMIN']), addRoom);
router.post('/:id/generate-link', generateMagicLink);

// Image Upload
router.post('/:id/rooms/:roomId/upload-360', requireRole(['SUPER_ADMIN']), upload.single('image'), uploadRoomImage);

module.exports = router;
