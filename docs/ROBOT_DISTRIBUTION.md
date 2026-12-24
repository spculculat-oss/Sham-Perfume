# Robot distribution — where each robot runs (2026-11)

GitHub suspended the account in November 2026 because the repository's Actions looked like abuse: about 33
scheduled robots (one every 10 minutes) running more than 250 times a day, ~150 bot commits a day, and robots
collecting data from other websites. In the appeal that got the account back, the owner gave GitHub Support
these **commitments**. Every change to `.github/workflows/` must keep them:

1. **No robot timetable on GitHub.** The only `schedule:` left is the daily live-site check (`live-smoke.yml`).
   `tests/opsLive.test.ts` fails if any other workflow gets a cron.
2. **Few, batched commits.** Robots do not commit their results one by one. They write to the database
   (Neon) and file storage, and the site reads them from the backend. At most one daily snapshot commit.
3. **No collecting data from other websites through Actions.** This covers the importer, discover, carriers,
   trade, news, finance FX and senses.
4. **Actions only build, test and deploy our own site:** `pages.yml`, `shaheen-keys.yml`, the post-deploy
   checks (`product-pages-check.yml`, `aistudio-intake.yml`), `live-smoke.yml` and owner orders
   (`owner-control.yml`, `platform-state.yml` on issues).
5. Follow GitHub's Terms of Service and Acceptable Use Policies.

The robot workflows are kept with **`workflow_dispatch` (manual run) only**, so the owner can still run one by
hand in an emergency. Do not run the data-collecting ones from GitHub.

## Where the robots go

**Since 2026-12-24 the owner's own Ubuntu machine is the primary home of the robots** (his choice: all 33 robots
on his local Ubuntu box, with Render and Hugging Face kept as fallbacks). The same server code runs there natively
under `systemd` — no Docker — through `scripts/robots/ubuntu/setup.sh` and `sham-robotsctl.sh`, with Arabic owner
steps in [`docs/UBUNTU_ROBOTS.md`](UBUNTU_ROBOTS.md). Keys live only in `/etc/sham-robots/env` (0640,
root:`sham-robots`), never in the repository. The status page binds to `127.0.0.1:10000` by default (`ROBOTS_BIND`);
the day's results reach `main` in the one daily snapshot commit, which is how the admin's ops map sees them on a
local machine. `ROBOTS_HEAVY=1` is on by default on Ubuntu (more RAM, `TEACHER_MODEL_CACHE` for the local model,
`ROBOTS_NODE_OPTIONS` for Node), and `ROBOTS_PUBLIC_URL` / `VITE_ROBOTS_SERVER_URL` are optional if the owner later
exposes the box through a domain or tunnel.

**Since 2026-11-19 the robots' server also runs on Render** (a Render account signed in with GitHub), and since
2026-11-20 on a free Hugging Face Space. One small web service, defined in `render.yaml` (or the Space's
`Dockerfile`), runs every robot of `SCHEDULES` on its timetable, one at a time:

- **Code:** `scripts/robots/` — `registry.ts` (each robot's steps, settings and allowed keys, copied from its
  workflow), `runner.ts` (the rules, tested in `tests/robotsServer.test.ts`), `server.mts` (the loop, the daily
  snapshot and a read-only status page), `boot.sh` + the root `Dockerfile` (Node 22, the pinned Bun, git, gh, Python; `.dockerignore` sends only `boot.sh`). `scripts/robots/ubuntu/` adds the native Ubuntu installer, systemd unit, control command and key template.
- **The owner's switches** (`controls.json`) and **the State's pauses** (`state-orders.json`) are read fresh from
  `main` before every run, with the same rule as every workflow's gate (`scripts/owner/gateRule.mjs`). The old host-level
  `ROBOTS_ENABLED=0` switch no longer disables the timetables; use the owner's `freeze` / `unfreeze` or per-robot
  `pause` / `resume` controls instead.
