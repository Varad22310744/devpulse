# DevPulse

> AI-powered developer productivity & engineering analytics platform that ingests GitHub activity, classifies commit history with Gemini Structured Outputs, and provides a tool-calling AI assistant.

## Live Demo
- **Frontend:** https://devpulse-silk.vercel.app/
- **Backend:** https://devpulse-backend-1gg4.onrender.com

## Features

- **GitHub OAuth** — One-click authentication via Passport.js & JWT
- **Activity Dashboard** — Commits, coding streaks, active days, and PR metrics
- **Contribution Heatmap & Charts** — 30-day commit history, language breakdown, and top repositories
- **Semantic Commit & PR Analysis (Structured Output)** — Gemini classifies recent commit messages into `feature`, `bugfix`, `refactor`, `testing`, `docs`, and `chore` percentages, plus computes a **Focus Score (0–100)**, **Burnout Risk**, engineering highlights, and anomaly alerts
- **Tool-Calling "Ask DevPulse AI" Assistant** — Natural-language analytics powered by Gemini Function Calling (`get_activity_summary`, `get_language_breakdown`, `get_recent_commits`) grounded in live MongoDB and GitHub data
- **Weekly Report Caching** — Caches generated weekly analyses per user/week in MongoDB (`Report` model) to minimize latency and LLM token usage, with on-demand `?refresh=true` regeneration
- **Email Digest** — Weekly productivity digest delivered via Resend HTTP API (with SendGrid & Nodemailer fallback)
- **Automated Ingestion** — Daily `node-cron` job fetches and persists GitHub activity

## Tech Stack

**Frontend:** React 19, Vite, Tailwind CSS, Chart.js, Recharts, Axios, React Router

**Backend:** Node.js, Express 5, Passport.js (`passport-github2`), JWT, `node-cron`

**Database:** MongoDB Atlas, Mongoose

**AI & APIs:** Google Gemini API (`@google/generative-ai` — Structured Outputs & Function Calling), GitHub REST API, Resend HTTP API

**Deployment:** Vercel (Frontend), Render (Backend)

## Architecture

```text
User → GitHub OAuth (Passport.js / JWT) → React Dashboard
                                              │
Daily Cron / Manual Fetch → GitHub REST API → MongoDB (Stats, User, Report)
                                              │
     ┌────────────────────────────────────────┴────────────────────────────────────────┐
     ▼                                                                                 ▼
GET /api/report/weekly                                                        POST /api/report/ask
  ├─ Check MongoDB Report cache (userId + weekKey)                              └─ Gemini Function Calling
  ├─ Fetch recent commit messages via GitHub API                                   ├─ get_activity_summary
  └─ Gemini Structured Output (JSON schema) → Save & return                        ├─ get_language_breakdown
                                                                                   └─ get_recent_commits
```

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB Atlas account
- GitHub OAuth App
- Gemini API key
- Resend API key (or SendGrid / Gmail App Password)

### Installation

```bash
git clone https://github.com/Varad22310744/devpulse
cd devpulse
```

**Backend setup**
```bash
cd server
npm install
cp .env.example .env
# Fill in your .env values
node index.js
```

**Frontend setup**
```bash
cd client
npm install
npm run dev
```

### Environment Variables (`server/.env`)

```env
MONGODB_URI=
JWT_SECRET=
CLIENT_URL=
PORT=5000
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
RESEND_API_KEY=
EMAIL_USER=
EMAIL_PASS=
SENDGRID_API_KEY=
```

## API Endpoints

**Auth**
- `GET  /api/auth/github` — GitHub OAuth login
- `GET  /api/auth/github/callback` — OAuth callback
- `GET  /api/auth/logout` — Logout
- `GET  /api/auth/me` — Current authenticated user

**Stats**
- `GET  /api/stats/dashboard` — Full dashboard metrics & streak
- `GET  /api/stats/commits` — 30-day commit history
- `GET  /api/stats/languages` — Aggregated language breakdown
- `POST /api/stats/fetch` — Manual GitHub stats ingestion

**AI Reports & Assistant**
- `GET  /api/report/weekly` — Cached AI weekly report + semantic breakdown (`?refresh=true` to regenerate)
- `POST /api/report/ask` — Tool-calling AI assistant (`{ "question": "..." }`)
- `POST /api/report/email` — Send weekly HTML email digest

## Author

**Varad Bhatagalikar**
- GitHub: [@Varad22310744](https://github.com/Varad22310744)
- LinkedIn: [varad-bhatagalikar](https://linkedin.com/in/varad-bhatagalikar-66b692318)
