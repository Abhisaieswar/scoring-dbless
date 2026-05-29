# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — Vite dev server on port 5173 (host exposed; `abhi-cric.ngrok.app` whitelisted in [vite.config.js](vite.config.js)).
- `npm run build` — production build to `dist/`.
- `npm run preview` — serve the built bundle.

No test runner, linter, or formatter is configured. Node >= 18 required.

### Environment

Supabase credentials live in `.env.local` (copy `.env.example`). Vars must be `VITE_`-prefixed to be exposed to the client. Without them the app still runs — only the roster's cloud-sync path in [src/screens/RosterScreen.jsx](src/screens/RosterScreen.jsx) breaks.

## Architecture

Single-page React 18 app (Vite). All match data is local-first; Supabase is only used for syncing the standalone player roster.

### State model — pure actions over an immutable match tree

The whole app is built around one rule: **match state changes only through pure functions in [src/store/matchActions.js](src/store/matchActions.js)**. Each action takes a match, returns `{ match, error? }` with a fresh `structuredClone`'d object. No mutation, no side effects, no React.

[src/store/MatchStore.jsx](src/store/MatchStore.jsx) is the React shell around those actions:

- `applyAction(matchId, fn)` — snapshot current match → run pure action → on success push snapshot onto undo stack and replace match; on error toast and discard. This is how every scoring event flows.
- `applyPassive(matchId, fn)` — same, **without** pushing undo. Used for setup-only actions (`setStriker`, `setNonStriker`, `setBowler`, `startInnings`) so picking the opening lineup isn't undoable noise.
- Undo stacks are per-match, capped at 30, mirrored to localStorage so refresh preserves history.

When adding a new scoring behavior, put the logic in `matchActions.js` as a pure function and expose it through the `actions` object in `MatchStore.jsx`. Don't reach into match state from components.

### Persistence

[src/store/storage.js](src/store/storage.js) is the localStorage adapter. Three keys: matches, undo stacks, roster. Provider effects in `MatchStore` auto-persist on every state change. There is no migration layer — keys are versioned with `_v1` suffixes; bump and migrate explicitly if the shape changes.

### Routing

Hash-based, hand-rolled in [src/App.jsx](src/App.jsx). Five views (`HOME`, `SETUP`, `SCORING`, `SUMMARY`, `ROSTER`) encoded as `#/`, `#/setup`, `#/match/<id>`, `#/match/<id>/summary`, `#/roster`. Refresh-safe. Use `onNavigate(VIEWS.X, matchId?)` — don't manipulate the hash directly.

### Domain helpers

[src/utils/cricket.js](src/utils/cricket.js) holds the read-only domain calculations (strike rate, economy, run rate, dismissal formatting, `currentInnings(match)`, `teamPlayers(match, name)`). Components and actions both depend on these — keep them pure.

### Cricket-specific invariants to preserve

A few rules are easy to break when editing `matchActions.js`:

- **Strike rotation** happens after a ball is scored when odd runs are taken, and again at end-of-over via `endOver`. Both paths must run in that order.
- **Ball-faced credit** belongs to whoever was on strike when the delivery was bowled, even if a run-out ends with the non-striker dismissed. Capture `strikerAtBall` before any strike swap (`recordWicket` shows the pattern).
- **Same bowler can't bowl consecutive overs** — `inn.previousBowlerName` is set in `endOver` and checked in `setBowler`/`startInnings`.
- **Wides/no-balls** don't count as legal balls; **byes/leg-byes** do. Only legal balls advance `inn.balls` and end the over at 6.
- **`checkInningsEnd`** must be called at the end of every scoring action — it's what transitions to innings 2 and sets the target/status.
- **Retired batsmen** are marked `out: true` + `retired: true` but do **not** increment `inn.wickets`. `unretireIfNeeded` clears the flags when they re-enter.

### Roster vs. match players

Two separate concepts: `roster` is the standalone player list (synced to Supabase `users` table); `match.playersA` / `match.playersB` are arrays of names snapshotted into the match at setup time. The roster is a convenience for picking names — it is not the source of truth for who's in a match.
