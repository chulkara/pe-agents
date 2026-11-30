# Moving Kalling to kalling.co

The site moved from `chulkara.github.io/pe-agents` to `https://kalling.co` on Nov 29, 2026. DNS, GitHub Pages (custom domain, HTTPS enforced) and the Supabase sign-in addresses were set up by hand that night. Old github.io links redirect to kalling.co.

After this change merges, three things outside the site still point at the old address. Do them in this order. Each has a check at the end.

## 1. The local drafting worker (only the profiles already installed on the Mac)

The worker runs from a pinned copy of its code under `~/Library/Application Support/Kalling/worker-<profile>/releases/`. A site deploy or a restart does not update that copy, so an installed worker keeps refusing requests from kalling.co until it is reinstalled from the merged code. There are two profiles, `default` and `pilot`. Reinstall only a profile that is already installed: installing one that is not would add a new login service. Keep each profile's model (4B, 8B or 14B), because `install` uses 4B unless `--model` is given.

First put the checkout on the merged `main`. A plain `git pull` updates whichever branch happens to be checked out, which can be an old one, so name `main` explicitly:

```sh
cd ~/Downloads/pe-agents-rehearsal && git status --short
```

If that lists any changed files, stop and ask before going on. Otherwise:

```sh
if git fetch origin && git switch main && git pull --ff-only origin main && test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"; then echo "on the published main"; else echo "STOP: the fetch failed, or this main is not exactly GitHub's"; fi
```

It must print `on the published main`. Every step has to succeed first: if the fetch fails (no network, signed out), the comparison would only be against an old copy, so it prints `STOP`. A `--ff-only` pull also succeeds when the Mac's `main` has a commit of its own that was never pushed, and that commit would then be installed; the comparison catches that. If it prints `STOP`, do not go on; ask first. Otherwise:

```sh
cd demo && npm ci
grep -c "https://kalling.co" scripts/worker-core.mjs
```

The `grep` must print `1` or more. If it prints `0`, the checkout is not on the merged code: stop.

Then, for each profile, `default` first and then `pilot`:

1. See whether it is installed. If the output shows `"installed": false`, stop here for this profile.

```sh
node --experimental-strip-types scripts/kalling-worker.mjs status --profile default
```

2. Note its model and current runtime, read from its own record:

```sh
node -p "const m=JSON.parse(require('fs').readFileSync(require('os').homedir()+'/Library/Application Support/Kalling/worker-default/service.json','utf8'));m.model+'  '+m.runtime.script"
```

3. Make sure no draft is running, using the `status` output from step 1:
   - `"registered": true`: wait until `worker` shows `"active": null`, running `status` again as needed.
   - `"registered": false`: the service is installed but not running, so nothing can be in progress. Go straight on; `install` re-registers it.

4. Reinstall with the same model. Replace `qwen3:4b` with the model from step 2 if it differs:

```sh
node --experimental-strip-types scripts/kalling-worker.mjs install --profile default --model qwen3:4b
```

5. Check that the new copy has the new address. `install` prints a `Runtime:` line ending in `releases/<folder>/scripts/kalling-worker.mjs`. Put that folder's path in place of `<release>`; the command must print `1` or more:

```sh
grep -c "https://kalling.co" "<release>/scripts/worker-core.mjs"
```

6. After about fifteen seconds, run `status` again and expect `"programMatches": true` and `"fresh": true`.

7. For `default` only, which answers the website on this Mac, ask it directly as kalling.co would. Expect `HTTP/1.1 204` and `access-control-allow-origin: https://kalling.co`. A `403` means it is still running old code: stop.

```sh
curl -si -X OPTIONS http://127.0.0.1:47311/v1/jobs -H 'Origin: https://kalling.co' -H 'Access-Control-Request-Method: POST' | grep -iE '^HTTP|access-control-allow-origin'
```

For the pilot, run steps 1 to 6 with `--profile pilot`, and `worker-pilot` in place of `worker-default` in step 2. The pilot has no local listener, so step 5 is its address check.

## 2. The database (Supabase SQL Editor)

Buyer listing alerts and lender introductions build their links in the database. Migration `20261129000000_kalling_domain_links.sql` changes only those links.

1. Copy the migration: `curl -s https://raw.githubusercontent.com/chulkara/pe-agents/main/demo/production/migrations/20261129000000_kalling_domain_links.sql | pbcopy`
2. In Supabase, open **SQL Editor**, click **New query**, paste and click **Run**. Expect "Success. No rows returned."
3. In a new query, record it:

```sql
insert into supabase_migrations.schema_migrations(version,name) values('20261129000000','kalling_domain_links');
```

4. In a new query, check it. Expect `true`:

```sql
select position('https://kalling.co/#/' in pg_get_functiondef('kalling_private.alert_payload(public.kalling_buyers,jsonb,jsonb)'::regprocedure))>0
   and position('https://kalling.co/#/' in pg_get_functiondef('public.kalling_intro_change(uuid,jsonb)'::regprocedure))>0
   and position('github.io' in pg_get_functiondef('kalling_private.alert_payload(public.kalling_buyers,jsonb,jsonb)'::regprocedure))=0
   and position('github.io' in pg_get_functiondef('public.kalling_intro_change(uuid,jsonb)'::regprocedure))=0
   as domain_links_updated;
```

## 3. The buyer file validator (Supabase Edge Function)

`kalling-verification-file` is deployed (version 2, recorded in `production/activation/2026-11-15-buyer-access.json`). It accepts uploads only from the addresses in its code, so redeploy it to accept kalling.co.

1. In `demo` on the Mac, check again that the checkout is exactly the published `main` (it must print `on the published main`; if it prints `STOP`, do not deploy), then build the bundle (the same command as in `docs/buyer-verification.md`) and copy it:

```sh
if git fetch origin && test "$(git branch --show-current)" = main && test -z "$(git status --short)" && test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"; then
echo "on the published main"
rm -f /tmp/kalling-proof-validator/index.js
node --input-type=module - <<'JS' && pbcopy < /tmp/kalling-proof-validator/index.js && echo "Bundle built and copied"
import {rolldown} from 'rolldown';
const bundle = await rolldown({input: 'production/functions/kalling-verification-file/index.ts', platform: 'neutral'});
await bundle.write({file: '/tmp/kalling-proof-validator/index.js', format: 'esm'});
await bundle.close();
JS
else echo "STOP: the fetch failed, or this is not exactly the published main. Nothing was built or copied."; fi
```

Paste the whole block at once. It must end with `Bundle built and copied`. After `STOP`, nothing is built or copied, and the clipboard still holds whatever it held before, so do not paste into Supabase.

2. In Supabase, open **Edge Functions**, then **kalling-verification-file**, then **Code**. Replace the whole file with the paste and click **Deploy**.
3. Open the function's **Details**. **Verify JWT with legacy secret** must stay **off** (`verify_jwt=false`). The project signs with ES256, which the legacy gateway check cannot read; the function checks every user itself before any private step. If it shows on, turn it off and save.
4. Check from the Terminal. Expect `access-control-allow-origin: https://kalling.co`:

```sh
curl -si -X OPTIONS https://ymbciapnzdmymtthevjp.supabase.co/functions/v1/kalling-verification-file -H 'Origin: https://kalling.co' -H 'Access-Control-Request-Method: POST' | grep -i access-control-allow-origin
```

Do not copy a service-role key to the Mac or the browser for any of this.
