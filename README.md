# Notion Dashboard

Read-only Next.js dashboard for visualizing Notion **Projects** and **Tasks** progress locally, with a clean config layer so anyone can adapt it to their own Notion workspace.

## Features

- **macOS 27 Liquid Glass UI & Light/Dark Theme:** Frosted translucent glass surfaces with a built-in Light/Dark theme toggle.
- **3 Interactive Overview Charts:** Donut status breakdown (`Tasks` / `Projects`), Stacked Department Bar chart, and Weekly Trend Line chart — click charts to filter.
- **Team & Workload Section:** Displays team members with open/total task counts and click-to-filter.
- **KPI Summary Cards:** Total projects, active projects, open tasks, and overdue / due-this-week tasks.
- **Project Progress Bars:** Reads your progress rollup (or computes % from linked tasks automatically).
- **Interactive Filters:** Search by keyword, filter by status, department, or PM, and toggle open vs. all tasks.
- **Demo Mode Out of the Box:** Runs with realistic sample data before you add `.env.local`.
- **Server-side Notion API + 60s Cache:** Keeps `NOTION_TOKEN` on the server and avoids Notion rate limits.

## Quickstart (3 Steps)

### 1. Create a Notion Internal Integration
1. Go to [notion.so/my-integrations](https://www.notion.so/my-integrations) and create a **New integration** (Read content capability is enough).
2. Copy the **Internal Integration Secret** (`secret_...` / `ntn_...`).
3. Open your **Projects** and **Tasks** databases in Notion → click `•••` (top right) → **Connections** → add your integration.

### 2. Configure Environment Variables
```bash
cp .env.example .env.local
```
Fill in `.env.local`:
- `NOTION_TOKEN`: your Notion integration secret
- `NOTION_PROJECTS_DB_ID`: 32-character database ID from the Projects database URL
- `NOTION_TASKS_DB_ID`: 32-character database ID from the Tasks database URL (optional)

### 3. Install & Run
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

## Customizing for Your Notion Schema

All Notion property names are centralized in [`src/config/notion.config.ts`](./src/config/notion.config.ts). Edit the column names there to match your own Notion workspace without changing any UI or API code.
