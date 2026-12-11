# SplitLedger — Smart Expense & Group Settlement Platform

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) web application for managing shared expenses, splitting costs across multiple strategies, calculating exact individual balances, simplifying group debts, and tracking pending & completed settlements.

---

## Key Features

### Core Functionality
- **Group Management**: Create, edit, search, archive, and delete expense groups with custom categories and currencies (`USD`, `EUR`, `GBP`, `INR`, `CAD`, `AUD`, `JPY`).
- **Member & Role Management**: Add existing registered users or invite new members by email, assign `admin` / `member` roles, and prevent accidental removal of members with unsettled balances or pending settlements.
- **4 Expense-Sharing Methods**:
  - **Equal**: Automatic division with deterministic penny-remainder distribution.
  - **Exact**: Per-participant exact amounts validated against the expense total.
  - **Percentage**: Percentage allocation validated to 100% with Hamilton / largest-remainder rounding.
  - **Shares**: Weighted ratio splitting (e.g., `2:1:1`).
- **Automatic Balance & Debt Simplification Engine**:
  - Integer-cent arithmetic (`amountCents`) prevents floating-point drift so group balances always sum to zero.
  - Greedy minimum-cash-flow algorithm calculates the fewest transfers needed to settle all group balances.
- **Pending & Completed Settlements**:
  - Create immediate `completed` payments or `pending` payment requests awaiting confirmation.
  - Confirm (`completed`) or `cancelled` pending payments, or delete mistyped settlement records with instant balance recalculation.
- **Edit & Delete Integrity**: Editing or deleting any expense or settlement automatically recalculates group balances, refreshes suggested payouts, and invalidates caches.
- **Group-wise & Individual Summaries**: Personal cross-group overview, per-group member contribution tables (Paid, Share, Settled Paid, Settled Received, Net Balance), and individual activity feeds.

### Engineering & Bonus Capabilities
- **Redis Caching (`ioredis`)**: Caches expensive group balance aggregations and dashboard summaries (`X-Cache: HIT/MISS`) with automatic pattern invalidation on writes and seamless in-memory fallback when Redis is not running.
- **Authentication & Group RBAC**: JWT authentication, `bcryptjs` password hashing, and role-based checks (`admin` vs `member` vs expense/settlement creator).
- **Dashboard Analytics & Data Visualization**: Interactive SVG Category Donut Chart, Monthly Spending Trend Bar Chart, and Member Balance Distribution bars.
- **Advanced Search, Filtering & Pagination**: Filter expenses by search text, category, payer, split method, date range, amount range, sort order, and server-side pagination.
- **Security & Query Optimization**: `helmet`, `cors`, `express-rate-limit`, `compression`, Zod schema validation, NoSQL operator sanitization, and compound/text MongoDB indexes.
- **Modern Responsive UI/UX**: Light/dark theme toggle, native `<dialog>` modals, `:user-invalid` form validation, `@container`-query responsive tables, and toast notifications.
- **Docker & Docker Compose**: Ready-to-run multi-container setup (`mongodb`, `redis`, `backend`, `frontend` served by Nginx).

---

## Architecture & Folder Structure

```text
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── src/
│   │   ├── app.js                  # Express app, security middleware, routes
│   │   ├── server.js               # Startup & graceful shutdown
│   │   ├── config/                 # env, MongoDB (with optional MemoryServer), Redis
│   │   ├── models/                 # User, Group, Expense, Settlement schemas & indexes
│   │   ├── services/
│   │   │   ├── balanceService.js   # Integer-cent splits, aggregations, debt simplification
│   │   │   ├── cacheService.js     # Redis + in-memory fallback cache
│   │   │   └── seedService.js      # Idempotent demo dataset seeder
│   │   ├── middleware/             # JWT auth, group RBAC, Zod validation, sanitization, rate limit
│   │   ├── controllers/            # Auth, Dashboard, Groups, Expenses, Settlements
│   │   ├── routes/                 # REST route definitions
│   │   └── validators/             # Zod schemas
│   └── tests/                      # Unit & Supertest + MongoMemoryServer integration tests
└── frontend/
    ├── Dockerfile
    ├── nginx.conf                  # Reverse-proxies /api to backend
    └── src/
        ├── api/client.js           # Fetch API client with JWT injection
        ├── context/                # AuthContext & ToastContext
        ├── utils/                  # Currency formatting & live split preview calculator
        ├── components/             # Charts, ExpenseTable, native Dialog modals, AppShell
        └── pages/                  # AuthPage, DashboardPage, GroupsPage, GroupDetailPage, SettlementsPage
```

---

## Running Locally

### Option 1: Docker Compose (Recommended)
```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000/api/health`

### Option 2: Local Node.js Development
1. **Backend**:
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # If you don't have local MongoDB installed, set USE_IN_MEMORY_DB=true in .env
   npm run dev
   ```
2. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`. Click **"Explore Instant Demo Workspace"** on the sign-in screen to seed and log in as `alex@splitledger.dev` (`Password123!`), or register a new account.

---

## Running Tests & Production Build

```bash
# Backend unit + full API integration tests (uses MongoMemoryServer)
cd backend
npm test

# Frontend production bundle check
cd frontend
npm run build
```

---

## Core API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health status of API, MongoDB, and Redis |
| `POST` | `/api/auth/register` | Register account (or claim invited email) |
| `POST` | `/api/auth/login` | Sign in with email & password |
| `POST` | `/api/auth/demo-login` | Seed demo dataset & sign in |
| `GET` | `/api/dashboard` | User dashboard analytics & group summaries |
| `GET/POST` | `/api/groups` | List user's groups / Create group |
| `GET/PATCH/DELETE` | `/api/groups/:groupId` | Group summary & details / Update / Delete |
| `POST/PATCH/DELETE` | `/api/groups/:groupId/members/:userId` | Add member / Update role / Remove member |
| `GET/POST` | `/api/groups/:groupId/expenses` | Search, filter & paginate expenses / Create expense |
| `PUT/DELETE` | `/api/groups/:groupId/expenses/:expenseId` | Edit or delete expense & recalculate balances |
| `GET/POST` | `/api/groups/:groupId/settlements` | List group settlements / Record or request settlement |
| `PATCH/DELETE` | `/api/groups/:groupId/settlements/:settlementId` | Confirm, cancel, edit, or delete settlement |
| `GET` | `/api/settlements/my` | Cross-group pending/completed settlements & suggested payouts |
