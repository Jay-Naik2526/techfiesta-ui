# Keeping the fork in step with Team A (Team B)

**Rule:** Team A's changes are fetched and reviewed, never merged automatically. Team B's work lives on `team-b-integration`. `main` mirrors Team A.

## 1. See what Team A changed

```bash
cd techfiesta-ui
git fetch upstream
git log --oneline main..upstream/main          # Team A commits not yet in our main
git diff --stat main upstream/main             # files they touched
git diff main upstream/main -- src/data src/lib src/pages   # the areas Team B also changed
```

## 2. Bring `main` up to date (mirror only)

```bash
git switch main
git merge --ff-only upstream/main     # fast-forward only; it stops if main ever diverged
```

`main` carries no Team B commits, so this is always a fast-forward. If it refuses, stop and investigate. Never force it.

## 3. Review, then bring Team A's changes into the integration branch

```bash
git switch team-b-integration
git merge --no-ff main      # only after reviewing section 1's diff
```

**Where conflicts are likely.** Team B changed these files:

| Area | Files | How to resolve |
|---|---|---|
| Event data | `src/data/events.js`, `src/data/archive/ambiora-2026-events.js` | Keep Team B's confirmed catalogue. Team A's event text is **not** brought back. The backend is the source of truth for events |
| Festival data | `src/data/fest.js`, `src/data/faq.js` | Keep Team B's backend-first loading. Take Team A's wording only for static, non-event copy |
| Backend client | `src/lib/api.js`, `src/lib/publicApi.js`, `src/lib/catalogue.js`, `src/lib/auth.js`, `src/lib/mylist.js` | Keep Team B's |
| Pages | `Events`, `EventDetail`, `Schedule`, `Sponsors`, `Register`, `Home`, `Login`, `Signup`, `Profile`, `Contact` | Merge by hand. Keep Team B's data loading and Team A's layout and styling |
| Config | `vite.config.js` (the `/api` proxy), `index.html` (title) | Keep the proxy. Take Team A's other changes |
| Reports | `docs/team-b-integration/*` | Team B only |

After every merge, before any commit:
1. `npm ci && npm run build`.
2. Run the site against the Team B demo backend.
3. Check Events, an event page, Sign in and Profile.

## 4. Never

- `git push upstream`. It is disabled on purpose, see the setup guide.
- `git push --force` to `origin`.
- Rebasing `team-b-integration` onto `upstream/main` once it has been pushed anywhere.
- Taking Team A's event list back into `src/data/events.js` as this year's catalogue.

## 5. Later: the formal Phase 5 integration

Phase 5 is a separate, gated step with Team A. This fork is preparation and a demonstration copy. The integration reports in this folder are its input, not a substitute for it.
