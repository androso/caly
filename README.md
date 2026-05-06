# Caly

Caly is a PostgreSQL-backed calendar prototype for generating event links and collecting availability across timezones.

## Scripts

- `npm run dev` starts the local Vite server.
- `npm run dev:api` starts the local API server on port 5174.
- `npm run dev:vite` starts only the Vite server.
- `npm run build` type-checks and builds the app.
- `npm run test` runs the unit and component tests.

## Local Postgres

Shared event links use PostgreSQL. Start the database before creating shared
events:

```sh
docker compose up -d
npm run dev
```

The API reads `DATABASE_URL` when set, otherwise it uses
`postgres://caly:caly@localhost:5432/caly`.

## Prototype Scope

- Shared event links with local PostgreSQL persistence.
- Invitee availability entry with automatic timezone detection.
- Planner view with response list and best-time suggestion.
- No accounts, calendar integrations, voting, or final event confirmation.
