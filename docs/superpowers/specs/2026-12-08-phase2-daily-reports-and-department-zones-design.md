# BUNJOGKID OS — Phase 2 Design: Daily Reports DB & Department Workspaces

**Date:** 2026-12-08
**Project:** `notion-dashboard` (BUNJOGKID OS)
**Status:** Draft — Awaiting Approval

## 1. Intent & Why

Phase 1 established authentication (`Supabase Auth` + `Demo Mode`), RBAC (`executive` vs `staff` across 5 departments), and the personal overview tab. However:
1. Daily work submissions (`SubmitWorkView` + `/api/submit`) still rely on a legacy `localStorage` login and do not persist work history to the database, so neither staff nor executives can audit past daily reports.
2. Only the Graphic department has dedicated tools (Brand Kit & Brand Motion). Accounting, Creative, and AE still have no workspace inside BUNJOGKID OS to manage their daily department workflows.

Phase 2 closes both gaps so every team member (10–15 people) can submit and track daily work in the database and work inside their own department zone with strict server-side RBAC.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Authenticated Daily Reports with DB Persistence**:
  - Bind `SubmitWorkView` to `currentUser` (remove duplicate legacy `localStorage` login wall).
  - Enforce server-side auth on `/api/submit` and persist every submitted item into `daily_reports` (Supabase in live mode, server-side JSON store in Demo Mode).
  - Support standalone daily check-in (for departments like Accounting/AE whose work may not always map to a Notion task) alongside Notion task submission.
  - Display searchable/filterable Daily Report History (Staff sees own history; Executive sees all staff history with filters by member/department/date).
- **Department Workspaces (RBAC-locked)**:
  - Add a unified `โซนแผนก` (`workspace`) tab.
  - **Accounting (1 module)**: Document & Disbursement Checklist (`ใบเสร็จ / ใบกำกับภาษี / วางบิล / เบิกจ่าย`).
  - **Creative (4 modules)**: Creative Brief & Concept Library, Idea & Moodboard Links, Script/Caption Draft & Review Status, Content Calendar.
  - **AE (4 modules)**: Client Brief Intake Form, Delivery & Revision Tracker, Client Meetings & Notes, New Project Kickoff Checklist.
  - **Graphic**: Quick-launch hub to existing Brand Kit & Brand Motion tools.
  - **Executive**: Full switcher across all department zones.
- **Zero-Friction Demo & Live Parity**: Every feature works out-of-the-box in Demo Mode (seeded server-side JSON store) and switches seamlessly to Supabase with RLS when configured.

### Non-Goals
- Visual UI polish/redesign (deferred to final phase per user preference).
- FlowAccount API / CSV financial import & Executive analytics dashboard (Phase 3).
- In-app team chat (final phase).
- File/binary upload storage for receipts/attachments (use URL links for now).

### Anti-Goals
- Client-only permission checks without server-side enforcement.
- Splitting into 9 separate SQL tables and 9 duplicate CRUD APIs that slow down iteration for a 10–15 person team.

## 3. Approaches Considered

### Approach A (Selected): Unified `department_items` (JSONB) + `daily_reports` + Modular Workspace Tab
- **DB**: Extend `daily_reports` with light metadata columns (`author_name`, `department`, `project_title`, `tomorrow_plan`, `line_sent`) and add one unified table `department_items` (`id`, `department`, `module`, `project_title`, `title`, `status`, `due_date`, `payload jsonb`, `created_by`, `created_by_name`, `created_at`, `updated_at`) with RLS locked to `department` or `is_executive()`.
- **API**: Two clean authenticated API groups: `/api/daily-reports` (plus `/api/submit` integration) and `/api/workspace` (`GET`, `POST`, `PATCH /api/workspace/[id]`, `DELETE /api/workspace/[id]`).
- **Trade-off**: Fast to evolve form fields per department, minimal boilerplate, clean RLS; deep cross-field SQL analytics would query JSONB (negligible at 10–15 users).

### Approach B (Rejected): 9 Separate SQL Tables + 9 Separate API Routes
- **DB**: Dedicated table and RLS policy per tool (`accounting_docs`, `creative_briefs`, etc.).
- **Trade-off**: Strict column-level SQL types, but high schema/API overhead and brittle when a small agency iterates on forms.

## 4. Architecture & Data Model

### 4.1 Database Schema (`supabase/schema.sql`)
- **`public.daily_reports`** (alter/extend existing definition):
  - Existing: `id`, `user_id`, `report_date`, `notion_task_id`, `task_title`, `summary`, `submission_url`, `status`, `created_at`
  - Add: `author_name text not null default ''`, `department text not null default 'graphic'`, `project_title text`, `tomorrow_plan text`, `line_sent boolean not null default false`
