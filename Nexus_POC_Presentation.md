# Nexus — Internal Operations & Training Platform
### POC Presentation Document
**Softage Information Technology**
*Prepared: June 2026*

---

## Slide 1 — Title

**Nexus**
*Internal Operations & Training Platform*
Softage Information Technology

---

## Slide 2 — Problem Statement

- Employee management, training, and team coordination were siloed across multiple disconnected tools
- No unified platform for evaluations, attendance tracking, and data progression
- Lack of structured internal communication — shift-handover knowledge was lost
- Manual task tracking with no visibility into team workloads
- Repeated context-switching reduced productivity across all roles

---

## Slide 3 — What is Nexus?

A **centralized internal platform** for all Softage employees that:

- Consolidates team, task, training, attendance, and evaluation workflows
- Provides structured internal forums for knowledge sharing
- Tracks employee growth and data progression over time
- Enforces fine-grained role-based access across all modules
- Integrates with enterprise tools already in use — Zoho People and Metabase

---

## Slide 4 — Core Modules Overview

*(Screenshot: Home Dashboard — full platform view)*

| Module | Purpose |
|---|---|
| Home Dashboard | Personalized entry point per role |
| Forums | Threaded internal discussions & announcements |
| Boards | Kanban task & project management |
| Training | Learning Management System (LMS) |
| Evaluations | Performance reviews & analytics |
| Data Progression | Employee growth tracking |
| Attendance | Attendance monitoring & reporting |
| Teams | Team allocation & member statistics |
| Users (Admin) | User and role management |
| Reports | Integrated analytics dashboards |

---

## Slide 5 — Module: Forums

*(Screenshot: Forums listing / post thread view)*

- Category-based discussion boards for structured internal communication
- Threaded comments with rich text formatting (TipTap editor — bold, lists, embeds)
- **Scheduled posts** — Firebase Cloud Function publishes posts automatically (runs every minute)
- Forum moderation with ownership-based delete and admin override
- Role-gated write permissions — only authorised users can create categories or moderate

---

## Slide 6 — Module: Boards (Task Management)

*(Screenshot: Kanban board view)*

- Kanban-style boards with lists and draggable task cards
- Task-level comments, member assignments, and due dates
- Board-specific analytics — task completion rates, member activity
- Membership-based access — only board members can view or edit
- Firestore security rules enforce board ownership server-side

---

## Slide 7 — Module: Training (LMS)

*(Screenshot: Training dashboard / course view)*

- Training content delivery with YouTube video integration
- YouTube metadata auto-fetched via internal API endpoint
- Progress tracking per trainee
- Role-gated content — only assigned trainees and trainers see relevant modules
- Invitations sent automatically via email (Gmail/Nodemailer integration)

---

## Slide 8 — Module: Evaluations & Data Progression

*(Screenshot: Evals dashboard / Data Progression charts)*

- Evaluation dashboards per eval type with drill-down views
- Rich chart visualisations via Recharts and Chart.js
- Data Progression module tracks employee performance metrics over time
- Metabase integration — CSV data imported directly via internal API
- Exportable reports — PDF via html2pdf.js, Excel via XLSX

---

## Slide 9 — Module: Attendance & Teams

*(Screenshot: Attendance table / Teams page)*

**Attendance**
- Employee attendance monitoring with daily and weekly views
- Admin-level reporting with data export

**Teams**
- Team allocation and member management
- Team-level statistics and workload distribution
- Zoho People sync — employee data pulled via Zoho API

---

## Slide 10 — Module: Admin — User Management

*(Screenshot: Users admin panel)*

- Full user listing with role assignment controls
- Create employee records synced directly to Zoho People
- Granular permission assignment per user type
- Admin-only access enforced at both UI (PermissionGate component) and API levels

---

## Slide 11 — Tech Stack

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| Next.js | 14.2.5 | React framework with SSR and API routes |
| React | 18.3.1 | UI component library |
| TypeScript | 5.5.4 | Static typing |
| Tailwind CSS | 3.4.7 | Utility-first styling |
| Radix UI / Headless UI | Latest | Accessible UI primitives |
| Framer Motion | 11.3.21 | Animations and transitions |
| TipTap | 2.5.9 | Rich text editor |
| Lucide React | Latest | Icon system |

