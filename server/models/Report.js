const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    weekKey: {
        type: String,
        required: true
    },
    summary: {
        type: String,
        required: true
    },
    breakdown: {
        feature: { type: Number, default: 0 },
        bugfix: { type: Number, default: 0 },
        refactor: { type: Number, default: 0 },
        testing: { type: Number, default: 0 },
        docs: { type: Number, default: 0 },
        chore: { type: Number, default: 0 }
    },
    highlights: {
        type: [String],
        default: []
    },
    focusScore: {
        type: Number,
        default: 0
    },
    burnoutRisk: {
        type: String,
        enum: ['Low', 'Moderate', 'High'],
        default: 'Low'
    },
    anomalies: {
        type: [String],
        default: []
    },
    commitSampleCount: {
        type: Number,
        default: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

reportSchema.index({ userId: 1, weekKey: 1 }, { unique: true });

module.exports = mongoose.model('Report', reportSchema);
