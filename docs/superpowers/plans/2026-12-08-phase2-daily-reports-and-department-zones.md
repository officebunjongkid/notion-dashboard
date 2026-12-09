# BUNJOGKID OS — Phase 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist daily work reports to the database (with authenticated history) and add RBAC-locked department workspaces for Accounting, Creative, and AE (plus Graphic quick links and Executive switcher).

**Architecture:** Extend `daily_reports` and add a unified `department_items` (JSONB) table with Supabase RLS, backed by a dual-mode server store (`src/lib/phase2-store.ts`) that uses Supabase in live mode and `data/phase2.local.json` (already gitignored) with realistic seed data in Demo Mode. Expose two authenticated API surfaces (`/api/daily-reports` + upgraded `/api/submit`, and `/api/workspace`) and wire them into `SubmitWorkView` and a new `โซนแผนก` (`workspace`) tab.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Lucide React.

**Spec:** `docs/superpowers/specs/2026-12-08-phase2-daily-reports-and-department-zones-design.md`

## Global Constraints
- All protected API routes must call `getCurrentUser()` and return `401` when unauthenticated.
- Department workspace endpoints must enforce `canAccessDepartmentZone(user, department)` on the server and return `403` when a staff user accesses another department.
- Both Demo Mode (`!isSupabaseConfigured() || user.isDemo`) and live Supabase mode must work seamlessly without runtime crashes.
- Keep existing Notion sync, LINE notify, Brand Studio, and Motion Studio features working without regression.
- Demo persistence file must live at `data/phase2.local.json` (covered by `.gitignore` pattern `data/*.local.json`).

## Review Focus
- Unauthenticated requests to `/api/daily-reports`, `/api/submit`, `/api/workspace`, `/api/workspace/[id]` must return `401` (never fall back to a demo user).
- Cross-department tampering: a `creative` user sending `POST /api/workspace` with `department: "accounting"` or `PATCH/DELETE /api/workspace/[id]` for an `ae` item must receive `403`.
- Invalid `module` for a given `department` (e.g. `department: "accounting"`, `module: "creative_scripts"`) must return `400`.
- Missing/empty `data/phase2.local.json` on first run must auto-initialize directory + seed data safely without `ENOENT`.
- `SubmitWorkView` must not require the legacy `localStorage` login when `currentUser` is already authenticated, and standalone daily check-in must work even if Notion is unconfigured or user has no Notion tasks.

---

### Task 1: Database Schema, Phase 2 Types & RBAC Helpers

**Files:**
- Modify: `supabase/schema.sql`
- Create: `src/types/phase2.ts`
- Modify: `src/lib/rbac.ts`

**Interfaces:**
- Produces in `src/types/phase2.ts`:
  - `WorkspaceDepartment = "accounting" | "creative" | "ae" | "graphic"`
  - `WorkspaceModule = "accounting_docs" | "creative_briefs" | "creative_moodboards" | "creative_scripts" | "creative_calendar" | "ae_briefs" | "ae_revisions" | "ae_meetings" | "ae_kickoffs"`
  - `MODULE_DEPARTMENT_MAP: Record<WorkspaceModule, WorkspaceDepartment>`
  - `DailyReportStatus = "submitted" | "in_progress" | "blocked" | "approved"`
  - `DailyReportRecord`
  - `CreateDailyReportInput`
  - `DepartmentItemRecord`
  - `CreateDepartmentItemInput`
  - `UpdateDepartmentItemInput`
- Produces in `src/lib/rbac.ts`:
  - `canAccessDepartmentZone(user: AppUser | null | undefined, department: WorkspaceDepartment): boolean`
  - `getAllowedWorkspaceDepartments(user: AppUser | null | undefined): WorkspaceDepartment[]`

- [ ] **Step 1: Extend `supabase/schema.sql`**
  - Add columns to `public.daily_reports` (`author_name`, `department`, `project_title`, `tomorrow_plan`, `line_sent`) with idempotent `alter table ... add column if not exists` statements for existing deployments.
  - Add `public.department_items` table, index `idx_department_items_dept_mod`, `current_user_department()` helper function, and RLS policies (`select`, `insert`, `update`, `delete`) allowing `public.is_executive()` or matching `department`.
- [ ] **Step 2: Create `src/types/phase2.ts`**
  - Define all TypeScript types, `MODULE_DEPARTMENT_MAP`, and helper `isValidModuleForDepartment(department, module): boolean`.
- [ ] **Step 3: Add workspace RBAC helpers in `src/lib/rbac.ts`**
  - Implement `canAccessDepartmentZone` and `getAllowedWorkspaceDepartments`.
