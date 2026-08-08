# AI Classroom Monitoring System — Project Overview

## 1. Purpose
Automatically monitor skill-training classroom sessions: capture frames every 10 minutes,
analyse trainer presence, student attendance, classroom activity and objects with an AI
vision model, then generate a scored report with a Green / Yellow / Red flag and notify
the institute head and inspecting officer.

## 2. Technology stack

### Frontend
- React 19 + TypeScript
- TanStack Start v1 (full-stack React framework, file-based routing via TanStack Router)
- TanStack Query (server-state caching)
- Tailwind CSS v4 (design tokens in `src/styles.css`, premium navy / oklch palette)
- lucide-react (icons), Recharts (charts), sonner (toasts)
- jsPDF (`src/lib/report-pdf.ts`) — one-click branded PDF report with captured images
- Browser `getUserMedia` webcam capture for live session frames

### Backend
- TanStack Start server functions (`createServerFn`) running on the Cloudflare Workers
  edge runtime — no separate Flask/Node server.
  - `src/lib/monitoring.functions.ts` — analyze a capture, finalize a session, build report
  - `src/lib/demo.functions.ts` — idempotent demo-user provisioning
  - `src/lib/ai.server.ts` — vision analysis call
- Auth enforced with `requireSupabaseAuth` middleware (bearer token validated server side)

### Database / storage / auth
- Supabase (provisioned and managed through Lovable Cloud)
  - Postgres database with Row Level Security on every table
  - Supabase Auth (email + password) for the three roles
  - Supabase Storage, private bucket `classroom-images`, read only via short-lived signed URLs

### AI
- Lovable AI Gateway, model `openai/gpt-5.6-sol` (vision), structured JSON-schema output.
- Note: YOLOv8 + OpenCV (Python) cannot run on this serverless runtime, so the vision
  model replaces them for detection of trainer / students / objects (25-item list).
- Scoring itself is deterministic rule-based code (`src/lib/domain.ts`), not the model.

## 3. Scoring and flags (`src/lib/domain.ts`)
- 13 captures per session, one every 10 minutes.
- Weighted score: trainer presence 35%, attendance 30%, objects 15%, capture continuity 20%.
- Flags: Green >= 75, Yellow 50–74, Red < 50 (plus rule reasons stored on the report).

## 4. Database schema (schema `public`)
- `institutes` — name, code, city
- `departments` — institute_id, name, code
- `classrooms` — institute_id, department_id, name, capacity
- `profiles` — id (= auth user id), email, full_name
- `user_roles` — user_id, role (`inspecting_officer` | `institute_head` | `trainer`),
  institute_id, classroom_id
- `sessions` — classroom/department/institute, trainer_id, trainer_name, session_date,
  started_at, ended_at, status (`scheduled|active|ended|completed`), topic, remarks,
  images_captured, images_expected
- `session_images` — session_id, sequence, image_url (storage path), captured_at
- `image_analysis` — session_id, image_id, sequence, trainer_present, student_count,
  objects (jsonb), activity_note, captured_at
- `reports` — session_id + institute/department/classroom, report_date,
  trainer_presence_pct, avg/max/min attendance, objects_detected[], activity_summary,
  performance_score, flag, ai_remarks, reasons[], `deleted_at` (soft delete)
- `notifications` — institute_id, session_id, audience role, type, title, message, flag, read

Enums: `app_role`, `flag_color`, `session_status`.

Private helper functions (schema `private`, SECURITY DEFINER, not callable from the API):
`is_officer`, `has_role`, `user_institute_id`, `user_classroom_id` — used inside RLS policies.

### Access rules (RLS summary)
- Officers see every institute; heads see their institute; trainers see their classroom.
- Only officers can soft-delete a report; deleted reports are hidden from every login.
- Images/analyses readable only by users scoped to that session; uploads are server-side.
- `profiles` / `user_roles` readable only by the owner or an officer.

## 5. Layout / routes
- `/` — login page: **Inspecting Officer** box and **Institute logins** box side by side →
  institute boxes → Institute Head / Trainer boxes → department dropdown for trainers.
- `/_authenticated` — auth gate; `AppShell` with role-based sidebar + top bar.
  - `dashboard` — national overview (officer): KPIs, flag distribution, institute cards
  - `institutes/$instituteId` — institute drill-down (head/officer)
  - `live` — active sessions
  - `trainer` — live capture console: webcam, auto-capture every 10 min, end session
  - `reports` — report table (officer sees a delete action)
  - `reports/$reportId` — full report + captured-frame timeline + Download PDF
  - `analytics` — trends and charts
  - `notifications` — flag alerts

## 6. Demo accounts (password `Demo@12345`)
- Officer: `officer@monitor.gov`
- Heads: `head.hyd@monitor.gov`, `head.del@monitor.gov`
- Trainers: `trainer.hyd.cse@monitor.gov`, `trainer.hyd.civil@monitor.gov`,
  `trainer.del.cse@monitor.gov`, `trainer.del.ece@monitor.gov`

## 7. Running the code outside Lovable
The app needs server environment variables that Lovable injects automatically:
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`,
plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the browser.
The service-role key of the Lovable-managed backend is not exposed, so a local clone must
point at your own Supabase project (run the migrations in `supabase/migrations`) and your
own AI key. Otherwise use the Lovable preview or the published URL.
