# MASTER PROMPT — AI Classroom Monitoring System

> Copy everything below the line to rebuild this project from scratch in one prompt.

---

## 1. Objective

Build a complete, production-grade, full-stack **AI-powered Classroom Monitoring System** for
government skill-training institutes. The system automatically monitors live classroom sessions,
captures frames at fixed intervals, analyses them with an AI vision model (trainer presence,
student attendance, classroom activity, classroom objects), computes a deterministic performance
score, assigns a **Green / Yellow / Red** flag, generates a report (viewable online, downloadable
as **PDF** and **Excel**) and notifies the institute head and the inspecting officer.

---

## 2. Technology stack (use exactly this)

### Frontend
- **React 19 + TypeScript**
- **TanStack Start v1** (full-stack React framework, SSR + server functions)
- **TanStack Router** (file-based routing in `src/routes`, generated `routeTree.gen.ts`)
- **TanStack Query** (server-state caching, `ensureQueryData` in loaders + `useSuspenseQuery`)
- **Vite 7** build tool (config via `@lovable.dev/vite-tanstack-config`)
- **Tailwind CSS v4** — all tokens in `src/styles.css` via `@theme` (no `tailwind.config.js`)
- **shadcn/ui** component primitives (Radix under the hood) in `src/components/ui`
- **lucide-react** icons, **Recharts** charts, **sonner** toasts
- **jsPDF** (`src/lib/report-pdf.ts`) — branded one-click PDF with captured images
- **xlsx (SheetJS)** (`src/lib/report-workbook.ts`) — multi-sheet Excel export
- Browser **`getUserMedia`** webcam capture for live session frames

### Backend
- **TanStack Start server functions** (`createServerFn` from `@tanstack/react-start`) running on the
  **Cloudflare Workers edge runtime** — there is no Flask/Node/Express server.
  - `src/lib/monitoring.functions.ts` — analyze a capture, finalize a session, build report
  - `src/lib/demo.functions.ts` — idempotent demo-user provisioning
  - `src/lib/ai.server.ts` — vision analysis call (server-only)
- Auth enforced server-side by `requireSupabaseAuth` middleware (validates the bearer token);
  the client attaches the token via `functionMiddleware` in `src/start.ts`.
- Privileged writes use the service-role admin client, imported **inside** handlers only.

> **Note on YOLOv8 / OpenCV:** the original spec asked for a Python Flask backend running
> YOLOv8 + OpenCV. That cannot run on a serverless edge runtime, so object/person detection is
> performed by a multimodal AI vision model instead. Scoring stays deterministic rule-based code.

### Database / Auth / Storage — Supabase (via Lovable Cloud)
- **Postgres** with **Row Level Security on every table**
- **Supabase Auth** (email + password) for three roles
- **Supabase Storage**, private bucket `classroom-images`, readable only through short-lived
  signed URLs; uploads performed server-side
- Access from code:
  - browser: `@/integrations/supabase/client`
  - authenticated server fn: `requireSupabaseAuth` → `context.supabase`
  - privileged: `@/integrations/supabase/client.server`

### AI tools
- **Lovable AI Gateway** (`https://ai.gateway.lovable.dev/v1/chat/completions`),
  header `Lovable-API-Key: ${LOVABLE_API_KEY}` (server-only secret)
- Model: **`openai/gpt-5.6-sol`** (vision), `reasoning_effort: "none"`
- **Strict JSON-schema structured output** (`response_format.json_schema`, `strict: true`)
- The model returns only raw detections; all scoring is done in `src/lib/domain.ts`

### Design tooling
- Tailwind CSS v4 semantic design tokens (oklch) — **premium navy** palette, no hardcoded colours
- shadcn/ui variants for buttons, cards, tables, dialogs, dropdowns, badges
- lucide-react iconography, Recharts for analytics, sonner for toasts
- Layout: glassy cards, soft shadows, decorative radial glows, rounded-2xl surfaces,
  step-indicator login flow, colour-coded flag badges (green / amber / red tokens)

---

## 3. AI vision prompt (exact)

System prompt:

```
You are a classroom monitoring vision analyst for a skill training institute.
You receive one still frame captured from a classroom camera.
Detect and report only what is visible:
- whether a trainer/instructor is present (an adult standing, teaching, or at the board/desk facing students)
- how many students are visible
- which classroom objects are visible from this list: chairs, desks, tables, whiteboard, blackboard,
  marker, duster, computers, laptops, projector, screen, tv, books, notebooks, papers, pens, pencils,
  bags, bottles, phones, fans, lights, air conditioner, clock, charts
Small handheld items (pen, book, notebook, phone) count as visible even when only one person is holding one.
Report every object you can actually see, and nothing you cannot.
Return an honest, conservative estimate of people. If the frame is empty, dark or unreadable,
report zero students and no trainer.
```

Response schema (strict): `trainer_present: boolean`, `student_count: integer`,
`objects: string[]` (enum of the 25 items above), `activity_note: string`.

**Trainer vs student differentiation** is visual/heuristic: an adult standing, at the board, or
facing the class is the trainer; seated people facing forward are students.

---

## 4. Scoring & flags (`src/lib/domain.ts`, deterministic)

