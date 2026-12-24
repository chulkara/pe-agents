# Kalling production foundation — free-tier pilot

Mission: Kalling helps a small acquisition team find, evaluate, acquire, and operate businesses—with agents doing the preparation and people owning the decisions.

## Activation state

**Current:** The 24 foundation checks, owner uploads, 65 buyer-access checks, 90 hosted handover checks and 18 live Mac worker checks passed as reported by Karan and corroborated by hosted state. The Mac proposal used one local Qwen call, about nine seconds and $0 model API charges; it remains pending human review. Its temporary worker is revoked with no live token or session. The sample remains Sold with one Closed transaction and the unchanged handover. There are 27 migrations; all 57 Kalling tables retain RLS and all four buckets remain private. Public registration stays closed. See [hosted validation](../docs/hosted-validation.md) and [the Mac acceptance record](activation/2026-11-16-mac-worker.json). Persistent startup/reboot acceptance subsequently passed and was cleaned up; hosted mobile rehearsal, browser review and launch holds remain. These notes supersede older setup steps below; never expose a server credential or reapply migrations.

This folder contains executable PostgreSQL migrations and isolation/queue tests. The frontend exposes **Accounts & cloud** in the sidebar. The Kalling Free project, private buckets and scheduler are active. The hosted app includes only public connection settings. Fictional-account firm, owner-upload, buyer data-room, closing-file handover and one connected local-model job have passed acceptance as reported and corroborated. The persistent startup/reboot acceptance also passed as reported and its pilot is now stopped after cleanup. The complete hosted mobile/browser rehearsal remains. Frontend changes on the draft review branch have not been deployed to Pages. Never describe publishing the frontend as activating the backend.

The separate [persistent Mac acceptance](../docs/persistent-worker.md) has now passed as reported by Karan: all five post-reboot checks, a fresh connected service status and the read-only proposal/PDF export succeeded. Its verifier requires the prior setup/restart result; the full setup console and local JSON were not imported. Hosted state corroborates one further succeeded local Qwen job and subsequent revocation. Karan then ran cleanup, which removed this pilot login item and credential. The pilot is now stopped; the original worker configuration and private checkpoints remain. Proposal approval and the hosted browser/mobile rehearsal are still open.

## Zero-cost architecture

The [18-check real Mac worker run](../docs/mac-worker-validation.md) is complete. It used local-only `qwen3:4b` against one reviewed fictional passage and preserved the persistent Mac configuration. No new migration, model provider or paid service was required. See [the accepted run](activation/2026-11-16-mac-worker.json).

- GitHub Pages serves the existing React frontend.
- Supabase Free supplies Auth, PostgreSQL and a private Storage bucket.
- Supabase Cron runs one bounded database worker each minute; no additional always-on worker service or paid model calls.
- The only registered handler, `workspace.audit`, checks company/deal references in saved workspace records. This is not an AI agent, financial review, or malware scanner.
- Free projects can pause after inactivity. There is no production uptime promise. Stay on the Free organization plan; do not add paid services or upgrade automatically.

At implementation time the free allowance was 500 MB database and 1 GB files. Check https://supabase.com/pricing before activation. Limits below reduce accidental use but are not a guarantee that all customers together fit the provider quota. Provider usage must be monitored. No credit card is required by this code.

## Activate on a dedicated Free project

