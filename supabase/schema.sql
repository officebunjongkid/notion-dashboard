-- ============================================================================
-- BUNJONGKID OS — Supabase Schema (Phase 1: Auth, RBAC, Daily Reports)
-- Paste this entire file into Supabase Dashboard > SQL Editor and click Run.
-- ============================================================================

-- 1. User Profiles (extends auth.users with role, department, and Notion name)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  notion_name text,
  role text not null default 'staff' check (role in ('executive', 'staff')),
  department text not null default 'graphic' check (
    department in ('executive', 'accounting', 'graphic', 'creative', 'ae')
  ),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Daily Work Reports (Phase 2: daily check-ins & work history)
create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null default '',
  department text not null default 'graphic',
  report_date date not null default current_date,
  notion_task_id text,
  project_title text,
  task_title text,
  summary text not null,
  submission_url text,
  tomorrow_plan text,
  line_sent boolean not null default false,
  status text not null default 'submitted' check (
    status in ('submitted', 'in_progress', 'blocked', 'approved')
  ),
  created_at timestamptz not null default now()
);

-- Idempotent column upgrades for existing Phase 1 deployments
alter table public.daily_reports add column if not exists author_name text not null default '';
alter table public.daily_reports add column if not exists department text not null default 'graphic';
alter table public.daily_reports add column if not exists project_title text;
alter table public.daily_reports add column if not exists tomorrow_plan text;
alter table public.daily_reports add column if not exists line_sent boolean not null default false;

create index if not exists idx_daily_reports_user_date
  on public.daily_reports(user_id, report_date desc);

-- 2b. Department Workspace Items (Phase 2: Accounting / Creative / AE tools)
create table if not exists public.department_items (
  id uuid primary key default gen_random_uuid(),
  department text not null check (
    department in ('accounting', 'creative', 'ae', 'graphic')
  ),
  module text not null,
  project_title text not null default '',
  title text not null,
  status text not null default 'open',
  due_date date,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_department_items_dept_mod
  on public.department_items(department, module, updated_at desc);

-- 3. Helper functions for RLS
create or replace function public.is_executive()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'executive'
  );
$$;

create or replace function public.current_user_department()
returns text
language sql
security definer
stable
as $$
  select p.department
  from public.profiles p
  where p.id = auth.uid()
  limit 1;
$$;

-- 4. Enable Row-Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.daily_reports enable row level security;
alter table public.department_items enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles
  for select
  using (auth.uid() = id);

drop policy if exists "Executives can view all profiles" on public.profiles;
create policy "Executives can view all profiles"
  on public.profiles
  for select
  using (public.is_executive());

drop policy if exists "Users can update own basic profile" on public.profiles;
create policy "Users can update own basic profile"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

drop policy if exists "Executives can update any profile" on public.profiles;
create policy "Executives can update any profile"
  on public.profiles
  for update
  using (public.is_executive());

-- Daily reports policies
drop policy if exists "Users can view own daily reports" on public.daily_reports;
create policy "Users can view own daily reports"
  on public.daily_reports
  for select
  using (auth.uid() = user_id or public.is_executive());

drop policy if exists "Users can insert own daily reports" on public.daily_reports;
create policy "Users can insert own daily reports"
  on public.daily_reports
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own daily reports" on public.daily_reports;
create policy "Users can update own daily reports"
  on public.daily_reports
  for update
  using (auth.uid() = user_id or public.is_executive());

-- Department items policies (strictly locked to own department or executive)
drop policy if exists "Department members can view department items" on public.department_items;
create policy "Department members can view department items"
  on public.department_items
  for select
  using (
    public.is_executive()
    or public.current_user_department() = department
  );

drop policy if exists "Department members can insert department items" on public.department_items;
create policy "Department members can insert department items"
  on public.department_items
  for insert
  with check (
    public.is_executive()
    or public.current_user_department() = department
  );

