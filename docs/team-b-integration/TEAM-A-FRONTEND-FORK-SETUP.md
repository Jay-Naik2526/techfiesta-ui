# Team A frontend fork: setup (Team B)

**Status: 10 December 2026, verified on this machine.** This is preparation and demo-readiness work. It is **not** the formal Phase 5 integration.

## 1. Repositories

| Role | Repository | Who changes it |
|---|---|---|
| Team B's fork (this copy) | `https://github.com/leo-leo-691/techfiesta-ui` | Team B, with owner authorisation |
| Team A's original | `https://github.com/Jay-Naik2526/techfiesta-ui` | Team A only. **Never pushed to by Team B** |
| Team A's deployment | `https://techfiesta-ui.vercel.app/` | Team A only. **Untouched** |
| Team B backend | `https://github.com/leo-leo-691/techfiesta-backend` | Team B |

**When the fork was cloned** (`gh api .../compare`), it was identical to Team A's `main`, 0 commits ahead and 0 behind, at `a839085` ("Register: match site colours").

## 2. Local clone and remotes

The local clone is at `E:\Hackathon 2026\TechFest\techfiesta-ui`, next to `techfiesta-backend`.

```text
origin    https://github.com/leo-leo-691/techfiesta-ui.git (fetch)
origin    https://github.com/leo-leo-691/techfiesta-ui.git (push)
upstream  https://github.com/Jay-Naik2526/techfiesta-ui.git (fetch)
upstream  DISABLED-no-push-to-team-a (push)
```

The `upstream` push URL is deliberately invalid, so a mistaken `git push upstream` fails instead of reaching Team A's repository. Only fetching from Team A is possible.

**How this was set up:**

```bash
git clone https://github.com/leo-leo-691/techfiesta-ui.git techfiesta-ui
cd techfiesta-ui
git remote add upstream https://github.com/Jay-Naik2526/techfiesta-ui.git
git remote set-url --push upstream DISABLED-no-push-to-team-a
git fetch upstream
```

No global Git configuration was changed.

## 3. Branches

| Branch | Purpose |
|---|---|
| `main` | Mirrors Team A's `main`. Not used for Team B work, so upstream syncs stay clean |
| `team-b-integration` | Team B's work: the TechFiesta'27 catalogue, backend connection and these reports. **Local commits only**, authorised by the owner on 10 December 2026 (SD-118). Not pushed |

Pushing `team-b-integration` to `origin`, or opening a pull request, needs separate owner authorisation.

## 4. Run it locally against the Team B backend

**Prerequisites:**
- Node 20 or later. Use `npm ci`; it installs from `package-lock.json` and adds no new dependency.
- The Team B demo stack is running (`bash scripts/test-isolated.sh serve` in `techfiesta-backend`; see its `docs/demo/DEAN-DEMO-2026-12-11.md`).

```bash
cd techfiesta-ui
npm ci
npx vite --host localhost --port 5174 --strictPort
```

Open **http://localhost:5174**.

The Vite dev server proxies `/api` to `http://127.0.0.1:8000`. To use another backend, set `TF_BACKEND_URL`. This variable is read by Vite only, never shipped to the browser.

**Why `localhost:5174`:**
- The Admin Portal runs on `127.0.0.1:5173`.
- Browsers keep cookies per host name, not per port. Using `localhost` for the public site and `127.0.0.1` for the portal keeps a participant session and an Admin session apart in the same browser.

## 5. What not to do

- Do not push to `upstream`, open pull requests against Team A, or change Team A's Vercel project.
- Do not merge `upstream/main` into `team-b-integration` without review (see `TEAM-A-UPSTREAM-SYNCHRONIZATION-GUIDE.md`).
- Do not put secrets, database credentials or private backend keys in any `VITE_*` variable. Everything with that prefix is public in the browser bundle.