### State Management & Data Fetching
| Technology | Version | Purpose |
|---|---|---|
| TanStack React Query | 5.51.21 | Server state management & client-side cache |
| Zustand | 4.5.4 | Lightweight client UI state |
| Redux Toolkit | 2.2.7 | Global state where needed |
| Axios | 1.7.3 | HTTP client |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| Next.js API Routes | 14.2.5 | Serverless API endpoints |
| Firebase Admin SDK | 12.3.0 | Server-side Firebase access |
| Node.js | 22 | Runtime for Cloud Functions |
| Iron Session | 8.0.3 | Encrypted server-side sessions |
| Nodemailer | 6.9.14 | Email delivery via Gmail SMTP |

### Database & Cloud
| Technology | Purpose |
|---|---|
| Firebase Firestore | Primary document database |
| Firebase Realtime Database | Live collections and pub/sub |
| Firebase Cloud Storage | File and image uploads |
| Firebase Auth | Identity provider |
| Firebase Cloud Functions | Scheduled background jobs |

### Integrations
| Integration | Purpose |
|---|---|
| Zoho People API | HR employee data sync |
| Metabase | Analytics and CSV data imports |
| Gmail / Nodemailer | Email invitations |
| YouTube Data API | Training video metadata |
| Google OAuth | Single Sign-On |

### Utilities
| Package | Purpose |
|---|---|
| date-fns | Date formatting |
| DOMPurify | Rich text sanitization |
| Sharp | Server-side image processing |
| XLSX | Excel report export |
| html2pdf.js | PDF report export |
| Recharts / Chart.js | Data visualizations |

---

## Slide 12 — Caching Strategy

*(Screenshot: Architecture diagram or API response time comparison)*

### Server-Side Cache — Redis
- Redis layer sits in front of Firestore for high-read API routes
- Frequently accessed data (user roles, team lists, eval summaries) cached with configurable TTL
- Reduces Firestore read costs and improves API response times significantly
- Cache invalidated on write operations — create, update, delete

### Client-Side Cache — TanStack React Query
- All server data fetched through typed React Query hooks with stale-while-revalidate strategy
- `staleTime` and `cacheTime` tuned per data type
- Background refetch keeps the UI fresh without full page reloads
- Optimistic updates for task state changes in the Boards module
- Deduplication — identical concurrent queries share a single network request

**Cache TTL by Module**

| Module | staleTime | Behaviour |
|---|---|---|
| Boards | 30 seconds | Frequent changes — refetch often |
| Training | 5 minutes | Content changes rarely |
| Evaluations | 2 minutes | Periodic data updates |
| Attendance | 1 minute | Near-real-time accuracy required |

### Firestore Offline Persistence
- 100MB persistent local cache — platform remains functional without network
- Multi-tab synchronisation via Firestore's persistent tab manager

---

## Slide 13 — Authentication & Session Management

*(Screenshot: Login page)*

### Authentication Flow

```
1. User navigates to /auth/login
2. Clicks "Login with Google"
3. Google OAuth popup — Firebase Auth (signInWithPopup)
4. Firebase validates the ID token server-side via Admin SDK
5. /api/session POST creates a signed, encrypted Iron Session cookie
6. Cookie is HTTP-only — inaccessible to JavaScript (XSS-safe)
7. Session expires after 24 hours
8. Logout calls /api/session DELETE — cookie cleared server-side
```

### Why Iron Session?
- Session is self-contained in a signed, encrypted cookie — no session store infrastructure needed
- HTTP-only flag prevents XSS-based token theft
- Works natively with Next.js API Routes — no additional server required
- Combined with Redis cache for fast session-adjacent data lookups

