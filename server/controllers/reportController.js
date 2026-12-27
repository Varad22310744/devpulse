const Stats = require('../models/Stats');
const User = require('../models/User');
const Report = require('../models/Report');
const {
    generateWeeklyReport,
    generateStructuredWeeklyAnalysis,
    answerStatsQuestion
} = require('../services/geminiService');
const { sendWeeklyDigest } = require('../services/emailService');
const { getRecentCommitDetails } = require('../services/githubService');

// Helper — ISO week key (Monday YYYY-MM-DD) for weekly report caching
const getCurrentWeekKey = () => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    return monday.toISOString().slice(0, 10);
};

// Controller 1 — Get AI weekly report (with MongoDB caching + structured semantic breakdown)
const getWeeklyReport = async (req, res) => {
    try {
        const userId = req.user.id;
        const forceRefresh = req.query.refresh === 'true';
        const weekKey = getCurrentWeekKey();

        if (!forceRefresh) {
            const cached = await Report.findOne({ userId, weekKey });
            if (cached) {
                return res.json({
                    report: cached.summary,
                    breakdown: cached.breakdown,
                    highlights: cached.highlights,
                    focusScore: cached.focusScore,
                    burnoutRisk: cached.burnoutRisk,
                    anomalies: cached.anomalies,
                    commitSampleCount: cached.commitSampleCount,
                    weekKey: cached.weekKey,
                    generatedAt: cached.createdAt,
                    cached: true
                });
            }
        }

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const [stats, user] = await Promise.all([
            Stats.find({ userId, date: { $gte: sevenDaysAgo } }).sort({ date: 1 }),
            User.findById(userId)
        ]);

        if (stats.length === 0) {
            return res.json({
                report: 'No activity data found for this week. Start coding and check back later!',
                breakdown: null,
                highlights: [],
                anomalies: [],
                cached: false
            });
        }

        const commitDetails = user?.accessToken
            ? await getRecentCommitDetails(user.accessToken, user.username, 7, 30)
            : [];

        const analysis = await generateStructuredWeeklyAnalysis(
            stats,
            commitDetails,
            req.user.username
        );

        const saved = await Report.findOneAndUpdate(
            { userId, weekKey },
            {
                userId,
                weekKey,
                summary: analysis.summary,
                breakdown: analysis.breakdown,
                highlights: analysis.highlights,
                focusScore: analysis.focusScore,
                burnoutRisk: analysis.burnoutRisk,
                anomalies: analysis.anomalies,
                commitSampleCount: commitDetails.length,
                createdAt: new Date()
            },
            { upsert: true, new: true }
        );

        res.json({
            report: saved.summary,
            breakdown: saved.breakdown,
            highlights: saved.highlights,
            focusScore: saved.focusScore,
            burnoutRisk: saved.burnoutRisk,
            anomalies: saved.anomalies,
            commitSampleCount: saved.commitSampleCount,
            weekKey: saved.weekKey,
            generatedAt: saved.createdAt,
            cached: false
        });

    } catch (error) {
        console.error('getWeeklyReport error:', error.message);
        res.status(500).json({ message: 'Failed to generate weekly AI report.' });
    }
};

// Controller 2 — Tool-calling AI assistant ("Ask DevPulse AI")
const askAssistant = async (req, res) => {
    try {
        const userId = req.user.id;
        const question = (req.body?.question || '').trim();

        if (!question) {
            return res.status(400).json({ message: 'Question is required.' });
        }

        const user = await User.findById(userId);

        const toolHandlers = {
            get_activity_summary: async ({ days = 14 }) => {
                const clampedDays = Math.min(Math.max(Number(days) || 14, 1), 30);
                const since = new Date();
                since.setDate(since.getDate() - clampedDays);

                const stats = await Stats.find({
                    userId,
                    date: { $gte: since }
                }).sort({ date: 1 });

                const totalCommits = stats.reduce((sum, d) => sum + d.commits, 0);
                const totalPrsOpened = stats.reduce((sum, d) => sum + d.prsOpened, 0);
                const totalPrsMerged = stats.reduce((sum, d) => sum + d.prsMerged, 0);
                const activeDays = stats.filter(d => d.commits > 0).length;

                const repoCounts = {};
                let bestDay = null;
                for (const d of stats) {
                    if (!bestDay || d.commits > bestDay.commits) {
                        bestDay = { date: d.date.toDateString(), commits: d.commits };
                    }
                    for (const repo of d.reposActive || []) {
                        repoCounts[repo] = (repoCounts[repo] || 0) + 1;
                    }
                }

                return {
                    daysInspected: clampedDays,
                    totalCommits,
                    totalPrsOpened,
                    totalPrsMerged,
                    activeDays,
                    bestDay,
                    activeRepoDays: repoCounts
                };
            },

            get_language_breakdown: async ({ days = 30 }) => {
                const clampedDays = Math.min(Math.max(Number(days) || 30, 1), 30);
                const since = new Date();
                since.setDate(since.getDate() - clampedDays);

                const stats = await Stats.find({ userId, date: { $gte: since } });
                const totals = {};
                for (const day of stats) {
                    for (const [lang, pct] of day.languages || []) {
                        totals[lang] = (totals[lang] || 0) + pct;
                    }
                }
                const sum = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
                const percentages = {};
                for (const [lang, val] of Object.entries(totals)) {
                    percentages[lang] = Math.round((val / sum) * 100);
                }
                return { daysInspected: clampedDays, languages: percentages };
            },

            get_recent_commits: async ({ limit = 15 }) => {
                const clampedLimit = Math.min(Math.max(Number(limit) || 15, 1), 30);
                if (!user?.accessToken) {
                    return { commits: [], note: 'GitHub access token unavailable.' };
                }
                const commits = await getRecentCommitDetails(
                    user.accessToken,
                    user.username,
                    14,
                    clampedLimit
                );
                return { commits };
            }
        };

        const result = await answerStatsQuestion(
            question,
            user?.username || req.user.username,
            toolHandlers
        );

        res.json(result);
    } catch (error) {
        console.error('askAssistant error:', error.message);
        res.status(500).json({ message: 'Failed to answer question.' });
    }
};

// Controller 3 — Send email digest
const sendEmailDigest = async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId);

        if (!user.email) {
            return res.status(400).json({
                message: 'No email found. Make your email public on GitHub.'
            });
        }

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const stats = await Stats.find({
            userId,
            date: { $gte: sevenDaysAgo }
        }).sort({ date: 1 });

        if (stats.length === 0) {
            return res.status(400).json({
                message: 'No stats found for this week.'
            });
        }

        const cached = await Report.findOne({ userId, weekKey: getCurrentWeekKey() });
        const report = cached
            ? cached.summary
            : await generateWeeklyReport(stats, user.username);

        const sent = await sendWeeklyDigest(
            user.email,
            user.username,
            report,
            stats
        );

        if (sent) {
            res.json({ message: `Weekly digest sent to ${user.email}` });
        } else {
            res.status(500).json({ message: 'Failed to send email' });
        }

    } catch (error) {
        console.error('sendEmailDigest error:', error.message);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { getWeeklyReport, askAssistant, sendEmailDigest };
