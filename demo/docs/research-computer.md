# Kalling research computer

Sellers and analysts click **Research company** or **Prepare introduction** in Kalling, watch progress, and review what comes back. A connected computer does the work with Qwen running locally through Ollama. Nobody using the app needs Ollama, Terminal or a file.

For the internal pilot, that computer is Karan's Mac. It works whenever it is awake and online. When it is offline, Kalling says so and the work waits, then starts automatically once the Mac reconnects.

## How it works

The browser submits an approved input snapshot to the Supabase queue. The paired Mac claims it, calls local Ollama, and returns a proposal through that queue. The app polls for progress and the result. The optional default-profile demo uses a separate loopback connection.

* **Cloud firms.** The browser saves the assignment to the workspace, then queues it with `kalling_agent_enqueue`. The worker claims it with a 3-minute lease, reports each step, and renews the lease while it works. The result comes back as verbatim JSON. The open page imports it into the existing review screens. Nothing is accepted or sent automatically.
* **Local demo.** If you aren't signed in, the page talks to the same worker on `127.0.0.1:47311`. Only Kalling origins are accepted, and the `Host` header is checked to block DNS rebinding. Chrome may ask to let the site reach apps on this device; allow it. Safari may block loopback requests from an HTTPS page; use Chrome or a cloud workspace.
* **Recovery.**
  * Every model step is checkpointed under its profile's state directory. The default is `~/.kalling-agent/<scope>/<assignment>/`; the pilot keeps separate state under Application Support.
  * If the worker restarts, it resumes the assignment it already holds without spending an attempt.
  * If it sleeps past its lease, another connected computer can take over. The lease token fences the old one out.
  * Model outages pause claiming instead of burning attempts. Interrupted attempts retry with backoff, four attempts at most. After that, the person sees the error and a **Try again** button.
* **Cancellation.** Cancelling in Kalling stops the worker at its next progress report and blocks the result.
* **Security.**
  * The Mac holds a random 256-bit worker token, stored only as a SHA-256 hash in the database, plus the public project key. No service-role key exists in the browser or Mac worker.
  * A token can claim work only for its own firm. It stops working when an owner or admin disconnects the computer, or when the admin who connected it loses that role.
  * Work requested by a member who lost write access is cancelled, not run.

## One-time setup on the Mac (pilot administrator)

The [18-check real Mac worker acceptance](mac-worker-validation.md) passed as reported by Karan and corroborated by hosted state. The subsequent [persistent startup/reboot acceptance](persistent-worker.md) also passed its five explicit post-reboot checks and proposal export. Its separate worker completed one local Qwen call in about nine seconds at $0 model API cost. Karan then ran cleanup: that pilot login item was removed and its hosted credential revoked. The original configuration and private checkpoints remain. The pilot is currently stopped, and the proposal still needs human review. See [the current acceptance record](../production/activation/2026-11-16-persistent-worker.json).

Prerequisites are Node 22.13+ and Ollama in local-only mode with `gemma4:12b` (run `ollama pull gemma4:12b` once). Until it is installed, the worker uses `qwen3:4b` and says so in `status`. The existing `scripts/local-research.mjs configure-local-only` and `doctor` commands check these.

Use the [persistent worker acceptance](persistent-worker.md) for the current fictional pilot. It installs `--profile pilot` under `~/Library/Application Support/Kalling/worker-pilot`, registers `com.kalling.worker.pilot`, pairs it separately and tests a process restart. It leaves the pilot online. A second command after a real reboot and sign-in verifies startup at login. The original `~/.kalling-agent/worker.json`, default login item and local-demo port are preserved.

The installer copies a standalone runtime outside Downloads. Moving a source ZIP does not break it. The absolute Node executable must remain installed; reinstall the service after changing that path. The pilot opens the installed Ollama app at startup, checks the running server's cloud-disabled status and waits if the model or network is unavailable. It never downloads a model or falls back to a hosted provider.

The pilot consumes the hosted firm queue and does not expose a local HTTP listener. To inspect it from a complete current source checkout:

```sh
node --experimental-strip-types scripts/kalling-worker.mjs status --profile pilot
node --experimental-strip-types scripts/kalling-worker.mjs restart --profile pilot
```

