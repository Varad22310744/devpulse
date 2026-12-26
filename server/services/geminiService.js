const { GoogleGenerativeAI } = require('@google/generative-ai');

let model;

const getGeminiModel = () => {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error('GEMINI_API_KEY is not configured.');
    }

    if (!model) {
        const gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        model = gemini.getGenerativeModel({ model: 'gemini-3.5-flash' });
    }

    return model;
};

const generateWeeklyReport = async (weeklyStats, username) => {
    try {
        const statsText = weeklyStats.map(day => `
      Date: ${new Date(day.date).toDateString()}
      Commits: ${day.commits}
      PRs Opened: ${day.prsOpened}
      PRs Merged: ${day.prsMerged}
      Active Repos: ${day.reposActive?.join(', ') || 'none'}
    `).join('\n---\n');

        const prompt = `
            You are a developer productivity coach analyzing GitHub activity.
            
            Developer username: ${username}
            Here is their GitHub activity for the past 7 days:
            
            ${statsText}
            
            Generate a concise weekly productivity report that includes:
            1. Overall summary of the week (2-3 sentences)
            2. Best performing day and why
            3. Streak and consistency observations
            4. One specific actionable tip to improve next week
            
            Keep the tone friendly, motivating and professional.
            Keep total response under 200 words.
          `;

        const result = await getGeminiModel().generateContent(prompt);
        return result.response.text() || 'Could not generate report.';

    } catch (error) {
        console.error('Gemini error:', error.message);
        return 'Could not generate report at this time. Please try again later.';
    }
};

module.exports = { generateWeeklyReport };