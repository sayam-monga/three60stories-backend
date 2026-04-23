const express = require('express');
const { getDashboardStats, getDashboardProperties } = require('./dashboard.controller');
const requireAuth = require('../../middlewares/requireAuth');

const router = express.Router();

router.use(requireAuth);

router.get('/stats', getDashboardStats);
router.get('/properties', getDashboardProperties);

module.exports = router;
