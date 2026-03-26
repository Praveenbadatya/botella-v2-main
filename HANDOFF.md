# Botella V2 — India Team Handoff
**From: Anu (CEO) | Date: March 23, 2026**
**To: Aravind & Varun @ Techmaticsys**

---

## What is Botella?

Botella is an AI-powered business intelligence chatbot for liquor stores. Store owners ask questions in plain English ("What are my top sellers?", "What needs reordering?") and get instant answers from their actual sales/inventory data.

**Business model:** Revenue share with Bottlecapps (1,300+ liquor stores). Each store gets their own Botella instance connected to their data.

---

## V1 → V2: What Changed

### Architecture Changes
| | V1 | V2 |
|---|---|---|
| **Structure** | Single monolithic file | Separated backend + frontend |
| **Backend** | Express embedded in one file | `backend/` — Express + PostgreSQL + Claude API |
| **Frontend** | Embedded in same project | `frontend/` — Standalone React app (create-react-app) |
| **Auth** | Basic hardcoded | JWT-based with store-specific tokens + multi-database routing |
| **Chat** | Basic request/response | SSE streaming (real-time token-by-token response) |
| **AI Model** | Claude (basic prompting) | Claude Sonnet with function-calling + keyword routing + SQL fallback |
| **Multi-store** | Single store | 3 stores with full data isolation |

### Backend Changes (V1 → V2)
| Feature | V1 | V2 |
|---|---|---|
| **Query handling** | `run_sql` only (freeform SQL for everything) | 6 specialized functions + `run_sql` fallback |
| **Functions** | 1 (run_sql) | 11 total: run_sql, list_distinct_values, describe_table, customer_analysis, category_performance, margin_analysis + 5 keyword-routed (top sellers, reorder, slow movers, revenue, inventory) |
| **Routing** | Claude decides every query | Fast keyword router tries first → falls back to Claude function-calling → falls back to raw SQL |
| **Speed** | Every query hits Claude API | Keyword queries skip Claude entirely — direct DB query |
| **Safety** | Basic | `isSafeQuery()` blocks writes + `validateStoreFilter()` ensures store isolation |
| **Streaming** | No | SSE streaming with status updates ("Querying database...", "Analyzing results...") |
| **Schema caching** | No | Database schema cached on startup — not sent to Claude every query |
| **Multi-DB** | No | JWT contains `db` field → routes to correct PostgreSQL database per store |

