const express = require('express');
const { inviteMember, getMembers } = require('./team.controller');
const requireAuth = require('../../middlewares/requireAuth');
const requireRole = require('../../middlewares/requireRole');

const router = express.Router();

router.use(requireAuth);

router.post('/invite', requireRole(['ADMIN_BROKER']), inviteMember);
router.get('/members', getMembers);

module.exports = router;