### Session Payload
```
{
  userId:     string
  userType:   string   (role)
  email:      string
  name:       string
  photoURL:   string
  access:     string
  isLoggedIn: boolean
  expiresAt:  number   (Unix timestamp)
}
```

---

## Slide 14 — Role-Based Access Control (RBAC)

*(Screenshot: Admin panel / role-restricted UI element)*

### 7 Distinct Roles

| Role | Permission Level |
|---|---|
| Admin | 5 — full access |
| Domain Expert TL | 3 — team lead access |
| Domain Expert | 2 — standard access |
| In-House Team TL | 3 — team lead access |
| In-House Team | 2 — standard access |
| Agent Trainer TL | 3 — team lead access |
| Agent Trainer | 2 — standard access |

### How RBAC Works

**Permission Matrix** (`/config/permissions-matrix.ts`)
- Central source of truth defining what each role can do per module
- Covers boards, tasks, forums, training, evaluations, attendance, teams, users, reports

**Zustand RBAC Store** (`useRBACStore`)
- Hydrated at login from session + permission matrix
- All permission checks run synchronously in-memory — zero latency
- Stable object references prevent unnecessary component re-renders

**PermissionGate Component**
- Wraps any UI element
- Element is hidden or shown at render time based on the user's role
- No flicker — permission state is available before first render

**AuthGuard Component**
- Wraps entire routes
- Redirects unauthorised users before the page mounts

**Firestore Security Rules**
- Server-side enforcement — a user cannot bypass UI controls with direct API calls
- Board membership checks, ownership-based delete, forum moderation rules all enforced at the database level

---

## Slide 15 — Data Fetching — TanStack React Query

*(Screenshot: Network tab or boards module loading state)*

### Why React Query?
- Cleanly separates **server state** (remote data) from **client state** (UI state)
- Built-in loading, error, and empty states remove boilerplate from every component
- Automatic background refetching keeps data fresh without manual polling
- Request deduplication — identical queries across components share one network call

### How It's Used in Nexus
- Each module has its own `_queries/` folder with fully typed query hooks
- Example: `useBoard(id)` fetches board metadata, lists, and tasks as a composed query
- Mutations (create task, post comment) use `useMutation` with automatic cache invalidation on success
- Combined with **Zustand** for local UI state — selected filters, modal open/close, draft state

### Query Architecture Per Module

```
boards/
  _queries/
    useBoard.ts        → fetch single board with lists + tasks
    useBoards.ts       → fetch all boards the user is a member of
    useBoardMembers.ts → fetch member list for a board

forums/
  _queries/
    useCategories.ts   → fetch all forum categories
    usePosts.ts        → fetch posts within a category
    useThread.ts       → fetch single thread with comments
```

### Caching Configuration

| Data Type | staleTime | gcTime | Notes |
|---|---|---|---|
| Board tasks | 30s | 5min | Invalidated on every mutation |
| Forum posts | 60s | 10min | Background refetch on focus |
| Training content | 5min | 30min | Rarely changes |
| User/role data | 10min | 1hr | Hydrated from session |
| Attendance records | 1min | 5min | Near real-time required |

---

## Slide 16 — Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                   Browser — Next.js Client                        │
│                                                                   │
│   React 18 Components                                            │
│   TanStack React Query (client-side cache, stale-while-revalidate)│
│   Zustand RBAC Store (permission checks, UI state)               │
│   Firestore Offline Persistence (100MB local cache, multi-tab)   │
│                                                                   │
├──────────────────────────────────────────────────────────────────┤
│                   Next.js API Routes (Serverless)                 │
│                                                                   │
│   Iron Session (encrypted HTTP-only session cookies)             │
│   Redis Cache Layer (TTL-based, write-through invalidation)       │
│   Firebase Admin SDK (server-side Firestore + Auth verification) │
│                                                                   │
│   /api/session          → login / logout / session update        │
│   /api/sendEmail        → email invitations                      │
│   /api/get-zoho-token   → Zoho OAuth token retrieval            │
│   /api/import-metabase  → CSV data import from Metabase          │
│   /api/youtube-metadata → training video metadata fetch          │
│   /api/create-complete-zoho-employee → employee provisioning     │
│                                                                   │
├──────────────────────────────────────────────────────────────────┤
│                   Firebase Services                               │
│                                                                   │
│   Firestore (primary document store)                             │
│   Realtime Database (live collections, pub/sub events)           │
│   Cloud Storage (file and image uploads)                         │
│   Firebase Auth (identity, Google OAuth)                         │
│   Cloud Functions (scheduled post publisher — runs every 1 min)  │
│                                                                   │
├──────────────────────────────────────────────────────────────────┤
│                   External Integrations                           │
│                                                                   │
│   Zoho People API    → HR employee data sync                     │
│   Metabase           → analytics and CSV data imports            │
│   Gmail SMTP         → email notifications and invitations       │
│   YouTube Data API   → training video metadata                   │
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

