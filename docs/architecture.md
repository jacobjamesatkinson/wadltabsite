# WADL Tab — Architecture

## Stack

| Layer | Choice |
|-------|--------|
| App | Next.js 15 App Router, TypeScript, React Server Components |
| UI | Ant Design 6 (theme in `src/lib/theme.ts`); Tailwind CSS v4 for layout utilities only |
| Auth | Better Auth (email/password + optional Google OAuth) |
| ORM | Drizzle ORM |
| Database | PostgreSQL in Docker/production; embedded **PGlite** for local/dev without Docker (`DATABASE_URL=pglite`) |
| Validation | Zod on server actions |

## Runtime modes

1. **Local / testing (default):** `DATABASE_URL=pglite` stores data under `./data/pglite`.
2. **Self-hosted:** `docker compose up` runs Postgres + app. Set `DATABASE_URL=postgresql://wadl:wadl@postgres:5432/wadl_tab`.
3. **Azure:** same codebase; set `DATABASE_URL` to the managed Postgres connection string and deploy.

## Project layout

```
src/
  app/                  # Route groups: (admin), (coordinator), (adjudicator), (ha), public, team/[token]
  app/actions/          # Server Actions with permission checks
  components/           # Shell, tables, shared Ant Design pieces
  db/                   # Schema, migrations, seed, migrate
  lib/auth/             # Better Auth server + client + session helpers
  lib/permissions/      # Role/scope enforcement
  lib/draw/             # Power-pairing draw engine
  lib/adjudicators/     # Allocation algorithm
  lib/results/          # Team stats recompute
  lib/audit/            # Audit event writer
```

## Auth vs authorisation

Authentication (Better Auth session) proves identity. Authorisation is separate:

- Roles: `admin`, `coordinator`, `adjudicator`, `head_adjudicator`
- Scopes: institution (coordinator), competition/venue/division (head adjudicator)
- Student access uses hashed, revocable tokens — not login roles
- Every protected Server Action calls `requirePermission` / scope helpers
- Navigation is filtered from the same permission map (UI-only filtering is not security)

## Server Action errors

Next.js masks thrown messages in production, so actions return failures as `{ error }` (`src/lib/action.ts`):

- Export actions as `action(atomic(async …))`; `action` stays outside so the throw still rolls back
- Throw `UserError` for anything the user should read; other errors are logged and shown as a generic message
- Client code calls `unwrap(await someAction(…))`, which throws the message for its `catch`
- Inside another action, call the unwrapped function (e.g. `confirmBallotInner`)

## Draw pipeline

1. Rank teams by competition config (wins + tiebreakers)
2. Allocate bye if odd count (prefer lowest-ranked without prior bye)
3. Pair within win brackets; pull-up leftovers with warnings
4. Score soft preferences (rematch, same institution)
5. Allocate rooms × timeslots without double-booking
6. Persist as draft `DrawVersion`; publish only if `hardViolations` is empty

See [deployment](deployment.md) for hosting.
