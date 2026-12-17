# Deployment, backup and recovery

## Environments

| Environment | Database | Host |
|-------------|----------|------|
| Local/dev | PGlite (`./data/pglite`) | `npm run dev` |
| Self-hosted testing | Postgres 16 (Docker Compose) | Docker / VPS |
| Production | Managed Postgres | Azure |

## Required environment variables

- `DATABASE_URL`
- `BETTER_AUTH_SECRET` (≥32 characters; also encrypts stored team links, so changing it means links can no longer be displayed, though they keep working)
- `BETTER_AUTH_URL` (canonical public URL; also used in invitation and team links)
- Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

## Self-hosted Docker

1. Copy `.env.example` → `.env` and set secrets
2. `docker compose up --build -d`
3. Migrate: `DATABASE_URL=postgresql://wadl:wadl@localhost:5432/wadl_tab npm run db:migrate`
4. Create the admin account: `npm run db:seed` (same `DATABASE_URL`). Never run `db:setup` or `db:wipe` on a live database — both erase every row
5. Back up the `postgres_data` volume regularly (`pg_dump`)

### Backup (Postgres)

```bash
docker compose exec postgres pg_dump -U wadl wadl_tab > backup-$(date +%F).sql
```

### Restore

```bash
cat backup.sql | docker compose exec -T postgres psql -U wadl wadl_tab
```

## Azure

Production is deployed from source, not Docker. npm is the only package manager (`package-lock.json`).
Build with `npm run build` and start with `npm start`, which listens on the `PORT` Azure provides.

1. Set the environment variables above in the app's settings. Don't set `NODE_ENV=production` there if Azure runs the build: npm would skip the dev dependencies the build needs
2. Run `npm run db:migrate` with the production `DATABASE_URL` before releasing code that adds a migration
3. Deploy, then check `/login`, `/`, and that an admin change writes an audit row

## Recovery notes

- Prefer archival (`status=archived|disabled`) over hard deletes for institutions, teams and accounts referenced by history
- Draw versions remain in `draw_versions` when superseded
- Audit events in `audit_events` are append-only
- Team access tokens are hashed; regenerating a link revokes prior hashes