- **One commit a day** (commitment 2): results stay on the server and go to `main` in one snapshot commit at
  `ROBOTS_SNAPSHOT_HOUR`:30 UTC (default 02:30), with the robots' data files only — never code, never the owner's
  switches. `scripts/ci/publish.mjs` does nothing per robot there (`SHAM_PUBLISH_MODE=batch`). The push starts
  `pages.yml`, which runs the full test suite before deploying.
- **Collecting data** (importer, discover, carriers, trade, news, senses) happens on the robots' server — Ubuntu
  primarily, Render/HF as fallbacks — never on GitHub (commitment 3). The importer still obeys L-03:
  `SHAM_ALLOW_SCRAPE` is the owner's setting only.
- **Keys:** entered by the owner himself: `sudo sham-robots keys` → `/etc/sham-robots/env` on Ubuntu, or the
  Blueprint / Space secrets on the hosted fallbacks. Each robot sees only the keys its workflow gave it.
  `ROBOTS_GITHUB_TOKEN` (the owner's fine-grained token for this repository) pushes the daily snapshot and lets the
  patrol, the meeting and the State open issues and review pull requests.
- **Hosted free plan limits (Render/HF):** 512 MB (Render) and a small CPU share. Steps that need more are skipped
  and say so on the status page until `ROBOTS_HEAVY=1`: the local AI teacher (llama.cpp), the photo cleaner,
  phone-browser checks (`product-pages-check`, the maneuver's browser pass) and the AI Studio bridge (it builds the
  whole site). On Ubuntu `ROBOTS_HEAVY=1` is on by default (Chrome and ~8 GB RAM recommended). A free service
  sleeps after 15 minutes (Render) or 48 hours (Space) without visits; the server visits its own `/health` every
  10 minutes and the admin's live map wakes it too. A host can restart: the server publishes the day's results
  before it stops.
- **Where it runs (no card):** the owner's free Hugging Face Space `sham3331/sham-robots` (Docker, CPU basic 2 vCPU /
  16 GB) — `scripts/robots/huggingface/Dockerfile` runs `scripts/robots/space-setup.sh` (the same tools as the root
  Dockerfile) and the same `boot.sh`; the keys are the Space's secrets. A free Space sleeps after 48 hours without
  visits; `SPACE_HOST` gives the server its own address to visit. Steps: `docs/HUGGINGFACE_ROBOTS.md`. Render stays
  the other home (`render.yaml`).
- **The ops map** reads an optional `VITE_ROBOTS_SERVER_URL` (when the Ubuntu box is exposed), then
  `https://sham3331-sham-robots.hf.space/status`, then `https://sham-robots.onrender.com/status`
  (`ROBOTS_SERVER_URLS` in `src/utils/opsLive.ts`)
  next to GitHub's runs. On a local Ubuntu box with no public address, the map sees the daily snapshot commit on
  `main` from GitHub. The pre-meeting check and the patrol judge the robots by their runs on the server.

| Group | Robots | Main place | Fallback |
|---|---|---|---|
| A. Browser & checks | patrol, Manus tours, expert checker, inspection rotation | Ubuntu robots' server (`ROBOTS_HEAVY=1`, Chrome) | Render / HF; manual run on GitHub |
| B. Import & prices | importer + images, trade (FX, shipping), carriers, news, discover | Ubuntu robots' server (respecting L-03 and contracts) | Render / HF; PythonAnywhere (FX only) |
| C. Learning | academy, brain/mind lab, council, languages, localization | Ubuntu robots' server (+ Hugging Face for storage) | Render / HF |
| D. Heavy experiments | model training, local teacher | Ubuntu with `ROBOTS_HEAVY=1` (local llama.cpp + cached model) | Kaggle / Colab, by hand, or Render |
| E. Governance | Platform State, ops map, escalation | Ubuntu robots' server (own copy of the site) + GitHub on the owner's issues | Render / HF |
| F. Watchdog | is the site/backend/server up | daily `live-smoke.yml` + the doctor every 10 min on Ubuntu | Render / HF; GitLab, once a day |
| G. Backups | code mirror, encrypted DB dump, restore test | GitLab mirror (`pages.yml`) | Google Drive |
| H. Build & deploy | tests, build, deploy | GitHub Actions (on push / PR only) | GitLab |