- **`public.department_items`** (new):
  - `id uuid primary key default gen_random_uuid()`
  - `department text not null check (department in ('accounting', 'creative', 'ae', 'graphic'))`
  - `module text not null`
  - `project_title text not null default ''`
  - `title text not null`
  - `status text not null default 'open'`
  - `due_date date`
  - `payload jsonb not null default '{}'::jsonb`
  - `created_by uuid references public.profiles(id) on delete set null`
  - `created_by_name text not null default ''`
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
  - Index: `(department, module, updated_at desc)`
  - RLS: `select / insert / update / delete` allowed when `public.is_executive()` OR `(select p.department from public.profiles p where p.id = auth.uid()) = department`.

### 4.2 Dual-Mode Persistence (`src/lib/phase2-store.ts`)
- Live mode (`isSupabaseConfigured() && !user.isDemo`): queries Supabase via `createSupabaseServerClient()`.
- Demo mode (`!isSupabaseConfigured() || user.isDemo`): persists to `.data/phase2-store.json` (gitignored) with realistic Thai agency seed records for `daily_reports` and all 9 department modules.

### 4.3 RBAC & Server Enforcement (`src/lib/rbac.ts`)
- Add `canAccessDepartmentZone(user, department)` helper:
  - `executive` -> `true` for all departments.
  - `staff` -> `true` only when `user.department === department`.
- Every API route (`/api/submit`, `/api/daily-reports`, `/api/workspace`, `/api/workspace/[id]`) calls `getCurrentUser()` and returns `401` if unauthenticated, `403` if accessing another department's data.

### 4.4 Department Modules & Payloads

| Department | Module ID | Thai Name | Key Payload Fields |
|---|---|---|---|
| `accounting` | `accounting_docs` | เช็คลิสต์เอกสาร & เบิกจ่าย | `docType`, `counterparty`, `amount`, `referenceNo`, `docUrl`, `checklist` (`receipt`, `taxInvoice`, `wht`, `paid`, `flowAccount`), `note` |
| `creative` | `creative_briefs` | คลังบรีฟ & คอนเซปต์ | `concept`, `targetAudience`, `keyMessage`, `references[]`, `note` |
| `creative` | `creative_moodboards` | ไอเดีย & Moodboard | `category`, `links[]`, `tags[]`, `note` |
| `creative` | `creative_scripts` | สคริปต์ & แคปชัน | `format`, `body`, `reviewerNote`, `docUrl` |
| `creative` | `creative_calendar` | ปฏิทินคอนเทนต์ | `channel`, `contentType`, `captionPreview`, `assetUrl`, `note` |
| `ae` | `ae_briefs` | ฟอร์มรับบรีฟลูกค้า | `clientName`, `objective`, `deliverables`, `budgetNote`, `handoffDepartment`, `refUrl` |
| `ae` | `ae_revisions` | ส่งมอบ & รอบแก้ไข | `roundNumber`, `deliverableUrl`, `clientFeedback`, `ownerName` |
| `ae` | `ae_meetings` | นัดประชุม & Notes | `meetingTime`, `attendees`, `agenda`, `summary`, `actionItems[]`, `meetingUrl` |
| `ae` | `ae_kickoffs` | เช็คลิสต์เปิดโปรเจกต์ | `clientName`, `checklist` (`quotationApproved`, `depositReceived`, `lineGroupCreated`, `notionBoardReady`, `teamBriefed`), `note` |

### 4.5 UI Integration
- `src/lib/settings.ts` & `src/lib/i18n.ts`: add `"workspace"` to `NavTab` (`โซนแผนก` / `Dept Workspace`).
- `src/components/DashboardClient.tsx`: add `โซนแผนก` nav item, pass `currentUser` to `SubmitWorkView` and `DepartmentWorkspaceView`.
- `src/components/SubmitWorkView.tsx`: use `currentUser` directly (no manual employee login gate), auto-save submissions to `/api/daily-reports` via `/api/submit`, add "บันทึกงานรายวัน (ไม่ต้องผูก Notion)" quick form + "ประวัติส่งงานจากระบบ" section backed by `/api/daily-reports`.
- `src/components/workspace/DepartmentWorkspaceView.tsx`: modular department shell with module tabs, quick create/edit modal or inline form, status toggle, checklist toggle, search/filter, and Executive department switcher.

## 5. Verification Plan
- `npm run build` (TypeScript + Next.js production build) passes with zero errors.
- Smoke test with dev server:
  - Unauthenticated requests to `/api/daily-reports`, `/api/workspace`, `/api/submit` return `401`.
  - Staff (`accounting`, `creative`, `ae`, `graphic`) can CRUD only their own department in `/api/workspace`, and receive `403` when requesting another department.
  - Executive (`boss@bunjogkid.com`) can read/write all departments and view all users' daily reports.
  - Submitting a daily report persists to the store and appears on reload.
