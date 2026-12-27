const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middleware/authMiddleware');

// Protect all routes — must be logged in
router.use(authMiddleware);

// Route 1 — Get AI weekly summary (cached per week, pass ?refresh=true to regenerate)
router.get('/weekly', reportController.getWeeklyReport);

// Route 2 — Tool-calling AI assistant for querying GitHub/MongoDB stats
router.post('/ask', reportController.askAssistant);

// Route 3 — Send email digest manually
// Triggers Nodemailer to send weekly report to user email
router.post('/email', reportController.sendEmailDigest);

module.exports = router;