# DAYWISE - How It Works

## Overview

DAYWISE is a private, local-first life management system built with Next.js 15 (App Router), React 19, Prisma 6, and SQLite. It runs locally on your own server, keeping all data private.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15.5 (App Router) |
| UI | React 19.2, Tailwind CSS 3.4, Radix UI |
| Database | SQLite via Prisma 6.19 |
| Auth | JWT sessions (jose), bcrypt password hashing |
| Charts | Recharts |
| OCR | Tesseract.js |
| PDF | unpdf |
| Notifications | Sonner |

## Architecture

### Route Structure

```
src/app/
  layout.tsx          → Root layout (ThemeProvider, Toaster)
  page.tsx            → Redirects to /dashboard (if logged in) or /login
  (auth)/             → Auth route group (login, register)
    layout.tsx        → Auth split-screen layout
    login/page.tsx    → Sign in form
    register/page.tsx → Create account form
  (app)/              → Protected route group (requires auth)
    layout.tsx        → AppShell (sidebar, header, universal add)
    dashboard/page.tsx
    tasks/page.tsx
    calendar/page.tsx
    reminders/page.tsx
    notes/page.tsx
    inbox/page.tsx
    documents/page.tsx
    documents/[id]/page.tsx
    money/page.tsx
    investments/page.tsx
    grow/page.tsx
    family/page.tsx
    settings/page.tsx
    assistant/page.tsx
  error.tsx           → Global error boundary
  not-found.tsx       → 404 page
  global-error.tsx    → Critical error boundary
```

### Authentication Flow

1. **Middleware** (`src/middleware.ts`): Intercepts every request. Validates JWT cookie (`daywise_session`). Redirects unauthenticated users to `/login`. Redirects authenticated users away from `/login` and `/register`. Clears invalid cookies on redirect.

2. **Session** (`src/lib/session.ts`): `createSession()` sets a JWT cookie. `getSession()` reads and validates the cookie (read-only, returns null for invalid/expired). `destroySession()` only called from Server Actions.

3. **Auth Actions** (`src/actions/auth.ts`): `loginAction`, `registerAction`, `logoutAction` handle form submissions. On success, create session and redirect to `/dashboard`.

4. **requireUser()** (`src/lib/auth.ts`): Used in server components to enforce authentication. Redirects to `/login` if no valid session.

### Data Flow

- **Server Components** fetch data directly from Prisma (SQLite database)
- **Client Components** handle interactivity (forms, state, event handlers)
- **Server Actions** handle mutations (create/update/delete) with `revalidatePath` for cache invalidation
- **Middleware** handles auth checks before page rendering

### Key Components

| Component | Location | Purpose |
|-----------|----------|---------|
| AppShell | `src/components/layout/app-shell.tsx` | Main layout with sidebar, header, universal add dialog |
| Sidebar | `src/components/layout/sidebar.tsx` | Navigation with active route highlighting |
| StatCard | `src/components/ui/stat-card.tsx` | Display stat (server component, accepts icon prop) |
| ClickableStatCard | `src/components/ui/clickable-stat-card.tsx` | Interactive stat card wrapper (client component) |
| ActionForm | `src/components/ui/action-form.tsx` | Form wrapper with loading state and error handling |
| ThemeProvider | `src/components/theme-provider.tsx` | Dark/light/system theme management |
| CalendarClient | `src/components/calendar/CalendarClient.tsx` | Interactive calendar with date click → new event form |
| RemindersClient | `src/components/reminders/RemindersClient.tsx` | Filterable reminders list with clickable stat cards |
| TaskListClient | `src/components/tasks/TaskListClient.tsx` | Task list with click-to-open details modal |

### Database Models (Prisma)

- User, Task, Event, Reminder, Note, Document, Expense, Income, Account, Budget, SavingsGoal, Investment, WatchlistItem, GrowSkill, GrowActivity, FamilySpace, FamilyMember, FamilyShare, InboxItem, Activity

### Key Features

1. **Dashboard**: Overview of today's tasks, income/expenses, reminders, documents, savings goals, upcoming events
2. **Tasks**: Create, complete, delete tasks. Click any task to open details modal (view/edit/complete/delete)
3. **Calendar**: Monthly grid. Click any date to open "New Event" form with date pre-filled. Shows event and reminder chips per day.
4. **Reminders**: Filterable cards (Upcoming/Overdue/Completed). Relative time display. Completed reminders show completion date.
5. **Notes**: Rich text notes with pinning
6. **Documents**: Upload, categorize, tag documents with expiry tracking
7. **Money**: Expenses, income, budgets, accounts, savings goals
8. **Investments**: Portfolio tracking with calculators
9. **GROW**: Skill tracking with daily activities
10. **Family**: Shared spaces with invite codes
11. **Assistant**: AI-powered queries over your data (Ollama or cloud)
12. **Settings**: Profile, theme, data export/import

### Running the App

```bash
# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate dev

# Start dev server
npm run dev
```

### Environment Variables

```
DATABASE_URL=file:./dev.db
AUTH_SECRET=your-secret-key
```

### Build Commands

```bash
npm run build     # Production build
npm run lint      # ESLint check
npm run typecheck # TypeScript check
npm run dev       # Development server
```

### Important Notes

- All data is stored in a local SQLite database (`dev.db`)
- The app uses route groups `(app)` and `(auth)` for layout organization - these don't affect URL paths
- The middleware handles auth before any page renders
- Server Components fetch data; Client Components handle interactivity
- Server Actions handle mutations with `revalidatePath` for cache invalidation
- The `StatCard` component is a server component (accepts icon props); `ClickableStatCard` wraps it for interactive use
- Error boundaries (`error.tsx`, `not-found.tsx`) provide friendly fallback pages
- `global-error.tsx` handles critical failures at the root level
- The app uses "use client" only where needed (hooks, event handlers, browser APIs)
- No server-only code (db, cookies, fs) is imported in client components

### File Structure

```
src/
  app/                    → Pages, layouts, error boundaries
  actions/                → Server Actions (auth, tasks, events, reminders, etc.)
  components/             → React components
    auth/                 → Login/register forms
    calendar/             → Calendar client
    charts/               → Chart components (lazy loaded)
    layout/               → App shell, sidebar, nav
    reminders/            → Reminders client
    tasks/                → Task list client, task details dialog
    ui/                   → Reusable UI components
  lib/                    → Utilities (auth, db, dates, validators, types)
  middleware.ts           → Auth middleware
prisma/
  schema.prisma           → Database schema
  migrations/             → Database migrations
```