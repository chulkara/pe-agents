# Moving Kalling to kalling.co

The site moved from `chulkara.github.io/pe-agents` to `https://kalling.co` on Nov 29, 2026. DNS, GitHub Pages (custom domain, HTTPS enforced) and the Supabase sign-in addresses were set up by hand that night. Old github.io links redirect to kalling.co.

After this change merges, three things outside the site still point at the old address. Do them in this order. Each has a check at the end.

## 1. The local drafting worker (only the profiles already installed on the Mac)

The worker runs from a pinned copy of its code under `~/Library/Application Support/Kalling/worker-<profile>/releases/`. A site deploy or a restart does not update that copy, so an installed worker keeps refusing requests from kalling.co until it is reinstalled. There are two profiles, `default` and `pilot`. Reinstall only a profile that is already installed: installing one that is not would add a new login service. Keep each profile's model (4B, 8B or 14B), because `install` uses 4B unless `--model` is given.

First update the code:

```sh
cd ~/Downloads/pe-agents-rehearsal && git pull && cd demo && npm ci
```

Then, for each profile, `default` first and then `pilot`:

1. See whether it is installed. If the output shows `"installed": false`, stop here for this profile.

```sh
node --experimental-strip-types scripts/kalling-worker.mjs status --profile default
```

2. Note its model and current runtime, read from its own record:

```sh
node -p "const m=JSON.parse(require('fs').readFileSync(require('os').homedir()+'/Library/Application Support/Kalling/worker-default/service.json','utf8'));m.model+'  '+m.runtime.script"
```

3. Wait until no draft is running (`status` shows `"active": null` under `worker`), then reinstall with the same model. Replace `qwen3:4b` with the model from step 2 if it differs:

```sh
node --experimental-strip-types scripts/kalling-worker.mjs install --profile default --model qwen3:4b
```

4. Check. The `Runtime:` line that `install` prints should name a different `releases/<folder>` than the runtime from step 2. After about fifteen seconds, run `status` again and expect `"programMatches": true` and `"fresh": true`.

For the pilot, run the same four commands with `--profile pilot`, and `worker-pilot` in place of `worker-default` in step 2. The pilot has no local listener and is only reinstalled if step 1 shows it installed.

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

1. In `demo` on the Mac, build the bundle (the same command as in `docs/buyer-verification.md`), then copy it:

```sh
node --input-type=module - <<'JS'
import {rolldown} from 'rolldown';
const bundle = await rolldown({input: 'production/functions/kalling-verification-file/index.ts', platform: 'neutral'});
await bundle.write({file: '/tmp/kalling-proof-validator/index.js', format: 'esm'});
await bundle.close();
JS
pbcopy < /tmp/kalling-proof-validator/index.js
```

2. In Supabase, open **Edge Functions**, then **kalling-verification-file**, then **Code**. Replace the whole file with the paste and click **Deploy**.
3. Open the function's **Details**. **Verify JWT with legacy secret** must stay **off** (`verify_jwt=false`). The project signs with ES256, which the legacy gateway check cannot read; the function checks every user itself before any private step. If it shows on, turn it off and save.
4. Check from the Terminal. Expect `access-control-allow-origin: https://kalling.co`:

```sh
curl -si -X OPTIONS https://ymbciapnzdmymtthevjp.supabase.co/functions/v1/kalling-verification-file -H 'Origin: https://kalling.co' -H 'Access-Control-Request-Method: POST' | grep -i access-control-allow-origin
```

Do not copy a service-role key to the Mac or the browser for any of this.