- **13 captures per session**, one every **10 minutes**.
- Weighted score:
  - trainer presence **35%**
  - attendance **30%** (avg students ÷ (capacity × 0.75))
  - objects **15%** (required: chairs, desks, whiteboard = 85%; bonus: computers, projector = 15%)
  - capture continuity **20%** (frames ÷ 13)
- Penalty: −8 if attendance swing `(max−min)/avg > 0.4`.
- Flags: **Green ≥ 85**, **Yellow 60–84**, **Red < 60**.
- Aliases normalise detections (table→desks, blackboard→whiteboard, laptop→computers, tv/screen→projector).
- Report stores `reasons[]` explaining the flag in plain English.

---

## 5. Database schema (schema `public`)

| Table | Key fields |
|---|---|
| `institutes` | name, code, city |
| `departments` | institute_id, name, code |
| `classrooms` | institute_id, department_id, name, capacity |
| `profiles` | id (= auth user id), email, full_name |
| `user_roles` | user_id, role (`inspecting_officer` / `institute_head` / `trainer`), institute_id, classroom_id |
| `sessions` | classroom/department/institute, trainer_id, trainer_name, session_date, started_at, ended_at, status (`scheduled/active/ended/completed`), topic, remarks, images_captured, images_expected |
| `session_images` | session_id, sequence, image_url (storage path), captured_at |
| `image_analysis` | session_id, image_id, sequence, trainer_present, student_count, objects (jsonb), activity_note, captured_at |
| `reports` | session_id + institute/department/classroom, report_date, trainer_presence_pct, avg/max/min attendance, objects_detected[], activity_summary, performance_score, flag, ai_remarks, reasons[], `deleted_at` (soft delete) |
| `notifications` | institute_id, session_id, audience role, type, title, message, flag, read |

Enums: `app_role`, `flag_color`, `session_status`.
Every table: `created_at` / `updated_at` + update trigger, explicit `GRANT`s, RLS enabled.

**Private SECURITY DEFINER helpers** (schema `private`, not API-callable, EXECUTE revoked from
anon/authenticated): `is_officer`, `has_role`, `user_institute_id`, `user_classroom_id` — used inside
RLS policies to avoid recursion. Roles are **never** stored on `profiles`.

### RLS summary
- Officers see every institute; heads see their own institute; trainers see their own classroom.
- Only officers can soft-delete a report; deleted reports are hidden from all three logins.
- Images/analyses readable only by users scoped to that session; uploads server-side only.
- `profiles` / `user_roles` readable only by the owner or an officer.
- Storage: read allowed via folder-path ownership check; writes restricted to the server role.

---

## 6. Layout / routes

- `/` — **login page**: two top-level boxes — *Inspecting Officer* and *Institute Logins*.
  Clicking Institute Logins reveals **two side-by-side institute boxes**; picking one reveals
  **Institute Head** and **Trainer** boxes; picking Trainer reveals a **department dropdown**.
  Step indicators, card layout, decorative glows, highlighted selection rings.
- `/_authenticated` — auth gate (`ssr: false`, redirects to `/`), `AppShell` with role-based
  sidebar + top bar.
  - `dashboard` — national overview (officer): KPIs, flag distribution, institute cards
  - `institutes/$instituteId` — institute drill-down (head / officer)
  - `live` — active sessions
  - `trainer` — live capture console: webcam preview, auto-capture every 10 min, end session
  - `reports` — report table; **Delete** action for officers only; **Download Excel** for
    officers (all 4 trainers) and heads (own institute's trainers only)
  - `reports/$reportId` — full report + captured-frame timeline (signed URLs) + **Download PDF**
  - `analytics` — trends and charts (Recharts)
  - `notifications` — flag alerts

### Excel export (`src/lib/report-workbook.ts`)
One workbook, **one sheet per trainer**, each row = one generated report with all report fields
plus a clickable **PDF report** link column pointing to the report page. Regenerated on demand so
it always matches the latest reports. Officer = all trainers; head = own institute only.

---

## 7. Roles & demo accounts (password `Demo@12345`)

- Officer: `officer@monitor.gov`
- Heads: `head.hyd@monitor.gov`, `head.del@monitor.gov`
- Trainers: `trainer.hyd.cse@monitor.gov`, `trainer.hyd.civil@monitor.gov`,
  `trainer.del.cse@monitor.gov`, `trainer.del.ece@monitor.gov`

Institutes: **Hyderabad Training Institute** (CSE Lab 1, Civil Studio A) and
**Delhi Training Institute** (CSE Lab 2, Electronics Lab).
Seed ~14 days of historical sessions, image analyses and reports so every dashboard is populated.

---

## 8. Privacy & security requirements

- Images live in a **private** storage bucket; access only via short-lived signed URLs.
- Frames are sent to the AI gateway for analysis only, never used for model training.
- Service-role key and DB password stay server-side and are never exposed to the browser.
- RLS on every table; no anonymous sign-ups; no auto-confirm email.
- Soft-deleted reports are invisible to all roles.

---

## 9. Environment variables

Browser: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`
Server: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_API_KEY`

Running a local clone requires these server secrets; the managed service-role key is not exported,
so a local clone must point at your own Supabase project (run `supabase/migrations`) and your own AI key.
