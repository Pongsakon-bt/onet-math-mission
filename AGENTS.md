<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
- Exam overview groups question topics into curriculum strands via regex rules in src/data/strands.ts — new topics need no data edits, only a rule if they fall into the wrong strand.
- Student progress is saved to localStorage (src/lib/progress.ts) and, when signed in, mirrored to the `attempts` table — teachers read it via RLS scoped by `teacher_school()`.
- Accounts have no real email: src/lib/account-id.ts derives a deterministic internal email from role + name + OBEC school code; accounts are created only by the `registerAccount` server function (public sign-up is disabled) so the school code is always validated against `schools`.
- Sign-in needs only role + name + password: `signInByName` finds matching profiles server-side and returns a session; sign-up confirms the school from its 10-digit code, and the first teacher of a school creates its `school_sites` row (school back office).
- Essay answers live in `essay_answers`; students insert only, teachers of the same school may update just score/comment (column grants + trigger resets grading fields on insert).
- Per-topic drills (20 mixed-format questions) are AI-written once by `getDrillSet` and cached in `drill_sets` so every student gets the same set; skill/unlock rules live in src/lib/skill.ts (tested).

## Project rules
- Assessment, learning, analysis, results and personal dashboard routes live under the client-only _authenticated gate while preserving their public URL paths, so signed-out navigation cannot mount exam content. AccountProvider owns the sole auth-change subscriber so menus and route access update together.
- Shared headers use BrandHomeLink for consistent logo rendering and navigation to the home page.
- PRE O-NET sets come from `pickPreOnet`: stand-alone questions first, then exact-size subset selection of whole passage/picture groups (reducing singles only when needed), so reading-heavy sets reliably reach 40 without splitting linked questions.
- Unlocking yearly sets, round 2 and analysis is gated by a finished `pre1` attempt (`isPreUnlocked` in src/lib/skill.ts), so the gate lives in one tested place.
- Exam screens recolour `--primary` to the subject colour via `subjectVars`, so components keep using `primary` tokens.
- ExamRunner owns the shared router/pagehide exit guard and notifies sessions with an exit reason; each session saves without redirecting so confirmed exits preserve the intended destination and completed attempts cannot resume.
- PRE sessions enable ExamRunner's requireComplete gate for manual submission; shared exam-completion counts actual sub-item answers automatically, independent of correctness, while exit/time-up behavior stays separate.
- Annual ordinary practice stays device-only; timed rounds use annual-practice.ts with unique annual:<exam-key>:<round-id> full attempts, persisted through progress/session so annual-results.ts and the shared AnnualResults view analyze every round for students and school-scoped teachers without altering PRE gates or prediction weights.
- Teacher PRE resets use an authenticated atomic SQL function with school/role checks and durable reset timestamps; protected navigation clears stale device answers and a database trigger rejects re-uploaded reset results.
- Math post-exam study resolves canonical questions by saved attempt question IDs and uses shared MathSolution for results and submitted exam review; static teaching notes never change original questions or answer keys and incomplete source explanations are flagged.
- Thai post-exam study resolves canonical IDs and shares ThaiSolution between saved results and annual review; preserve source passages, steps, keys and essay rubrics, keeping general reading strategies distinct from verified per-question reasoning.
- English post-exam study resolves canonical IDs and shares EnglishSolution between results and annual review; preserve source passages/options/keys/reasons and reuse device speech, separating general strategies from verified explanations.
- Device English speech waits for voices, prioritizes enhanced/native English via english-speech.ts, preserves dialogue pauses and blank silence, and coordinates a single active reader without paid generation.
- Admin role (app_role 'admin') signs in with first name "admin"; all admin data goes through src/lib/admin.functions.ts, which checks has_role before using the service client, so RLS stays school-scoped for everyone else.
- Classes: students carry `profiles.grade/room/active`; teacher class picking (`teacher_classes`) and assignments were removed from the UI (tables kept unused); class label helpers live in src/lib/assignments.ts. Keep school management simple. Profile school/active changes go only through server functions in src/lib/classes.functions.ts (a trigger blocks direct edits), because the sign-in email is derived from the school code.
- Predicted score and certificate rules live in prediction.ts and skill.ts; insights.functions.ts returns school aggregates and teacher drafts. Automatic essay grading uses essay-grading.functions.ts with own-answer authorization, canonical exam rubrics and persistent denial state; teacher corrections override AI grades and essay totals stay separate from objective-only analytics.
- LevelOverview accepts chart content between subject cards and overall analysis; FourSubjectRadar reuses attemptPct for cross-subject scores to keep dashboard summaries consistent.
- School learning resources use three numbered slots and school-scoped RLS, separate from admin system links, so limits and cross-school isolation hold for direct requests too.
- Teacher/admin curriculum access exemptions use hasFullContentAccess on validated accounts; keep student milestone functions and school-scoped editing policies unchanged because content access is not administrative authority.
- Tutoring plans use a deterministic curriculum allocator and shared O-NET calendar; the authenticated save function derives teacher/school ownership and recomputes the schedule so browser input cannot assign another school.
- Science post-exam study resolves canonical IDs and shares ScienceSolution between results and annual review; preserves source steps/keys and flags incomplete explanations.

- Shared drills use HMAC-signed capability links and attempt envelopes in shared-drill modules; public calls only read the linked cached drill and strip keys/solutions, score server-side, and keep guest results on-device outside account analytics. This is the only public assessment exception.
- Build shared drill URLs through share-url.ts using the public deployment origin, never window.location.origin; editor and preview origins require project access and cannot be shared with guests.
- Feedback uses authenticated sender functions and private per-user image paths; admin list/status functions stay in admin.functions.ts behind the existing role check, so school-scoped access is unchanged.
- Admin school activity derives first signup from profile dates and uses Thailand Monday boundaries for weekly filters, distinguishing new schools from new users in existing schools.
- Homepage update history is shared by signed-out and signed-in video sections through HomeUpdates, so both states show the same six milestones.
