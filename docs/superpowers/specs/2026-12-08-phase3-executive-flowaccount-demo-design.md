# BUNJOGKID OS — Phase 3 Design: Executive Dashboard & FlowAccount Demo

**Date:** 2026-12-08
**Status:** Approved

## Intent & Scope
Provide executives (`role === "executive"`) with a dedicated, server-protected Executive Dashboard combining:
1. **Individual & Team Performance**: live task completion metrics from Notion combined with `daily_reports` submission history from Phase 2, filterable by timeframe (`week`, `month`, `year`, `all`) and department.
2. **Finance (FlowAccount Demo)**: realistic Thai agency financial mock data (KPIs, 6-month revenue vs expense chart, invoice/AR table) plus client-side **CSV Import** so executives can test real FlowAccount CSV exports immediately without live API credentials.
3. **Client Directory (Demo)**: client list with total revenue, outstanding balance, project count, and contact details.

## Approach
- Server-locked API `GET /api/executive/overview` enforcing `401` (unauthenticated) and `403` (`!canViewExecutiveStats(user)`).
- Adapter pattern in `src/lib/flowaccount-demo.ts` defining clean FlowAccount domain types (`FlowAccountInvoice`, `FlowAccountClient`, `MonthlyFinancePoint`, `FlowAccountDataset`) so a real FlowAccount Open API integration can replace the demo provider later without UI changes.
- Navigation tab `"executive"` rendered only for `currentUser.role === "executive"`.
