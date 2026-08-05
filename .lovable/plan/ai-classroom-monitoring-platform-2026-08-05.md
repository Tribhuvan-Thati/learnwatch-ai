# AI Classroom Monitoring Platform

A premium SaaS-style monitoring portal for an Inspecting Officer overseeing two skill training institutes, with AI analysis of classroom images, automatic reports, and Green/Yellow/Red flags.

## Scope adjustments (important)

- **No Python/Flask/YOLOv8.** Lovable runs a TypeScript serverless backend; a Python server with YOLOv8 + OpenCV can't be hosted here. Image analysis will use Lovable AI vision instead: each captured frame is sent to an AI vision model that returns trainer presence, student count, and detected classroom objects (chairs, desks, whiteboard, computers, projector). The report fields, scoring rules, and flag logic stay exactly as specified.
- **Flag scoring stays rule-based** (deterministic code, not AI-decided), using trainer presence, attendance, objects present, activity, and session continuity.
- Backend logic runs as server functions; database, auth, and image storage use Lovable Cloud.

## Structure and data

Institutes and departments seeded exactly as specified:
- Hyderabad Training Institute — Computer Science & Engineering, Civil (1 classroom each)
- Delhi Training Institute — Computer Science & Engineering, Electronics (1 classroom each)

Tables: profiles, user_roles (inspecting_officer / institute_head / trainer), institutes, departments, classrooms, sessions, session_images, image_analysis, reports, notifications. RLS scopes Institute Heads to their institute and Trainers to their classroom; the Inspecting Officer sees everything.

Seeded demo accounts (one officer, two institute heads, four trainers) plus ~2 weeks of historical sessions, analyses, reports and flags so every dashboard and chart is populated on first login.

## Session workflow

1. Trainer clicks **Start Session** — browser webcam permission is requested, live preview shows.
2. A frame is auto-captured every 10 minutes, uploaded to storage, and analyzed. Counter shows `Image 5 / 13`; session timer runs. (A fast demo mode compresses the interval so the flow can be shown without waiting two hours.)
3. Each image is analyzed on capture: trainer present (yes/no), student count, objects detected.
4. Trainer clicks **End Session**, enters Session Topic + optional Remarks, submits.
5. All 13 analyses are aggregated into one report: trainer presence %, average/max/min attendance, objects detected, activity summary, performance score, flag, AI remarks and reasons. Yellow/Red flags fire notifications to the Institute Head and Officer.

## Screens

- **Login** — one page, role selector, illustration left / form right.
- **Inspecting Officer dashboard** — 9 stat cards, institute cards with score/departments/sessions/flag, charts (attendance trend, institute performance, flag distribution, performance comparison).
- **Institute Head dashboard** — departments, trainers, today's sessions, attendance, reports, AI analysis, performance, Yellow/Red alerts.
- **Trainer dashboard** — start/end session, timer, capture counter, topic+remarks form, generated report.
- **Live Classroom** — live status, capture timeline, captured images, AI detections, attendance, trainer presence, objects.
- **Report page** — attendance graph, trainer presence graph, objects, AI observations, score, flag, reasons; printable layout.
- **Analytics** — attendance trend, institute/department comparison, flag distribution, weekly performance, progress bars.
- **Notifications** — yellow/red flags, report generated, session completed.

## Design

Sticky deep-navy sidebar (#0F172A) + sticky top bar, background #F4F7FB, white rounded cards with soft shadows and glass panels, royal blue #3B82F6 primary, indigo #6366F1 accent, success/warning/danger #22C55E/#F59E0B/#EF4444. Poppins headings, Inter body. Subtle fade-ins, card hover, animated progress bars, skeletons, toasts. Responsive desktop/laptop/tablet.

## Technical notes

- TanStack Start + React + Tailwind (project's fixed router; React Router is not used), Recharts for charts, Lucide icons.
- Lovable Cloud: Postgres + Auth + Storage bucket for captured images; DB stores only image URLs.
- Server functions handle: image upload record, AI vision analysis per image, report generation, score/flag calculation, notification creation.
- Capture uses `getUserMedia` + canvas frame grab; requires the trainer tab to stay open during the session.
- Each route gets its own SEO head metadata.

## Build order

1. Cloud enable, schema + RLS + seed data, storage bucket
2. Design system, layout shell, login + role routing
3. Trainer session flow with webcam capture and AI analysis
4. Report generation, scoring, flags, notifications
5. Officer + Institute Head dashboards, live classroom, analytics
