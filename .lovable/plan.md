# Fix auto-capture + shorten session to 1 hour (7 frames)

## Why frames are not actually captured

In the trainer page the auto-capture timer is created inside an effect that depends on the
`capture` mutation object and on the `active` session row. Both change identity on every render
(the active-session query refetches every 15 seconds), so the 10-minute interval is cleared and
recreated again and again and **never reaches 10 minutes** — no capture ever runs. The toast the
trainer sees comes from the session-start / manual actions, not from a real stored frame.

A second, smaller problem: nothing is captured at the moment the class starts, and a capture can
fire before the webcam has produced a first frame (`videoWidth === 0`), which throws silently.

## What I will change

1. `src/routes/_authenticated/trainer.tsx`
   - Replace the unstable interval with a schedule anchored to the session's `started_at`:
     capture at 0, 10, 20, 30, 40, 50, 60 minutes. A stable ref holds the latest capture function,
     so query refetches no longer reset the timer.
   - Wait for the video to be ready (`videoWidth > 0`) before the first shot, retrying briefly.
   - Guard against duplicate captures for the same sequence number.
   - Stop automatically once all 7 captures are done and show "captures complete – end session".
   - Update the on-screen text: "captured at class start, then every 10 minutes for 1 hour
     (7 total)".
   - Only show the "captured" toast after the server confirms the frame was stored.

2. `src/lib/domain.ts`
   - `TOTAL_CAPTURES` 13 → **7**; add `SESSION_DURATION_MINUTES = 60`. Capture interval stays 10.
   - Scoring continuity now uses 7 expected captures (no formula change, just the constant).

3. `src/lib/monitoring.functions.ts`
   - Return an explicit `stored: true` / storage path from `analyzeCapture`, so the UI can only
     report success when the image really landed in storage.

## Not changed

Existing reports, database schema, storage layout, roles, PDF/Excel exports and the AI provider
chain all stay exactly as they are. Older 13-capture sessions keep their historical numbers.
