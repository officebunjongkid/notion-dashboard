# คู่มือการใช้งานและปรับแก้ Supabase — BUNJONGKID OS

เอกสารอ้างอิงสำหรับการจัดการบัญชีผู้ใช้, สิทธิ์ (RBAC), ฐานข้อมูล และ Deploy จริงของ **BUNJONGKID OS** (`notion-dashboard`)

---

## 1. ข้อมูลโปรเจกต์ Supabase ปัจจุบัน

- **Organization**: `BUNJONGKID` (Free Plan)
- **Project Name**: `bunjongkid-os`
- **Project Ref**: `wtieohmnmcfihzvdnjfe`
- **Dashboard URL**: https://supabase.com/dashboard/project/wtieohmnmcfihzvdnjfe
- **Region**: Northeast Asia (Seoul, `ap-northeast-2`)
- **Environment Variables** (ตั้งใน `.env.local` และบน Vercel):
  - `NEXT_PUBLIC_SUPABASE_URL` → ดูที่ `Project Settings → Data API → Project URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` → ดูที่ `Project Settings → API Keys → Publishable key` (ห้ามใช้ `service_role` หรือ `secret` key ในตัวแปร `NEXT_PUBLIC_`)
  - `SUPABASE_SERVICE_ROLE_KEY` → ดูที่ `Project Settings → API Keys → Secret keys` (`sb_secret_...`) **ใช้ฝั่ง Server เท่านั้น** สำหรับฟีเจอร์เพิ่ม/ลบ/รีเซ็ตรหัสพนักงานในแอป (ห้ามตั้งชื่อขึ้นต้น `NEXT_PUBLIC_` และห้าม commit ขึ้น Git)

---

## 2. การเพิ่ม / ลบ / เปลี่ยนรหัสผ่านพนักงาน

> **วิธีหลัก (ทำในแอป BUNJONGKID OS ได้เลย)**: ล็อกอินด้วยบัญชี `executive` → แท็บ **Executive (โล่) → จัดการทีม & LINE → จัดการทีม & ชื่อ Notion** → กด **+ เพิ่มพนักงานใหม่** (สร้างบัญชี+ยืนยันอีเมลให้อัตโนมัติ), กดไอคอนกุญแจเพื่อ **รีเซ็ตรหัสผ่าน**, หรือกดไอคอนถังขยะเพื่อ **ลบพนักงาน** (ระบบป้องกันไม่ให้ลบบัญชีตัวเองที่กำลังล็อกอินอยู่)