### Frontend Changes (V1 → V2)
| Feature | V1 | V2 |
|---|---|---|
| **Design** | Basic/plain | Professional dark theme (Aegean design spec) |
| **Colors** | Default | Blue accent (#0284c7), dark gray backgrounds, Inter font |
| **Chat bubbles** | Plain text | Styled bubbles — user (blue, right-aligned), assistant (gray, left-aligned) |
| **Tables** | Basic HTML | Styled data tables with color-coded numbers (green=positive, red=negative) |
| **Follow-ups** | None | Suggested follow-up question chips after each response |
| **Conversations** | Single thread | Multi-conversation with sidebar, history, rename, delete |
| **Voice input** | None | Voice mic button (Web Speech API) |
| **Login** | Simple form | Store selector cards with store names/addresses |
| **Responsive** | No | Tablet-first responsive design (sidebar collapses on mobile) |
| **Streaming UI** | No | Real-time typing indicator + token-by-token text rendering |
| **Theme** | Light only | Dark mode default, light mode toggle |

### What Stayed the Same
- PostgreSQL database (same schema, same data)
- Claude API for AI responses (Anthropic)
- Core concept: natural language → SQL → formatted answer
- Store data: Joe Canal's 3 locations

---

## Project Structure

```
botella-handoff/
├── backend/
│   ├── server.js              # Express server (port 3001)
│   ├── config/
│   │   └── index.js           # App configuration
│   ├── agents/
│   │   ├── fast-store-agent.js # AI agent with function-calling
│   │   ├── fast-router.js     # Keyword router (skips AI for common queries)
│   │   ├── function-registry.js # Function registration system
│   │   └── sql-fallback.js    # Freeform SQL fallback
│   ├── functions/             # 11 business functions
│   │   ├── p0-revenue-summary.js
│   │   ├── p0-reorder.js
│   │   ├── p1-top-sellers.js
│   │   ├── p1-slow-movers.js
│   │   ├── p1-customer-intelligence.js
│   │   ├── p1-category-performance.js
│   │   ├── p1-margin-analysis.js
│   │   ├── p1-product-search.js
│   │   └── ... (see functions/ folder)
│   ├── routes/
│   │   └── auth.js            # Login endpoint (username/password → JWT)
│   └── utils/
│       ├── errors.js
│       ├── money.js
│       └── smart-dates.js     # Intelligent date range detection
├── frontend/
│   ├── src/
│   │   ├── App.js             # Router setup
│   │   ├── pages/
│   │   │   ├── LoginPage.js   # Store selector + auth
│   │   │   ├── ChatPage.js    # Main chat interface
│   │   │   └── LandingPage.js # Marketing landing page
│   │   ├── components/
│   │   │   ├── Sidebar.js     # Conversation history sidebar
│   │   │   ├── VoiceMicButton.js
│   │   │   ├── DailySummary.js
│   │   │   └── SuggestionsPopup.js
│   │   └── utils/
│   │       └── storage.js     # localStorage conversation management
│   └── package.json
├── HANDOFF.md                 # This file
└── DESIGN_SPEC.md             # UI/UX design specification
```

---

## How to Run Locally

### Prerequisites
- Node.js 18+
- PostgreSQL with `spiritscorp_restored` and `spirits_restored` databases loaded

### Backend
```bash
cd backend
npm install
node server.js
# Runs on http://localhost:3001
```

### Frontend
```bash
cd frontend
npm install
npm start
# Runs on http://localhost:3002
```

### Test Login
| Username | Password | Store | Database |
|----------|----------|-------|----------|
| store1 | botella123 | Joe Canal's Discount Liquor | spiritscorp_restored |
| store2 | botella123 | Joe Canal's Rio Grande | spiritscorp_restored |
| store3 | botella123 | Joe Canal's Cape May | spiritscorp_restored |


### Environment Variables
```bash
# Backend needs:
ANTHROPIC_API_KEY=sk-ant-...    # Claude API key (required)
DATABASE_URL=postgresql://...    # Primary PostgreSQL connection
# Or individual DB configs in database/connection.js
```

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/login` | No | Login → returns JWT |
| GET | `/health` | No | Server health check |
| POST | `/api/chat` | JWT | Chat endpoint (SSE streaming) |
| GET | `/api/insights/*` | JWT | Pre-built insights |
| GET | `/api/summary/*` | JWT | Daily summaries |

### Chat Request
```json
POST /api/chat
Headers: { "Authorization": "Bearer <jwt>", "Content-Type": "application/json" }
Body: { "query": "What are the top selling products?" }
```

### Chat Response (SSE Stream)
```
data: {"type":"status","text":"Querying database..."}
data: {"type":"delta","text":"Here are your "}
data: {"type":"delta","text":"top sellers..."}
data: {"type":"done","metadata":{...},"followups":["Show inventory levels","Compare to last month"]}
```

---

## What India Team Should Do This Week

### Monday (Day 1)
1. Clone the repo, run locally, verify both backend + frontend work
2. Test all 3 store logins
3. Ask 10 different questions, verify answers make sense

### Tuesday-Wednesday (Days 2-3)
4. Dockerize backend + frontend
5. Deploy to staging (Railway/Render/AWS — your choice)
6. Set up proper environment variable management
7. Replace hardcoded passwords with bcrypt hashing

### Thursday-Friday (Days 4-5)
8. SSL/HTTPS on staging URL
9. Database connection pooling + SSL
10. Basic error monitoring (Sentry free tier)
11. Share staging URL with Anu for testing

---

## 10 Test Questions (all verified working)

1. "How did we do last month?" → Revenue summary with growth %
2. "What are the slowest moving products?" → Low-turnover inventory
3. "Give me customer analysis" → Top customers, segments, basket size
4. "Search for bourbon products" → Product search with details
5. "What is the average transaction value?" → Avg basket calculation
6. "Show me top selling products" → Revenue-ranked product list
7. "What needs to be reordered?" → Below-minimum stock items
8. "What is our total inventory value?" → Full inventory valuation
9. "How many products do we have?" → SKU count
10. "Show me profit margins by category" → Category-level margin analysis

All 10 return real data from the database. No hallucination — Claude writes SQL, database returns results, Claude formats the answer.

---

---

*Built with: Node.js, Express, React, PostgreSQL, Claude API (Anthropic), SSE Streaming*
