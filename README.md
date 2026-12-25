# WADL Tab — Competition Management and Tabulation

Web App for WADL competition season.

## Quick start

Requires Node.js 20+.

```bash
cp .env.example .env
npm install
npm run db:setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Seed account

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@wadl.local | Admin123! |

Only the admin is seeded; create other roles from **Accounts** in the admin area.

Local default database is **PGlite** (`DATABASE_URL=pglite`), persisted under `./data/pglite`.

## Docker (self-hosted / testing with Postgres)

```bash
# Set BETTER_AUTH_SECRET in .env
docker compose up --build
```

Then migrate and seed a **fresh** Postgres (`db:setup` erases all existing data — use `db:migrate` on a live database):

```bash
DATABASE_URL=postgresql://wadl:wadl@localhost:5432/wadl_tab npm run db:setup
```

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Next.js development server |
| `npm run build` / `start` | Production build |
| `npm run db:migrate` | Apply Drizzle migrations |
| `npm run db:seed` | Create/reset the admin account and site competition |
| `npm run db:wipe` | **Erase every row** |
| `npm run db:setup` | Migrate, **erase every row**, then seed |
| `npm test` | Vitest unit tests |

## Docs

- [Architecture](docs/architecture.md)
- [Design system](docs/design-system.md)
- [Competition policies](docs/competition-policies.md)
- [Deployment](docs/deployment.md)

## Public surfaces

- `/` — published draw (no auth)
- `/team/[token]` — private student team portal
- `/login` — Better Auth email/password