drop policy if exists "Department members can update department items" on public.department_items;
create policy "Department members can update department items"
  on public.department_items
  for update
  using (
    public.is_executive()
    or public.current_user_department() = department
  )
  with check (
    public.is_executive()
    or public.current_user_department() = department
  );

drop policy if exists "Department members can delete department items" on public.department_items;
create policy "Department members can delete department items"
  on public.department_items
  for delete
  using (
    public.is_executive()
    or public.current_user_department() = department
  );

-- 2c. Leave & WFH Requests (Phase 4)
create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null default '',
  department text not null default 'graphic',
  leave_type text not null check (leave_type in ('wfh', 'vacation', 'sick', 'personal')),
  start_date date not null,
  end_date date not null,
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_leave_requests_dates
  on public.leave_requests(start_date desc, end_date desc);

alter table public.leave_requests enable row level security;

drop policy if exists "Authenticated users can view leave requests" on public.leave_requests;
create policy "Authenticated users can view leave requests"
  on public.leave_requests
  for select
  using (auth.uid() is not null);

drop policy if exists "Users can insert own leave requests" on public.leave_requests;
create policy "Users can insert own leave requests"
  on public.leave_requests
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Executives or owners can update leave requests" on public.leave_requests;
create policy "Executives or owners can update leave requests"
  on public.leave_requests
  for update
  using (public.is_executive() or auth.uid() = user_id)
  with check (
    public.is_executive()
    or (
      auth.uid() = user_id
      and status = (select l.status from public.leave_requests l where l.id = leave_requests.id)
    )
  );

drop policy if exists "Executives or owners can delete leave requests" on public.leave_requests;
create policy "Executives or owners can delete leave requests"
  on public.leave_requests
  for delete
  using (public.is_executive() or auth.uid() = user_id);

-- 2d. Company SOP & Quick Links Hub (Phase 4)
create table if not exists public.company_resources (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'SOP',
  department text not null default 'all',
  title text not null,
  url text not null default '',
  description text not null default '',
  pinned boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now()
);

alter table public.company_resources enable row level security;

drop policy if exists "Authenticated users can view company resources" on public.company_resources;
create policy "Authenticated users can view company resources"
  on public.company_resources
  for select
  using (auth.uid() is not null);

drop policy if exists "Authenticated users can insert company resources" on public.company_resources;
create policy "Authenticated users can insert company resources"
  on public.company_resources
  for insert
  with check (auth.uid() is not null);

drop policy if exists "Executives or creators can delete company resources" on public.company_resources;
create policy "Executives or creators can delete company resources"
  on public.company_resources
  for delete
  using (public.is_executive() or auth.uid() = created_by);

-- ============================================================================
-- Phase 5: Agency OS Upgrades (CRM Deals, Margins, Client Approvals, Slide Studio)
-- ============================================================================

