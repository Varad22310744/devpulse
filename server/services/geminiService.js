const { GoogleGenerativeAI, SchemaType } = require('@google/generative-ai');

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const getGeminiClient = () => {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error('GEMINI_API_KEY is not configured.');
    }
    return new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
};

const getGeminiModel = (options = {}) => {
    const gemini = getGeminiClient();
    return gemini.getGenerativeModel({
        model: DEFAULT_MODEL,
        ...options
    });
};

const weeklyAnalysisSchema = {
    type: SchemaType.OBJECT,
    properties: {
        summary: {
            type: SchemaType.STRING,
            description: 'Concise 2-3 sentence weekly productivity summary including best day and one actionable tip (under 180 words).'
        },
        breakdown: {
            type: SchemaType.OBJECT,
            properties: {
                feature: { type: SchemaType.INTEGER, description: 'Percentage (0-100) of commits/work focused on new features.' },
                bugfix: { type: SchemaType.INTEGER, description: 'Percentage (0-100) focused on bug fixes.' },
                refactor: { type: SchemaType.INTEGER, description: 'Percentage (0-100) focused on refactoring/cleanup.' },
                testing: { type: SchemaType.INTEGER, description: 'Percentage (0-100) focused on tests/QA.' },
                docs: { type: SchemaType.INTEGER, description: 'Percentage (0-100) focused on documentation.' },
                chore: { type: SchemaType.INTEGER, description: 'Percentage (0-100) focused on config, deps, or chores.' }
            },
            required: ['feature', 'bugfix', 'refactor', 'testing', 'docs', 'chore']
        },
        highlights: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
            description: '2 to 4 short bullet points summarizing key engineering themes from the commit messages.'
        },
        focusScore: {
            type: SchemaType.INTEGER,
            description: '0-100 score reflecting consistency and depth vs fragmented context-switching across many repos.'
        },
        burnoutRisk: {
            type: SchemaType.STRING,
            enum: ['Low', 'Moderate', 'High'],
            description: 'Estimated burnout risk based on commit spikes or late-night timestamps.'
        },
        anomalies: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
            description: '0 to 3 grounded observations about unusual patterns (e.g., late-night commits, single-day spikes, or zero-test streaks).'
        }
    },
    required: ['summary', 'breakdown', 'highlights', 'focusScore', 'burnoutRisk', 'anomalies']
};

const formatStatsForPrompt = (weeklyStats) =>
    weeklyStats.map(day => `
Date: ${new Date(day.date).toDateString()}
Commits: ${day.commits}
PRs Opened: ${day.prsOpened}
PRs Merged: ${day.prsMerged}
Active Repos: ${day.reposActive?.join(', ') || 'none'}`).join('\n---');

const generateStructuredWeeklyAnalysis = async (weeklyStats, commitDetails = [], username = 'developer') => {
    const statsText = formatStatsForPrompt(weeklyStats);
    const commitsText = commitDetails.length > 0
        ? commitDetails.map(c => `[${c.repo}] (${c.date || 'unknown time'}) ${c.message}`).join('\n')
        : 'No individual commit messages available; infer conservatively from daily stats.';

    const prompt = `
You are an engineering productivity analyst reviewing GitHub activity for developer "${username}".

Daily Activity Stats (past 7 days):
${statsText}

Recent Commit Messages (up to 30):
${commitsText}

Analyze the commit messages and daily stats:
1. Classify the engineering work into percentages across feature, bugfix, refactor, testing, docs, and chore (the 6 integers should sum to 100, or all 0 if no commits).
2. Compute a realistic focusScore (0-100) and burnoutRisk (Low, Moderate, High) grounded in repo spread, commit volume, and timestamps.
3. List 2-4 concise highlights grounded in the actual repos/commits, and any notable anomalies.
4. Write a friendly, professional summary (<180 words) with best day and one specific actionable tip.
`;

    const model = getGeminiModel({
        generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: weeklyAnalysisSchema
        }
    });

    const result = await model.generateContent(prompt);
    const parsed = JSON.parse(result.response.text());

    return {
        summary: parsed.summary || 'Weekly analysis generated.',
        breakdown: parsed.breakdown || { feature: 0, bugfix: 0, refactor: 0, testing: 0, docs: 0, chore: 0 },
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
        focusScore: typeof parsed.focusScore === 'number' ? parsed.focusScore : 0,
        burnoutRisk: ['Low', 'Moderate', 'High'].includes(parsed.burnoutRisk) ? parsed.burnoutRisk : 'Low',
        anomalies: Array.isArray(parsed.anomalies) ? parsed.anomalies : []
    };
};

const generateWeeklyReport = async (weeklyStats, username) => {
    try {
        const analysis = await generateStructuredWeeklyAnalysis(weeklyStats, [], username);
        return analysis.summary;
    } catch (error) {
        console.error('Gemini error:', error.message);
        return 'Could not generate report at this time. Please try again later.';
    }
};

const statsTools = [{
    functionDeclarations: [
        {
            name: 'get_activity_summary',
            description: 'Get commit counts, PRs opened/merged, active days, best day, and active repositories for the past N days from MongoDB.',
            parameters: {
                type: SchemaType.OBJECT,
                properties: {
                    days: {
                        type: SchemaType.INTEGER,
                        description: 'Number of past days to inspect (1 to 30). Defaults to 14.'
                    }
                }
            }
        },
        {
            name: 'get_language_breakdown',
            description: 'Get aggregated programming language percentages across the user repositories over the past N days.',
            parameters: {
                type: SchemaType.OBJECT,
                properties: {
                    days: {
                        type: SchemaType.INTEGER,
                        description: 'Number of past days to inspect (1 to 30). Defaults to 30.'
                    }
                }
            }
        },
        {
            name: 'get_recent_commits',
            description: 'Fetch recent commit messages, repository names, and timestamps from GitHub.',
            parameters: {
                type: SchemaType.OBJECT,
                properties: {
                    limit: {
                        type: SchemaType.INTEGER,
                        description: 'Maximum number of recent commits to return (1 to 30). Defaults to 15.'
                    }
                }
            }
        }
    ]
}];

const answerStatsQuestion = async (question, username, toolHandlers) => {
    const model = getGeminiModel({
        tools: statsTools,
        systemInstruction: `You are DevPulse AI, a concise developer productivity assistant for GitHub user "${username}". Always call the provided tools to look up real activity data before answering questions about commits, PRs, repos, languages, or streaks. Never invent numbers or commit messages.`
    });

    const contents = [{ role: 'user', parts: [{ text: question }] }];
    let response = (await model.generateContent({ contents })).response;
    const toolsUsed = [];

    for (let step = 0; step < 4; step++) {
        const calls = response.functionCalls();
        if (!calls || calls.length === 0) {
            break;
        }

        const modelContent = response.candidates?.[0]?.content;
        if (modelContent) {
            contents.push(modelContent);
        }

        const functionResponses = [];
        for (const call of calls) {
            const handler = toolHandlers[call.name];
            toolsUsed.push(call.name);
            const toolResult = handler
                ? await handler(call.args || {})
                : { error: `Unknown tool: ${call.name}` };

            functionResponses.push({
                functionResponse: {
                    name: call.name,
                    response: toolResult
                }
            });
        }

        contents.push({ role: 'user', parts: functionResponses });
        response = (await model.generateContent({ contents })).response;
    }

    return {
        answer: response.text() || 'I could not generate an answer from your stats.',
        toolsUsed: [...new Set(toolsUsed)]
    };
};

module.exports = {
    generateWeeklyReport,
    generateStructuredWeeklyAnalysis,
    answerStatsQuestion
};
