import { useState } from 'react'
import axios from 'axios'
import Navbar from '../components/Navbar'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

const BREAKDOWN_META = [
    { key: 'feature', label: 'Features', color: '#2ea043' },
    { key: 'bugfix', label: 'Bugfixes', color: '#f85149' },
    { key: 'refactor', label: 'Refactor', color: '#a371f7' },
    { key: 'testing', label: 'Testing', color: '#1f6feb' },
    { key: 'docs', label: 'Docs', color: '#d29922' },
    { key: 'chore', label: 'Chores', color: '#8b949e' }
]

const SUGGESTED_QUESTIONS = [
    'Which repo did I focus on most recently?',
    'Summarize my recent commit themes',
    'How is my PR open vs merge rate?'
]

const RISK_COLOR = {
    Low: '#3fb950',
    Moderate: '#d29922',
    High: '#f85149'
}

function Report({ user }) {
    const [reportData, setReportData] = useState(null)
    const [loading, setLoading] = useState(false)
    const [emailLoading, setEmailLoading] = useState(false)
    const [emailMsg, setEmailMsg] = useState('')

    const [question, setQuestion] = useState('')
    const [askLoading, setAskLoading] = useState(false)
    const [askResult, setAskResult] = useState(null)
    const [askError, setAskError] = useState('')

    const authHeaders = () => ({
        Authorization: `Bearer ${localStorage.getItem('token')}`
    })

    const handleGetReport = async (refresh = false) => {
        setLoading(true)
        if (refresh) setEmailMsg('')
        try {
            const res = await axios.get(
                `${API}/api/report/weekly${refresh ? '?refresh=true' : ''}`,
                { headers: authHeaders() }
            )
            setReportData(res.data)
        } catch (err) {
            setReportData({ report: err.response?.data?.message || `Failed to generate report (${err.response?.status || err.message}).` })
        } finally {
            setLoading(false)
        }
    }

    const handleSendEmail = async () => {
        setEmailLoading(true)
        setEmailMsg('')
        try {
            const res = await axios.post(
                `${API}/api/report/email`,
                {},
                { headers: authHeaders() }
            )
            setEmailMsg(res.data.message)
        } catch (err) {
            setEmailMsg(err.response?.data?.message || `Failed to send email (${err.response?.status || err.message}).`)
        } finally {
            setEmailLoading(false)
        }
    }

    const handleAsk = async (promptText) => {
        const q = (promptText ?? question).trim()
        if (!q) return
        setQuestion(q)
        setAskLoading(true)
        setAskError('')
        try {
            const res = await axios.post(
                `${API}/api/report/ask`,
                { question: q },
                { headers: authHeaders() }
            )
            setAskResult(res.data)
        } catch (err) {
            setAskError(err.response?.data?.message || `Failed to query DevPulse AI (${err.response?.status || err.message}).`)
        } finally {
            setAskLoading(false)
        }
    }

    const breakdownEntries = reportData?.breakdown
        ? BREAKDOWN_META.filter(item => (reportData.breakdown[item.key] || 0) > 0)
        : []

    return (
        <div style={{ minHeight: '100vh', backgroundColor: '#0d1117' }}>
            <Navbar user={user} />

            <div style={{
                padding: '30px',
                maxWidth: '860px',
                margin: '0 auto'
            }}>
                <h2 style={{ color: '#e6edf3', marginBottom: '8px' }}>
                    Weekly AI Report
                </h2>
                <p style={{ color: '#8b949e', marginBottom: '24px' }}>
                    Structured engineering breakdown, focus insights, and tool-grounded AI assistant.
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                    <button
                        onClick={() => handleGetReport(false)}
                        disabled={loading}
                        style={{
                            backgroundColor: '#1f6feb',
                            color: 'white',
                            border: 'none',
                            padding: '12px 22px',
                            borderRadius: '8px',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            opacity: loading ? 0.7 : 1,
                            fontSize: '0.95rem'
                        }}
                    >
                        {loading ? 'Analyzing...' : reportData ? 'Load Cached Report' : 'Generate Report'}
                    </button>

                    {reportData && (
                        <button
                            onClick={() => handleGetReport(true)}
                            disabled={loading}
                            style={{
                                backgroundColor: '#21262d',
                                color: '#e6edf3',
                                border: '1px solid #30363d',
                                padding: '12px 18px',
                                borderRadius: '8px',
                                cursor: loading ? 'not-allowed' : 'pointer',
                                opacity: loading ? 0.7 : 1,
                                fontSize: '0.95rem'
                            }}
                        >
                            Regenerate
                        </button>
                    )}

                    {reportData?.report && (
                        <button
                            onClick={handleSendEmail}
                            disabled={emailLoading}
                            style={{
                                backgroundColor: '#238636',
                                color: 'white',
                                border: 'none',
                                padding: '12px 22px',
                                borderRadius: '8px',
                                cursor: emailLoading ? 'not-allowed' : 'pointer',
                                opacity: emailLoading ? 0.7 : 1,
                                fontSize: '0.95rem'
                            }}
                        >
                            {emailLoading ? 'Sending...' : 'Send to Email'}
                        </button>
                    )}
                </div>

                {emailMsg && (
                    <p style={{
                        marginTop: '12px',
                        color: emailMsg.includes('Failed') ? '#f78166' : '#3fb950',
                        fontSize: '0.9rem'
                    }}>
                        {emailMsg}
                    </p>
                )}

                {loading && (
                    <div style={{ marginTop: '24px', color: '#8b949e', fontSize: '0.95rem' }}>
                        Analyzing commits, PRs, and weekly stats with Gemini AI...
                    </div>
                )}

                {reportData?.report && !loading && (
                    <div style={{
                        marginTop: '24px',
                        backgroundColor: '#161b22',
                        border: '1px solid #30363d',
                        borderLeft: '4px solid #1f6feb',
                        borderRadius: '10px',
                        padding: '24px',
                        color: '#e6edf3'
                    }}>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '8px',
                            marginBottom: '16px'
                        }}>
                            <span style={{ color: '#8b949e', fontSize: '0.8rem' }}>
                                🤖 Gemini Structured Analysis {reportData.cached ? '• Cached for this week' : '• Freshly generated'}
                            </span>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                {typeof reportData.focusScore === 'number' && (
                                    <span style={{
                                        backgroundColor: '#21262d',
                                        border: '1px solid #30363d',
                                        borderRadius: '999px',
                                        padding: '4px 10px',
                                        fontSize: '0.8rem',
                                        color: '#58a6ff'
                                    }}>
                                        Focus Score: {reportData.focusScore}/100
                                    </span>
                                )}
                                {reportData.burnoutRisk && (
                                    <span style={{
                                        backgroundColor: '#21262d',
                                        border: '1px solid #30363d',
                                        borderRadius: '999px',
                                        padding: '4px 10px',
                                        fontSize: '0.8rem',
                                        color: RISK_COLOR[reportData.burnoutRisk] || '#8b949e'
                                    }}>
                                        Burnout Risk: {reportData.burnoutRisk}
                                    </span>
                                )}
                            </div>
                        </div>

                        <p style={{ lineHeight: '1.75', fontSize: '0.95rem', whiteSpace: 'pre-wrap', margin: 0 }}>
                            {reportData.report}
                        </p>

                        {breakdownEntries.length > 0 && (
                            <div style={{ marginTop: '22px', paddingTop: '18px', borderTop: '1px solid #30363d' }}>
                                <div style={{ color: '#8b949e', fontSize: '0.82rem', marginBottom: '10px' }}>
                                    Semantic Work Breakdown ({reportData.commitSampleCount || 0} recent commits analyzed)
                                </div>
                                <div style={{
                                    display: 'flex',
                                    height: '10px',
                                    borderRadius: '999px',
                                    overflow: 'hidden',
                                    backgroundColor: '#21262d',
                                    marginBottom: '12px'
                                }}>
                                    {breakdownEntries.map(item => (
                                        <div
                                            key={item.key}
                                            style={{
                                                width: `${reportData.breakdown[item.key]}%`,
                                                backgroundColor: item.color
                                            }}
                                            title={`${item.label}: ${reportData.breakdown[item.key]}%`}
                                        />
                                    ))}
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                                    {breakdownEntries.map(item => (
                                        <span key={item.key} style={{ fontSize: '0.82rem', color: '#c9d1d9', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: item.color, display: 'inline-block' }} />
                                            {item.label}: {reportData.breakdown[item.key]}%
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {reportData.highlights?.length > 0 && (
                            <div style={{ marginTop: '18px', paddingTop: '16px', borderTop: '1px solid #30363d' }}>
                                <div style={{ color: '#8b949e', fontSize: '0.82rem', marginBottom: '8px' }}>
                                    Engineering Highlights
                                </div>
                                <ul style={{ margin: 0, paddingLeft: '18px', color: '#c9d1d9', fontSize: '0.9rem', lineHeight: '1.6' }}>
                                    {reportData.highlights.map((item, idx) => (
                                        <li key={idx}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {reportData.anomalies?.length > 0 && (
                            <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #30363d' }}>
                                <div style={{ color: '#d29922', fontSize: '0.82rem', marginBottom: '6px' }}>
                                    Pattern & Anomaly Alerts
                                </div>
                                <ul style={{ margin: 0, paddingLeft: '18px', color: '#c9d1d9', fontSize: '0.88rem', lineHeight: '1.6' }}>
                                    {reportData.anomalies.map((item, idx) => (
                                        <li key={idx}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                )}

                {/* Ask DevPulse AI (Tool-Calling Assistant) */}
                <div style={{
                    marginTop: '30px',
                    backgroundColor: '#161b22',
                    border: '1px solid #30363d',
                    borderRadius: '10px',
                    padding: '24px'
                }}>
                    <h3 style={{ color: '#e6edf3', margin: '0 0 6px 0', fontSize: '1.05rem' }}>
                        Ask DevPulse AI
                    </h3>
                    <p style={{ color: '#8b949e', fontSize: '0.85rem', margin: '0 0 14px 0' }}>
                        Uses Gemini function calling to query your MongoDB stats and GitHub commits before answering.
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
                        {SUGGESTED_QUESTIONS.map((q) => (
                            <button
                                key={q}
                                type="button"
                                onClick={() => handleAsk(q)}
                                disabled={askLoading}
                                style={{
                                    backgroundColor: '#21262d',
                                    color: '#c9d1d9',
                                    border: '1px solid #30363d',
                                    borderRadius: '999px',
                                    padding: '6px 12px',
                                    fontSize: '0.8rem',
                                    cursor: askLoading ? 'not-allowed' : 'pointer'
                                }}
                            >
                                {q}
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault()
                            handleAsk()
                        }}
                        style={{ display: 'flex', gap: '10px' }}
                    >
                        <input
                            type="text"
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            placeholder="Ask about your commits, PRs, languages, or active repos..."
                            style={{
                                flex: 1,
                                backgroundColor: '#0d1117',
                                color: '#e6edf3',
                                border: '1px solid #30363d',
                                borderRadius: '8px',
                                padding: '10px 14px',
                                fontSize: '0.92rem'
                            }}
                        />
                        <button
                            type="submit"
                            disabled={askLoading || !question.trim()}
                            style={{
                                backgroundColor: '#1f6feb',
                                color: 'white',
                                border: 'none',
                                padding: '10px 18px',
                                borderRadius: '8px',
                                cursor: askLoading || !question.trim() ? 'not-allowed' : 'pointer',
                                opacity: askLoading || !question.trim() ? 0.65 : 1,
                                fontSize: '0.92rem'
                            }}
                        >
                            {askLoading ? 'Thinking...' : 'Ask'}
                        </button>
                    </form>

                    {askError && (
                        <p style={{ color: '#f85149', fontSize: '0.88rem', marginTop: '12px' }}>
                            {askError}
                        </p>
                    )}

                    {askResult && !askLoading && (
                        <div style={{
                            marginTop: '16px',
                            padding: '16px',
                            backgroundColor: '#0d1117',
                            border: '1px solid #30363d',
                            borderRadius: '8px',
                            color: '#e6edf3',
                            fontSize: '0.92rem',
                            lineHeight: '1.65',
                            whiteSpace: 'pre-wrap'
                        }}>
                            {askResult.toolsUsed?.length > 0 && (
                                <div style={{ color: '#58a6ff', fontSize: '0.78rem', marginBottom: '8px' }}>
                                    Tools invoked: {askResult.toolsUsed.join(', ')}
                                </div>
                            )}
                            {askResult.answer}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default Report