1. Create/select a dedicated **Free** Supabase project. Do not apply these migrations to an unrelated application. Keep email confirmation enabled. Configure strong passwords (at least 12 characters), reasonable auth rate limits and the exact frontend Site URL / redirect allowlist. Use the GitHub Pages URL returned by deployment, including `/pe-agents/`.
2. Apply `migrations/001_foundation.sql` once as `postgres`, then `migrations/002_scheduler.sql`. Supabase Cron is `pg_cron`; the second migration adds only two named jobs. Apply the additive `migrations/20261108215809_kalling_invitation_rls.sql` hardening migration as well: it explicitly enables invitation-table RLS and revokes direct client grants. On the live Kalling project these protections were already verified after using the SQL editor’s Run and enable RLS option. Migration 001 creates tables, fixed-path functions, role grants, policies and the **nonpublic** `kalling-private` bucket. Do not reapply an already-applied migration; append changes instead. Then apply `migrations/003_agent_workers.sql` to enable connected research computers (see `docs/research-computer.md`). Apply `migrations/004_owner_portal.sql` for the owner portal (see `docs/owner-portal.md`). Apply `migrations/005_brokerage.sql` for the public HVAC marketplace (see `docs/brokerage.md`).
3. Provision the initial verified test account in the Supabase Auth dashboard, or configure confirmation email delivery before using Create account. Supabase's default email service is limited and may only deliver to project-team addresses. External onboarding and password recovery need a configured email provider; no paid provider or outbound messages are configured here. Use the dashboard for pilot account recovery until email delivery is configured. Do not disable email verification to bypass this limitation.
4. In **Accounts & cloud**, enter the project HTTPS URL and **publishable** key (or legacy `anon` key). These are public connection settings, not admin credentials. The app rejects service-role / secret keys. No service-role key is needed in the browser, GitHub repository or this implementation's scheduler.
5. Sign in, create an empty firm, and open it. Records save to PostgreSQL rather than browser workspace storage. Add a company before uploading originals in **Account, files & jobs → Private files**. Existing local records are not silently copied into cloud storage.
6. Queue a record-reference check. Close the browser, wait for the next minute, reopen it, and verify the persisted result and worker timestamp. If no worker timestamp appears, inspect Supabase Cron; the page never runs the worker itself.

Project URL and publishable key are stored per device. Auth sessions use Supabase's standard SPA session persistence and refresh. Workspace JSON and file bytes are not cached by this app in browser localStorage. The local demo has its own existing storage key. Auth tokens still require normal browser security; this is not an HTTP-only-cookie backend.

## Access and storage model

- Firm membership is stored server-side and checked from `auth.uid()` on every read/write. Four real account roles: owner, admin, analyst, viewer. Workflow responsibility names and recorded review labels remain distinct from authenticated identity.
- All tenant tables use RLS. Ordinary clients have SELECT only; bounded SECURITY DEFINER RPCs handle writes with an empty search path and explicit access checks. Anonymous execution is revoked. Clients cannot self-insert membership, forge audit events, or update queue state directly.
- The creating owner cannot be removed/demoted through these RPCs. Only the owner can grant or change administrator access. Analysts can edit, upload and enqueue; viewers can read/download only. Role changes and revocation are server-enforced even if a stale UI shows an older role.
- Invitations are random, SHA-256 hashed at rest, single-use, verified-email bound, revocable, and expire in seven days. Accepting also rechecks the inviter's current authority. No invitation email is sent by the app. Revoking/changing a member invalidates unused invitations for that email; workers cancel work from requesters who lose write access.
- Original files use server-reserved opaque paths and immutable uploads, no public URLs or app-issued reusable signed links. Downloads use the current authenticated Storage API and current membership. Previously downloaded bytes cannot be recalled after revocation.
- Original-file revisions link only to a prior document belonging to the same firm/company. Storage metadata must match reserved size/type before finalization. Incomplete reservations remain visible and occupy a pilot slot; uploaded-but-unfinalized files can be finalized through the interface. Orphan reservation cleanup and malware scanning are not implemented. No files are executed.
- Existing brief uploads extract source text into the workspace. Original files are stored separately through Private files. Storing an original does not yet trigger document extraction or brief creation. Company-level/external-advisor permissions are not implemented; each member can read the entire firm.

## Durable jobs and concurrent edits

`kalling_enqueue_job` stores an idempotent firm-scoped job. Claims use `FOR UPDATE SKIP LOCKED`, expiring leases, attempt limits and fencing tokens. Stale/cancelled leases cannot complete jobs. Failure uses bounded exponential retry; terminal failure remains inspectable. The scheduler serializes ticks using an advisory transaction lock and executes at most five database-only checks per tick. The database transaction makes current handlers atomic. Longer network/model handlers must be implemented separately with persistent checkpoints, idempotent side effects and explicit budgets; adding a new kind is intentionally blocked today.

Workspace edits require the expected revision. A conflicting write fails rather than overwriting a colleague's data. The UI retains an export of the attempted unsaved state; do not blindly retry it over a newer revision. Server audit events identify the authenticated actor. Application business-review labels are not verified signatures. There is no live coediting or realtime merge yet.

## Pilot bounds and retention