- [ ] **Step 4: Type-check**
  - Run: `npx tsc --noEmit` in `notion-dashboard`
  - Expected: Exit code 0.

---

### Task 2: Dual-Mode Persistence Store (`src/lib/phase2-store.ts`)

**Files:**
- Create: `src/lib/phase2-store.ts`

**Interfaces:**
- Consumes: `src/types/phase2.ts`, `src/types/auth.ts`, `src/lib/supabase.ts`, `src/lib/rbac.ts`
- Produces in `src/lib/phase2-store.ts`:
  - `listDailyReports(user: AppUser, filters?: { userId?: string; department?: string; from?: string; to?: string }): Promise<DailyReportRecord[]>`
  - `createDailyReports(user: AppUser, inputs: CreateDailyReportInput[]): Promise<DailyReportRecord[]>`
  - `listDepartmentItems(user: AppUser, filters: { department: WorkspaceDepartment; module?: WorkspaceModule }): Promise<DepartmentItemRecord[]>`
  - `getDepartmentItemById(user: AppUser, id: string): Promise<DepartmentItemRecord | null>`
  - `createDepartmentItem(user: AppUser, input: CreateDepartmentItemInput): Promise<DepartmentItemRecord>`
  - `updateDepartmentItem(user: AppUser, id: string, input: UpdateDepartmentItemInput): Promise<DepartmentItemRecord | null>`
  - `deleteDepartmentItem(user: AppUser, id: string): Promise<boolean>`

- [ ] **Step 1: Implement `src/lib/phase2-store.ts`**
  - Live branch (`isSupabaseConfigured() && !user.isDemo`): query/insert/update/delete `daily_reports` and `department_items` via `createSupabaseServerClient()`, mapping snake_case DB rows to camelCase TypeScript records.
  - Demo branch (`!isSupabaseConfigured() || user.isDemo`): read/write `path.join(process.cwd(), "data", "phase2.local.json")`, auto-creating `data/` and seeding realistic Thai agency sample data for `daily_reports` and all 9 department modules on first access.
  - Enforce RBAC filtering inside Demo branch as well (staff sees only own `daily_reports` and own `department` items; executive sees all).
- [ ] **Step 2: Type-check**
  - Run: `npx tsc --noEmit`
  - Expected: Exit code 0.

---

### Task 3: Authenticated API Routes (Daily Reports, Submit & Workspace)

**Files:**
- Create: `src/app/api/daily-reports/route.ts`
- Modify: `src/app/api/submit/route.ts`
- Create: `src/app/api/workspace/route.ts`
- Create: `src/app/api/workspace/[id]/route.ts`

**Interfaces:**
- Consumes: `getCurrentUser()` (`src/lib/auth.ts`), `canAccessDepartmentZone()` (`src/lib/rbac.ts`), `isValidModuleForDepartment()` (`src/types/phase2.ts`), `src/lib/phase2-store.ts`
- Produces:
  - `GET /api/daily-reports` -> `{ reports: DailyReportRecord[] }`
  - `POST /api/daily-reports` -> `{ ok: true, reports: DailyReportRecord[] }`
  - `POST /api/submit` -> enforces `401`, updates Notion when `items` provided, persists to `daily_reports`, optionally sends LINE, returns `{ ok, updated, results, line, savedReports }`
  - `GET /api/workspace?department=&module=` -> `{ items: DepartmentItemRecord[] }`
  - `POST /api/workspace` -> `{ ok: true, item: DepartmentItemRecord }`
  - `PATCH /api/workspace/[id]` -> `{ ok: true, item: DepartmentItemRecord }`
  - `DELETE /api/workspace/[id]` -> `{ ok: true }`

- [ ] **Step 1: Create `src/app/api/daily-reports/route.ts`**
  - `GET`: require `getCurrentUser()` (`401`), parse `userId`, `department`, `from`, `to` query params, call `listDailyReports`.
  - `POST`: require `getCurrentUser()` (`401`), validate non-empty `summary`, call `createDailyReports`, return `201`.
- [ ] **Step 2: Upgrade `src/app/api/submit/route.ts`**
  - Require `getCurrentUser()` on both `GET` and `POST` (`401`).
  - After Notion update succeeds (or when `saveToDb !== false`), persist each submitted item into `daily_reports` via `createDailyReports` (with `taskTitle`, `projectTitle`, `summary`, `submissionUrl`, `tomorrowPlan`, `lineSent`), returning `savedReports` in response.