The Arabic setup steps for the owner are in `docs/RENDER_ROBOTS.md`.

### The light robots (2026-10): the pressure taken off GitHub

Moving *everything* off GitHub failed for one reason worth writing down: `scripts/robots/` runs a full copy of the site
(bun install, its own clone, a TypeScript runner) — that needs a real server, so it was never something a cheap box
could take. What a cheap box **can** take is the opposite kind of robot: the one that only asks the live site a
question and writes one line.

- **Code:** `scripts/light/` — `jobs.ts` (the checks, no imports, `fetch` injected), `server.mts` (`/`, `/health`,
  `/status`), `Dockerfile` (Node 22, **nothing installed**: no bun, no site copy). Arabic setup paths are
  `docs/NORTHFLANK_ROBOTS.md` and `docs/CLOUDFLARE_ROBOTS.md`.
- **Cloudflare option:** `scripts/light/cloudflare/worker.ts` runs those same six read-only checks on a Cron Trigger.
  It does not run the owner-controlled workflow bots or change their gates. Leave `live-smoke.yml` and all owner
  switches untouched until the Worker is deployed and its `/status` has been verified.
- **What moves:** the site check, the store, payment settings, Shahin's space, the admin door (401 to a stranger is
  the healthy answer) and the sitemap. What does not: anything that clones, installs, runs the site's code or asks an
  AI engine (patrol, council, pre-check, importer, scouts, news, SEO, doctor, brain) — and `aistudio-bridge` /
  `aistudio-intake`, which must run where the push happened.
- **Honest cost:** Northflank's *Sandbox* needs a payment method even though it is free ("a valid payment method is
  required… regardless of plan selection"). No card means another host (Hugging Face, or any machine) — the image
  is portable.
- **The measurement** (`src/utils/robotBudget.ts`, pinned by `tests/lightRobots.test.ts`): three days of `gh run list`
  show one push to `main` costs three runs (the build, then the keys check and the product-pages check that follow
  it). The busiest day seen was 66 runs / ~322 minutes; the seven light robots need ~14 runs a day and under a
  minute of the box's time in a full round.
- **Wiring:** the admin's live map reads the light box's `/status` too, when `VITE_LIGHT_ROBOTS_URL` is set at build
  time — same shape, one poll, no key at either end.
- **Turning GitHub off for them is a separate, later step:** the workflows keep their manual button until the new box
  is seen answering. Lowering coverage before a replacement is live is how a watchdog becomes decoration.



**Essential work that runs now, within the commitments:**

- **Exchange rates.** The site's own server asks the public rates service at most every 6 hours per instance
  (`server/core/liveFx.ts`). The checkout and «بنك شام» use these rates, and the storefront gets them from
  `GET /api/fx` and keeps them for the next visit (`src/utils/fxBoot.ts`). Nothing is committed and nothing runs on
  GitHub.
- **Daily live-site check** (`live-smoke.yml`) and the **product pages check after each deploy**.
- **Platform State** still answers the owner's orders at once: an issue from his account starts it. Only its
  hourly timetable stopped.

**GitLab copy:** the `mirror` job in `pages.yml` pushes every update of `main` to
`gitlab.com/spculculat-oss/Sham-Perfume`. It runs on pushes only, with no timetable. It needs the secret
`GITLAB_MIRROR_TOKEN` (a GitLab token with `write_repository` only) and never force-pushes.

The timetables are kept in `SCHEDULES` (`src/utils/opsLive.ts`) for the robots' server. `GITHUB_SCHEDULES` lists
what still runs on GitHub. When the robots' server does not answer (asleep or not set up yet), the ops map says so
instead of showing a next turn.
The full plan, in Arabic, is in the owner's Google Drive («خطة التوزيع الذكية»).