-- 2e. Sales Pipeline / CRM Deals (Executive + AE)
create table if not exists public.sales_deals (
  id uuid primary key default gen_random_uuid(),
  client_name text not null default '',
  deal_title text not null,
  contact_name text not null default '',
  contact_info text not null default '',
  stage text not null default 'lead' check (
    stage in ('lead', 'proposal', 'negotiation', 'won', 'lost')
  ),
  estimated_value numeric not null default 0,
  probability integer not null default 20 check (probability >= 0 and probability <= 100),
  expected_close_date date,
  owner_name text not null default '',
  service_scope text not null default '',
  notes text not null default '',
  converted_at timestamptz,
  converted_ids jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sales_deals_stage_updated
  on public.sales_deals(stage, updated_at desc);

alter table public.sales_deals enable row level security;

drop policy if exists "AE and Executives can manage sales deals" on public.sales_deals;
create policy "AE and Executives can manage sales deals"
  on public.sales_deals
  for all
  using (public.is_executive() or public.current_user_department() = 'ae')
  with check (public.is_executive() or public.current_user_department() = 'ae');

-- 2f. Project Margins & Scope Guard (Executive + AE)
create table if not exists public.project_margins (
  id uuid primary key default gen_random_uuid(),
  project_title text not null,
  client_name text not null default '',
  selling_price numeric not null default 0,
  estimated_cost numeric not null default 0,
  actual_cost numeric not null default 0,
  revision_quota integer not null default 2,
  revisions_used integer not null default 0,
  status text not null default 'on_track' check (
    status in ('on_track', 'at_risk', 'over_scope', 'completed')
  ),
  notes text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_margins_updated
  on public.project_margins(updated_at desc);

alter table public.project_margins enable row level security;

drop policy if exists "AE and Executives can manage project margins" on public.project_margins;
create policy "AE and Executives can manage project margins"
  on public.project_margins
  for all
  using (public.is_executive() or public.current_user_department() = 'ae')
  with check (public.is_executive() or public.current_user_department() = 'ae');

-- 2g. Client Approval Links (Internal management: Executive + AE; Public access via token RPC)
create table if not exists public.client_approvals (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  project_title text not null default '',
  client_name text not null default '',
  title text not null,
  round_number integer not null default 1,
  deliverable_url text not null default '',
  preview_note text not null default '',
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'changes_requested')
  ),
  client_comment text not null default '',
  client_reviewer_name text not null default '',
  linked_department_item_id uuid references public.department_items(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_by_name text not null default '',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_client_approvals_token
  on public.client_approvals(token);

alter table public.client_approvals enable row level security;

drop policy if exists "AE and Executives can manage client approvals" on public.client_approvals;
create policy "AE and Executives can manage client approvals"
  on public.client_approvals
  for all
  using (public.is_executive() or public.current_user_department() = 'ae')
  with check (public.is_executive() or public.current_user_department() = 'ae');

-- Public token-only RPCs for /review/[token] (zero table scan exposure to anon)
create or replace function public.get_public_client_approval(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.client_approvals%rowtype;
begin
  select * into rec
  from public.client_approvals
  where token = p_token
  limit 1;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'token', rec.token,
    'projectTitle', rec.project_title,
    'clientName', rec.client_name,
    'title', rec.title,
    'roundNumber', rec.round_number,
    'deliverableUrl', rec.deliverable_url,
    'previewNote', rec.preview_note,
    'status', rec.status,
    'clientComment', rec.client_comment,
    'clientReviewerName', rec.client_reviewer_name,
    'createdByName', rec.created_by_name,
    'respondedAt', rec.responded_at,
    'createdAt', rec.created_at
  );
end;
$$;

create or replace function public.submit_public_client_approval(
  p_token text,
  p_decision text,
  p_comment text default '',
  p_reviewer_name text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.client_approvals%rowtype;
  prev_status text;
  now_ts timestamptz := now();
  next_item_status text;
  existing_item public.department_items%rowtype;
begin
  if p_decision not in ('approved', 'changes_requested') then
    raise exception 'Invalid decision';
  end if;

  select status into prev_status from public.client_approvals where token = p_token;
  if not found then
    return null;
  end if;
  if prev_status <> 'pending' then
    raise exception 'ALREADY_RESPONDED';
  end if;

  update public.client_approvals
  set
    status = p_decision,
    client_comment = coalesce(nullif(trim(p_comment), ''), client_comment),
    client_reviewer_name = coalesce(nullif(trim(p_reviewer_name), ''), client_reviewer_name),
    responded_at = now_ts,
    updated_at = now_ts
  where token = p_token and status = 'pending'
  returning * into rec;

  if not found then
    return null;
  end if;

  if rec.linked_department_item_id is not null then
    next_item_status := case when p_decision = 'approved' then 'approved' else 'revising' end;
    select * into existing_item from public.department_items where id = rec.linked_department_item_id;
    if found then
      update public.department_items
      set
        status = next_item_status,
        payload = coalesce(payload, '{}'::jsonb) || jsonb_build_object(
          'clientFeedback', coalesce(nullif(trim(p_comment), ''), payload ->> 'clientFeedback', ''),
          'approvalStatus', p_decision,
          'approvalToken', rec.token
        ),
        updated_at = now_ts
      where id = rec.linked_department_item_id;
    end if;
  end if;

  if p_decision = 'changes_requested' and coalesce(trim(rec.project_title), '') <> '' then
    update public.project_margins
    set
      revisions_used = revisions_used + 1,
      status = case when (revisions_used + 1) > revision_quota then 'over_scope' else status end,
      updated_at = now_ts
    where lower(trim(project_title)) = lower(trim(rec.project_title));
  end if;

  return jsonb_build_object(
    'token', rec.token,
    'projectTitle', rec.project_title,
    'clientName', rec.client_name,
    'title', rec.title,
    'roundNumber', rec.round_number,
    'deliverableUrl', rec.deliverable_url,
    'previewNote', rec.preview_note,
    'status', rec.status,
    'clientComment', rec.client_comment,
    'clientReviewerName', rec.client_reviewer_name,
    'createdByName', rec.created_by_name,
    'respondedAt', rec.responded_at,
    'createdAt', rec.created_at
  );
end;
$$;

revoke all on function public.get_public_client_approval(text) from public;
grant execute on function public.get_public_client_approval(text) to anon, authenticated;

revoke all on function public.submit_public_client_approval(text, text, text, text) from public;
grant execute on function public.submit_public_client_approval(text, text, text, text) to anon, authenticated;

-- 2h. Slide Studio Presentation Decks (Creative + AE + Executive)
create table if not exists public.presentation_decks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client_name text not null default '',
  project_title text not null default '',
  theme_id text not null default 'midnight_cobalt',
  accent_color text not null default '#4B8BF5',
  slides jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_presentation_decks_updated
  on public.presentation_decks(updated_at desc);

alter table public.presentation_decks enable row level security;

drop policy if exists "Creative AE and Executives can manage decks" on public.presentation_decks;
create policy "Creative AE and Executives can manage decks"
  on public.presentation_decks
  for all
  using (public.is_executive() or public.current_user_department() in ('creative', 'ae'))
  with check (public.is_executive() or public.current_user_department() in ('creative', 'ae'));

-- Table-level grants for authenticated role (RLS policies enforce row-level RBAC)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.daily_reports,
  public.department_items,
  public.leave_requests,
  public.company_resources,
  public.sales_deals,
  public.project_margins,
  public.client_approvals,
  public.presentation_decks
to authenticated;

-- 5. Auto-create profile row when a new Auth user is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, notion_name, role, department)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'notion_name',
    coalesce(new.raw_user_meta_data ->> 'role', 'staff'),
    coalesce(new.raw_user_meta_data ->> 'department', 'graphic')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6. Per-Section Granular Access Control (allowed_sections)
alter table public.profiles
  add column if not exists allowed_sections text[] not null default '{}'::text[];

create or replace function public.has_section_access(section text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and (
        role = 'executive'
        or section = any(allowed_sections)
      )
  );
$$;

-- Prevent non-executives from self-modifying role, department, or allowed_sections
drop policy if exists "Users can update own basic profile" on public.profiles;
create policy "Users can update own basic profile"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and department = (select p.department from public.profiles p where p.id = auth.uid())
    and allowed_sections = (select p.allowed_sections from public.profiles p where p.id = auth.uid())
  );

drop policy if exists "Executives can view all profiles" on public.profiles;
create policy "Executives can view all profiles"
  on public.profiles
  for select
  using (public.is_executive() or public.has_section_access('executive'));

drop policy if exists "Users can view own daily reports" on public.daily_reports;
create policy "Users can view own daily reports"
  on public.daily_reports
  for select
  using (
    auth.uid() = user_id
    or public.is_executive()
    or public.has_section_access('executive')
  );

drop policy if exists "Department members can view department items" on public.department_items;
create policy "Department members can view department items"
  on public.department_items
  for select
  using (
    public.is_executive()
    or public.current_user_department() = department
    or public.has_section_access('dept_' || department)
  );

drop policy if exists "Department members can insert department items" on public.department_items;
create policy "Department members can insert department items"
  on public.department_items
  for insert
  with check (
    public.is_executive()
    or public.current_user_department() = department
    or public.has_section_access('dept_' || department)
  );

drop policy if exists "Department members can update department items" on public.department_items;
create policy "Department members can update department items"
  on public.department_items
  for update
  using (
    public.is_executive()
    or public.current_user_department() = department
    or public.has_section_access('dept_' || department)
  )
  with check (
    public.is_executive()
    or public.current_user_department() = department
    or public.has_section_access('dept_' || department)
  );

drop policy if exists "Department members can delete department items" on public.department_items;
create policy "Department members can delete department items"
  on public.department_items
  for delete
  using (
    public.is_executive()
    or public.current_user_department() = department
    or public.has_section_access('dept_' || department)
  );

drop policy if exists "AE and Executives can manage sales deals" on public.sales_deals;
create policy "AE and Executives can manage sales deals"
  on public.sales_deals
  for all
  using (
    public.is_executive()
    or public.current_user_department() = 'ae'
    or public.has_section_access('crm')
    or public.has_section_access('executive')
  )
  with check (
    public.is_executive()
    or public.current_user_department() = 'ae'
    or public.has_section_access('crm')
    or public.has_section_access('executive')
  );

drop policy if exists "AE and Executives can manage project margins" on public.project_margins;
create policy "AE and Executives can manage project margins"
  on public.project_margins
  for all
  using (
    public.is_executive()
    or public.current_user_department() = 'ae'
    or public.has_section_access('margins')
    or public.has_section_access('executive')
  )
  with check (
    public.is_executive()
    or public.current_user_department() = 'ae'
    or public.has_section_access('margins')
    or public.has_section_access('executive')
  );

drop policy if exists "AE and Executives can manage client approvals" on public.client_approvals;
create policy "AE and Executives can manage client approvals"
  on public.client_approvals
  for all
  using (
    public.is_executive()
    or public.current_user_department() = 'ae'
    or public.has_section_access('approvals')
    or public.has_section_access('executive')
  )
  with check (
    public.is_executive()
    or public.current_user_department() = 'ae'
    or public.has_section_access('approvals')
    or public.has_section_access('executive')
  );

drop policy if exists "Creative AE and Executives can manage decks" on public.presentation_decks;
create policy "Creative AE and Executives can manage decks"
  on public.presentation_decks
  for all
  using (
    public.is_executive()
    or public.current_user_department() in ('creative', 'ae')
    or public.has_section_access('slides')
  )
  with check (
    public.is_executive()
    or public.current_user_department() in ('creative', 'ae')
    or public.has_section_access('slides')
  );

-- 7. Live Online Presence (last_seen_at + safe RPCs for team avatar stack)
alter table public.profiles
  add column if not exists last_seen_at timestamptz;

create or replace function public.heartbeat_presence()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  update public.profiles
  set last_seen_at = now()
  where id = auth.uid();
end;
$$;

create or replace function public.get_online_members(within_seconds integer default 180)
returns table (
  id uuid,
  full_name text,
  role text,
  department text,
  avatar_url text,
  last_seen_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select
    p.id,
    p.full_name,
    p.role,
    p.department,
    p.avatar_url,
    p.last_seen_at
  from public.profiles p
  where auth.uid() is not null
    and p.last_seen_at is not null
    and p.last_seen_at >= now() - make_interval(secs => greatest(30, least(within_seconds, 900)))
  order by p.last_seen_at desc
  limit 30;
$$;

revoke all on function public.heartbeat_presence() from public;
grant execute on function public.heartbeat_presence() to authenticated;

revoke all on function public.get_online_members(integer) from public;
grant execute on function public.get_online_members(integer) to authenticated;

-- 8. Virtual Office & Attendance (work_sessions + private Realtime channel policies)
create table if not exists public.work_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_name text not null,
  mode text not null default 'office' check (mode in ('office', 'wfh')),
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  note text not null default '',
  created_at timestamptz not null default now(),
  constraint work_sessions_clock_order check (clock_out is null or clock_out >= clock_in)
);

create unique index if not exists idx_work_sessions_one_open_per_user
  on public.work_sessions(user_id)
  where clock_out is null;

create index if not exists idx_work_sessions_user_clock_in
  on public.work_sessions(user_id, clock_in desc);

create index if not exists idx_work_sessions_clock_in
  on public.work_sessions(clock_in desc);

alter table public.work_sessions enable row level security;

drop policy if exists "Team members can view work sessions" on public.work_sessions;
create policy "Team members can view work sessions"
  on public.work_sessions
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p where p.id = (select auth.uid())
    )
  );