---

## Slide 17 — Security Overview

| Layer | Mechanism |
|---|---|
| Authentication | Google OAuth via Firebase Auth |
| Session | Iron Session — AES-256 encrypted HTTP-only cookie |
| Authorization | RBAC (Zustand store + PermissionGate + AuthGuard) |
| Database | Firestore Security Rules — server-enforced |
| Realtime Database | Authenticated read/write rules for all collections |
| API | Firebase Admin token verification on all protected routes |
| Rich Text | DOMPurify sanitization prevents XSS from user content |
| Server Cache | Redis TTL expiry + write-through invalidation |

---

## Slide 18 — Integrations

*(Screenshot: Integration flow or admin settings)*

| Integration | Purpose | Implementation |
|---|---|---|
| **Zoho People API** | Employee data sync and role management | OAuth token via `/api/get-zoho-token`; employee creation via `/api/create-complete-zoho-employee` |
| **Metabase** | Analytics reporting and CSV data imports | CSV uploaded and processed via `/api/import-metabase` |
| **Gmail / Nodemailer** | Email invitations for Forum and Trainee roles | SMTP via `/api/sendEmail` with Gmail credentials |
| **YouTube Data API** | Training video metadata (title, duration, thumbnail) | Fetched via `/api/youtube-metadata` |
| **Google OAuth** | Single Sign-On for all employees | Firebase Auth `signInWithPopup` |

---

## Slide 19 — POC Delivery Status

| Feature | Status |
|---|---|
| Google OAuth + Iron Session authentication | Done |
| RBAC with 7 roles and permission matrix | Done |
| Forums (categories, threads, rich text, scheduling) | Done |
| Boards (Kanban, tasks, comments, analytics) | Done |
| Training LMS with YouTube integration | Done |
| Evaluations & Data Progression dashboards | Done |
| Attendance & Teams modules | Done |
| Admin User Management | Done |
| Zoho People & Metabase integrations | Done |
| TanStack React Query data layer | Done |
| Firestore offline persistence + multi-tab sync | Done |
| Redis server-side cache layer | In Progress |

---

## Slide 20 — Next Steps & Roadmap

- Complete Redis cache integration across all high-read API routes
- Production deployment — Firebase Hosting and Vercel
- Mobile-responsive polish across all modules
- Push notifications for board and task updates
- Bidirectional Zoho People sync — write-back on employee profile changes
- Advanced custom reporting and dashboard builder
- Expanded automated test coverage — Jest and Testing Library

---

## Screenshot Placement Reference

| Slide | Module | Screenshot to Add |
|---|---|---|
| 4 | Home | Full dashboard view |
| 5 | Forums | Post listing + open thread view |
| 6 | Boards | Kanban board with cards |
| 7 | Training | Course/video player view |
| 8 | Evals + Data Progression | Charts and analytics view |
| 9 | Attendance + Teams | Attendance table and Teams page |
| 10 | Admin Users | User management panel |
| 13 | Login | Login page with Google button |
| 14 | RBAC | Any page with role-restricted elements visible |
| 16 | Architecture | Diagram (as above) |

---

*Document generated for internal use — Nexus POC v0.1.0 — Softage Information Technology — June 2026*
