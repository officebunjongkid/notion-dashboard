# BUNJOGKID OS — Phase 3 Implementation Plan

**Goal:** Deliver the RBAC-protected Executive Dashboard with individual team statistics and a FlowAccount Demo module (finance + clients + CSV import preview).

**Spec:** `docs/superpowers/specs/2026-12-08-phase3-executive-flowaccount-demo-design.md`

- [ ] **Task 1**: Create `src/types/executive.ts` and `src/lib/flowaccount-demo.ts` (demo dataset + CSV parser + summary calculator).
- [ ] **Task 2**: Create `src/app/api/executive/overview/route.ts` enforcing `401`/`403` via `getCurrentUser()` and `canViewExecutiveStats()`.
- [ ] **Task 3**: Create `src/components/ExecutiveDashboardView.tsx` with 3 sub-views (Team & Individual Stats, FlowAccount Finance + CSV Import, Client Directory) using Recharts.
- [ ] **Task 4**: Add `"executive"` to `src/lib/settings.ts`, `src/lib/i18n.ts`, and `src/components/DashboardClient.tsx` (visible only to `executive`).
- [ ] **Task 5**: Run `tsc --noEmit`, `next build`, and live API smoke test verifying `401` (unauth), `403` (staff), and `200` (executive).