- [ ] **Step 3: Create `src/app/api/workspace/route.ts` and `src/app/api/workspace/[id]/route.ts`**
  - Enforce `401` if no user, `403` if `!canAccessDepartmentZone(user, department)`, `400` if invalid `department`/`module`/missing `title`.
  - On `PATCH`/`DELETE`, look up existing item first (`404` if not found, `403` if user cannot access item's department).
- [ ] **Step 4: Type-check**
  - Run: `npx tsc --noEmit`
  - Expected: Exit code 0.

---

### Task 4: Daily Reports UI Upgrade (`SubmitWorkView`)

**Files:**
- Modify: `src/components/SubmitWorkView.tsx`

**Interfaces:**
- Consumes: `currentUser: AppUser` (new prop from `DashboardClient`), `/api/daily-reports`, `/api/submit`
- Produces: Updated `SubmitWorkView` component with seamless auth binding, standalone daily check-in, and DB-backed history view.

- [ ] **Step 1: Bind `SubmitWorkView` to `currentUser`**
  - Add `currentUser: AppUser` to `SubmitWorkViewProps`.
  - Auto-initialize submitter identity from `currentUser.notionName || currentUser.fullName` so authenticated users land straight on the submission form without the legacy login screen.
  - Pass `taskTitle`, `projectTitle`, `tomorrowPlan` metadata in `/api/submit` payload so DB records are complete.
- [ ] **Step 2: Add Standalone Daily Check-in + DB History panel**
  - Add a clean mode switcher at top of `SubmitWorkView`: **ส่งงาน Notion + LINE** | **เช็คอินรายวัน (บันทึกตรงลง DB)** | **ประวัติส่งงานย้อนหลัง**.
  - Standalone check-in posts directly to `POST /api/daily-reports` (useful for Accounting/AE/meetings without Notion tasks).
  - History tab fetches `GET /api/daily-reports`, shows status badges, links, tomorrow plan, and lets Executives filter by department/member.
- [ ] **Step 3: Type-check**
  - Run: `npx tsc --noEmit`
  - Expected: Exit code 0.

---

### Task 5: Department Workspace UI, Navigation & End-to-End Verification

**Files:**
- Modify: `src/lib/settings.ts`
- Modify: `src/lib/i18n.ts`
- Create: `src/components/workspace/module-configs.ts`
- Create: `src/components/workspace/DepartmentWorkspaceView.tsx`
- Modify: `src/components/DashboardClient.tsx`

**Interfaces:**
- Consumes: `currentUser: AppUser`, `projects: ProjectItem[]`, `/api/workspace`, `/api/workspace/[id]`, `getAllowedWorkspaceDepartments()`
- Produces:
  - `NavTab` includes `"workspace"`
  - `DepartmentWorkspaceView` rendering all 9 modules across Accounting (1), Creative (4), AE (4), Graphic launcher, and Executive department switcher.

- [ ] **Step 1: Update `src/lib/settings.ts` & `src/lib/i18n.ts`**
  - Add `"workspace"` to `NavTab` and add Thai/English labels (`โซนแผนก` / `Dept Workspace`).
- [ ] **Step 2: Create `src/components/workspace/module-configs.ts`**
  - Define declarative metadata for all 9 modules (label, description, status options, form fields, checklist items, badge colors) so `DepartmentWorkspaceView` stays clean, DRY, and maintainable.
- [ ] **Step 3: Create `src/components/workspace/DepartmentWorkspaceView.tsx`**
  - Executive sees department selector (`บัญชี`, `ครีเอทีฟ`, `AE`, `กราฟิก`); Staff sees only their own department.
  - Graphic department shows quick-launch cards to switch to `brand` (Brand Kit) and `motion` (Brand Motion).
  - Accounting / Creative / AE show module sub-tabs, KPI summary strip, search + status filter, inline create/edit form, interactive checklist toggles (`PATCH /api/workspace/[id]`), status quick-change, and delete.
- [ ] **Step 4: Wire into `src/components/DashboardClient.tsx`**
  - Add `โซนแผนก` (`Briefcase` icon) to `navItems`.
  - Pass `currentUser` to `SubmitWorkView` and render `DepartmentWorkspaceView` when `activeTab === "workspace"`.
- [ ] **Step 5: Build & Smoke Test**
  - Run: `npm run build` in `notion-dashboard` -> must exit 0.
  - Start local server and run automated curl/PowerShell smoke test in the same command verifying:
    1. Unauthenticated `GET /api/daily-reports` & `GET /api/workspace?department=accounting` return `401`.
    2. Login as `account@bunjogkid.com` -> `GET /api/workspace?department=accounting` returns `200`, `GET /api/workspace?department=ae` returns `403`, `POST /api/workspace` creates item, `POST /api/daily-reports` persists report.
    3. Login as `boss@bunjogkid.com` -> `GET /api/workspace?department=creative` and `GET /api/workspace?department=ae` return `200`, `GET /api/daily-reports` returns reports across users.
