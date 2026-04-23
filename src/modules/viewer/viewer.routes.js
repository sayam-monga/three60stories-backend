const express = require('express');
const { getTourData } = require('./viewer.controller');

const router = express.Router();

// Public route, no authentication required.
router.get('/:token', getTourData);

module.exports = router;