- 3 created firms per user.
- 5,000 companies and 2 MB serialized workspace per firm.
- Last 10 complete workspace revisions retained; server metadata audit is append-only. Export older full snapshots if needed.
- 20 file reservations/originals per firm, each up to 5 MB, including unfinished uploads; 100 MB declared storage cap. No object overwrites or client deletion.
- 20 pending invitations per firm.
- 25 new jobs per firm per day; terminal queue rows retained 30 days; worker cron logs retained 7 days. The metadata audit retains job IDs/status events; it does not retain full result payloads indefinitely.

These controls favor a bounded internal pilot. Free hosting is not a substitute for a tested backup/restore procedure. Before real customer diligence, verify database exports, separately export/download original files, store backups outside the project and rehearse restoration. Free-plan backup availability should not be assumed. Data-retention/deletion requests currently require administrator handling. MFA, stronger approval separation, file scanning, independently audited security and customer-specific retention are later production-hardening work.

## Verification

Run from `demo/`:

```sh
npm ci
npm test
npm run build
```

`production/tests/foundation.test.mjs` executes migration 001 against real PostgreSQL compiled to WASM (PGlite), with small stand-ins for Supabase's Auth identity and Storage metadata contracts. It switches database roles to exercise tenant isolation, privilege escalation, read-only accounts, invitation controls, original-file access, optimistic locking, lease fencing, retries and revocation. It does **not** validate hosted JWT issuance, email delivery, actual Storage transport, simultaneous independent database connections or pg_cron timing.

Hosted acceptance must include two separate accounts/firms: cross-firm reads and guessed object paths fail; revoked membership loses database/file access; stale writes fail; original bytes survive a new device/session; and queued work completes with all browsers closed. Do not mark cloud activation verified until these checks pass against the selected project.

## Stop the scheduler

As the project administrator, disable the two named jobs in Supabase Cron, or execute:

```sql
select cron.unschedule('kalling-foundation-worker');
select cron.unschedule('kalling-foundation-log-retention');
```

This stops execution without deleting firm records or stored files. The frontend can still inspect queued status. No deployment secret or billing change is needed.

## Live project verification · November 8, 2026

The project `ymbciapnzdmymtthevjp` is in US East under the Kalling Free organization, with creation quoted at $0/month. All nine Kalling tables have RLS enabled; invitation records have no direct anon/authenticated read grants; the original-file bucket is nonpublic and limited to 5 MB per object. Both named cron schedules are active and a database worker tick was observed. Public privileged RPCs have no anonymous execution grant.

The security advisor reports an informational no-policy finding for the invitation table: default-deny is intentional because only checked server functions manage invitations. It also flags the authenticated SECURITY DEFINER write RPCs for review. Those are intentional privileged entrypoints with explicit authorization checks and fixed search paths, covered by role-isolation tests; this is not an independent security audit. Do not describe all advisor findings as cleared.

The frontend uses the public project URL and publishable key automatically. Device overrides and explicit disconnect remain available. The default Auth email service requires confirmation and is suitable only for limited internal testing. In Supabase Authentication → URL Configuration, set the Site URL and allowed redirect URL to the exact deployed frontend URL before onboarding; the connector cannot change those settings. Hosted login, file uploads/downloads, and a nonempty background job have not yet been verified with a real signed-in account.

## Email sign-in codes (passwordless, required since the six-digit code became the default)

Supabase's standard email templates send a confirmation or magic **link**, not the six-digit
code the sign-in screen asks for. Before the code flow works on the hosted project, make these
dashboard changes once (Authentication → Email Templates):

1. **Magic Link** template: include `{{ .Token }}` in the body - for example:
   `Your Kalling sign-in code is {{ .Token }}. It is valid for a few minutes. If you did not ask
   for it, ignore this email.` (Keeping `{{ .ConfirmationURL }}` in the same email is optional;
   with both, the email carries a link and a code.)
2. **Confirm sign up** template: include `{{ .Token }}` the same way. With email confirmation
   enabled, a brand-new account's first code is sent through this template, so without the token
   a new buyer receives only a link and cannot finish the code flow.
3. Authentication → Sign In / Up: leave **Email** enabled and email confirmation on; the code
   confirms the address, so the flow satisfies the confirmation requirement. Check the OTP
   expiry (default 1 hour; 5-10 minutes is a reasonable tightening) and leave the OTP length 6.

No database change is involved; this is dashboard configuration only.