Restart and removal require an idle service. A second process using the same profile is refused. Logs are private at `~/Library/Logs/Kalling/pilot/worker.log` and rotate at 2 MB. `service-status.json` contains a PID, fresh heartbeat, model digest and assignment ID; it excludes credentials and prompt contents. `uninstall --profile pilot` stops the login service but retains its private configuration. Use the acceptance controller's `cleanup` command to revoke its hosted credential as well.

The default profile remains available for a new local-demo installation. An existing legacy login item is refused rather than replaced automatically. Do not uninstall, overwrite or re-pair a legacy worker merely to get past a pilot preflight refusal. The current pilot does not need a browser-to-local pairing connection.

### Reading scanned documents on this Mac (Dec 16)

"Read on this Mac" sends a scanned PDF from the browser straight to the worker on `127.0.0.1`, which reads it with Docling (Apple text recognition on a Mac), returns page text only and deletes its working copy. Copies left by a read that never finished are removed every time the worker starts.

* The default profile serves it on its local port, 47311. The hosted pilot serves only the reader, on 47312, and nothing else.
* Only Kalling's own sites may ask (kalling.co and chulkara.github.io). Local development pages are allowed only when the worker runs with `KALLING_DEV_ORIGINS=1`.
* Every read also needs this Mac's reader key. Show it with `node --experimental-strip-types scripts/kalling-worker.mjs reader-key --profile pilot` and paste it when Kalling asks; the page keeps it only until you leave it.
* One read at a time, PDFs only, 30 MB at most.

Set up Docling once in its own environment, outside the repo and the installed worker: `python3.12 -m venv ~/.kalling-reader`, then `~/.kalling-reader/bin/pip install docling ocrmac`, then `npm run reader:check` from `demo/`. Reinstall the pilot afterwards so it serves the reader, and confirm with `curl -s http://127.0.0.1:47312/v1/status`, which should show `"ready":true`.

### Updating for reply sorting (worker 4)

The current worker is `kalling-worker-4`. It supports the existing research, introduction and sale-material drafts, optional execution proposals, and reply sorting: one owner reply and its date, nothing else, from which the local model proposes what the reply means and quotes the words it went by. The database refuses execution work from workers before 3 and reply work from workers before 4. Update a managed pilot only while idle, using a complete checked source snapshot and `install --profile pilot`. The installer verifies its existing registration, stages and imports the new runtime before replacement, and restores the prior registration if bootstrap fails. Follow the pilot acceptance instructions before changing its checked model configuration.

`status` lists the model used for each kind. The default is the install model. A larger model can be set per kind in the selected profile's `worker.json`, for example `{"models":{"cim":"qwen3:14b"}}`; allowed models are `gemma4:12b`, `qwen3:4b`, `qwen3:8b` and `qwen3:14b`. Pull the model with `ollama pull qwen3:14b` first. See `docs/ai-drafting.md` for what each kind does.

The M1 pilot can retain `qwen3:4b`; the larger model is optional. Execution proposals use reviewed cited passages, not whole original files or restricted lender material. A changed transaction cancels stale work. The model cannot sign, send, change permissions, clear a condition or record completion. Coordination still works while the Mac is offline. See [deal execution](deal-execution.md).

## Database

`production/migrations/003_agent_workers.sql` adds `kalling_agent_jobs`, `kalling_agent_workers` and private token and pairing tables. It has RLS read access for firm members. It also adds bounded RPCs: 10 waiting assignments, 40 per day, 5 computers and 5 open codes per firm, a 120 KB packet limit, and 30-day retention of finished rows. Apply it once, after 001/002. The migration is tested in `production/tests/agentWorkers.test.mjs` with real PostgreSQL (PGlite) under the `anon`/`authenticated` roles. `tests/worker.test.mjs` runs the actual worker against that SQL and a simulated local-only Ollama.

## Limits to keep in mind

* While the browser is closed, results stay in the queue. They are imported the next time someone opens that company's research or outreach step.
* Only one assignment runs at a time per computer. Waiting work is processed oldest first.
* The local demo path stores its queue on the Mac (`~/.kalling-agent/local-jobs`), and the browser stores the workspace. Clearing either loses that demo's state.
* Software tests don't establish real-world model accuracy. Keep using the pilot evaluation in `local-research-pilot.md`.

For the accepted fictional proposal, use the read-only PDF and proposal export in [persistent worker acceptance](persistent-worker.md#review-the-earlier-proposal). The review-branch execution panel can discover it through the same queue, but that browser review path has not yet been rehearsed on the hosted site.