drop policy if exists "Users can clock in own session" on public.work_sessions;
create policy "Users can clock in own session"
  on public.work_sessions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can clock out own session" on public.work_sessions;
create policy "Users can clock out own session"
  on public.work_sessions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners or executives can delete work sessions" on public.work_sessions;
create policy "Owners or executives can delete work sessions"
  on public.work_sessions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id or public.is_executive());

grant select, insert, update, delete on public.work_sessions to authenticated;
grant all on public.work_sessions to service_role;

create or replace function public.guard_work_sessions_mutation()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.role() = 'service_role' or public.is_executive() then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    raise exception 'Only executives can delete attendance sessions';
  end if;

  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id
       or new.clock_in is distinct from old.clock_in
       or new.mode is distinct from old.mode
       or new.created_at is distinct from old.created_at then
      raise exception 'Attendance clock_in and mode are immutable';
    end if;
    if old.clock_out is not null then
      raise exception 'Closed attendance session cannot be modified';
    end if;
    return new;
  end if;

  return new;
end;
$$;

create or replace trigger trg_guard_work_sessions_mutation
before update or delete on public.work_sessions
for each row
execute function public.guard_work_sessions_mutation();

-- Realtime private channel RLS (do NOT run ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY)
drop policy if exists "Bunjongkid office realtime read" on realtime.messages;
create policy "Bunjongkid office realtime read"
  on realtime.messages
  for select
  to authenticated
  using (
    (select realtime.topic()) = 'bunjongkid-office'
    and realtime.messages.extension in ('broadcast', 'presence')
    and exists (
      select 1 from public.profiles p where p.id = (select auth.uid())
    )
  );