### 2.1 เพิ่มพนักงานใหม่ผ่าน Supabase Dashboard (ทางเลือกสำรอง)
1. ไปที่ **Authentication → Users** (https://supabase.com/dashboard/project/wtieohmnmcfihzvdnjfe/auth/users)
2. กด **Add user → Create new user**
3. กรอก **Email** จริง และ **Password** ที่ปลอดภัย
4. ติ๊ก **Auto Confirm User?** (เพื่อให้ล็อกอินได้ทันทีไม่ต้องกดยืนยันอีเมล) → กด **Create user**
5. ระบบมี trigger `handle_new_user()` สร้างแถวในตาราง `public.profiles` ให้อัตโนมัติ (ค่าเริ่มต้นเป็น `role = 'staff'`, `department = 'graphic'`)

### 2.2 ตั้งสิทธิ์ (Role), แผนก (Department) และชื่อใน Notion
- **วิธีง่าย (ทำผ่านหน้าเว็บ BUNJONGKID OS)**:
  ล็อกอินด้วยบัญชี `executive` → แท็บ **Executive (โล่) → จัดการทีม & LINE → จัดการทีม & ชื่อ Notion** → เลือก Role / Department / ชื่อ Notion แล้วกดบันทึก
- **วิธีทำผ่าน SQL Editor** (ใช้กรณีตั้ง Executive คนแรก):
  ```sql
  update public.profiles
  set
    role = 'executive',           -- 'executive' | 'staff'
    department = 'executive',     -- 'executive' | 'accounting' | 'graphic' | 'creative' | 'ae'
    full_name = 'ชื่อที่แสดงในเว็บ',
    notion_name = 'ชื่อตรงกับ Notion'
  where email = 'your-real-email@example.com';
  ```

### 2.3 ลบบัญชีทดสอบ (`boss@bunjongkid.com`) หรือพนักงานที่ลาออก
1. สร้างบัญชี Executive จริงของคุณและทดสอบล็อกอินให้เรียบร้อยก่อน
2. ไปที่ **Authentication → Users** → กดปุ่ม `...` ท้ายแถว `boss@bunjongkid.com` → **Delete user** (ตาราง `public.profiles` จะถูกลบตามอัตโนมัติด้วย `on delete cascade`)

### 2.4 เปลี่ยนรหัสผ่านให้ผู้ใช้
- ไปที่ **Authentication → Users** → คลิกชื่อผู้ใช้ → กดเปลี่ยนรหัสผ่าน หรือส่ง Reset Password Email

---

## 3. ตารางฐานข้อมูล & สิทธิ์การเข้าถึง (RLS)

สคีมาทั้งหมดเก็บไว้ที่ `supabase/schema.sql` (เป็น idempotent สามารถรันซ้ำได้ปลอดภัยเมื่อมีการอัปเกรดในอนาคต):

| ตาราง | หน้าที่ | สิทธิ์ (RLS) |
|---|---|---|
| `public.profiles` | โปรไฟล์, Role, แผนก, `notion_name` | ตัวเองดู/แก้ข้อมูลพื้นฐานได้, Executive ดู/แก้ทุกคนได้ |
| `public.daily_reports` | รายงานส่งงานรายวัน | ตัวเองดู/สร้าง/แก้ของตัวเอง, Executive ดู/แก้ทั้งหมด |
| `public.department_items` | งานในโซนแผนก (บัญชี/ครีเอทีฟ/AE) | เฉพาะคนในแผนกนั้น + Executive |
| `public.leave_requests` | คำขอลา / WFH | ทุกคนที่ล็อกอินดูได้, สร้างของตัวเอง, Executive อนุมัติ |
| `public.company_resources` | คลัง SOP & ลิงก์กลาง | ทุกคนที่ล็อกอินดู/เพิ่มได้, เจ้าของหรือ Executive ลบได้ |
| `public.sales_deals` | Sales Pipeline (CRM) | เฉพาะ AE + Executive |
| `public.project_margins` | Project Margin & Scope Guard | เฉพาะ AE + Executive |
| `public.client_approvals` | ลิงก์อนุมัติงานลูกค้า | จัดการเฉพาะ AE + Executive; ลูกค้าดู/กดผ่าน RPC `get_public_client_approval` และ `submit_public_client_approval` ด้วย token เท่านั้น |
| `public.presentation_decks` | Slide Studio Decks | เฉพาะ Creative + AE + Executive |

> **หมายเหตุสำคัญเรื่อง GRANT**: หากเพิ่มตารางใหม่ในอนาคต ต้องใส่คำสั่ง `grant select, insert, update, delete on public.<table_name> to authenticated;` ทุกครั้ง มิฉะนั้น Supabase Postgres จะคืน error `42501 permission denied`

---

## 4. การอัปเดต Schema ในอนาคต

1. แก้ไฟล์ `supabase/schema.sql` ในโปรเจกต์
2. เปิด **SQL Editor** (https://supabase.com/dashboard/project/wtieohmnmcfihzvdnjfe/sql/new)
3. วางเฉพาะส่วนที่เพิ่มใหม่ (หรือวางทั้งไฟล์ `schema.sql` เพราะเขียนแบบ `if not exists` / `create or replace`) แล้วกด **Run**

---

## 5. การ Deploy ขึ้น Vercel ให้ทั้งบริษัทใช้งาน

1. Push โค้ดขึ้น GitHub (`git push origin main`)
2. ใน **Vercel → Project Settings → Environment Variables** ใส่ค่าให้ครบ:
   - `NOTION_TOKEN`
   - `NOTION_PROJECTS_DB_ID`
   - `NOTION_TASKS_DB_ID`
   - `NEXT_PUBLIC_APP_TITLE=BUNJONGKID OS`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - *(ตัวเลือกเพิ่มเติม)* `BLOB_READ_WRITE_TOKEN` (สำหรับแชร์ลิงก์ Brand Kit `/brand/[id]`), `GEMINI_API_KEY`, `LINE_*`
3. กด **Redeploy** บน Vercel

---

## 6. การสลับกลับไปใช้ Demo Mode (ในเครื่อง)

- หากต้องการเทสต์แบบไม่แตะฐานข้อมูลจริง ให้ลบหรือเว้นว่าง `NEXT_PUBLIC_SUPABASE_URL` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY` ใน `.env.local` แล้วรีสตาร์ทเซิร์ฟเวอร์ ระบบจะสลับกลับไปใช้ไฟล์ `data/*.local.json` อัตโนมัติ