drop policy if exists "Bunjongkid office realtime write" on realtime.messages;
create policy "Bunjongkid office realtime write"
  on realtime.messages
  for insert
  to authenticated
  with check (
    (select realtime.topic()) = 'bunjongkid-office'
    and realtime.messages.extension in ('broadcast', 'presence')
    and exists (
      select 1 from public.profiles p where p.id = (select auth.uid())
    )
  );

-- 9. Coffee Corner Mini-Game Leaderboard
create table if not exists public.office_game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_name text not null,
  game text not null check (game in ('catch', 'ox', 'memory', 'worms', 'tetris', 'pacman', 'gartic', 'snake', 'bomberman', 'bombparty', 'uno', 'spyfall', 'flappy')),
  score integer not null check (score >= 0 and score <= 100000),
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_office_game_scores_game_score
  on public.office_game_scores(game, score desc, created_at desc);

alter table public.office_game_scores enable row level security;

create policy "Team members can view office game scores"
  on public.office_game_scores
  for select
  to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()))
  );

create policy "Users can submit own office game scores"
  on public.office_game_scores
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

grant select, insert on public.office_game_scores to authenticated;
grant all on public.office_game_scores to service_role;

-- ============================================================================
-- Example: Promote an existing user to Executive (run after creating user)
-- update public.profiles
-- set role = 'executive', department = 'executive', notion_name = 'ชื่อใน Notion'
-- where email = 'boss@bunjongkid.com';
-- ============================================================================
