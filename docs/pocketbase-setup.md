# PocketBase development setup

TrackReview uses PocketBase as a separate persistent service. Vercel hosts only the Vite frontend; it must not be configured as the PocketBase runtime.

## Local setup

1. Download the official PocketBase executable for your operating system from [PocketBase downloads](https://pocketbase.io/docs/).
2. Extract the executable into the repository root (it is intentionally not committed).
3. Copy `.env.example` to `.env.local`. Keep `VITE_POCKETBASE_URL=http://127.0.0.1:8090` for the standard local setup.
4. Start PocketBase in a terminal with `./pocketbase serve` (Windows PowerShell: `./pocketbase.exe serve`). The first run opens the PocketBase superuser setup screen at `http://127.0.0.1:8090/_/`.
5. Start the frontend separately with `npm run dev`.

PocketBase applies the versioned schema in `pb_migrations/` when it starts. Its `pb_data/` directory contains the SQLite database and uploaded files; it is ignored by Git and must be backed up securely.

## Schema

The initial migration creates the `trackreview_users` auth collection (PocketBase reserves the bare collection name `users`) plus `artist_profiles`, `expert_profiles`, `projects`, `project_files`, `project_offers`, `messages`, `feedback`, `notifications`, `subscriptions`, `credit_transactions`, `reviews`, and `project_events`. API rules scope records to their owner or project participants. Sensitive project audio is configured as a protected file. Project and financial records are not directly mutable by ordinary clients; workflow operations must go through validated backend operations.

The migration is the source of truth; do not manually recreate collections in the Dashboard. After changing schema in a local Dashboard, review and commit the generated migration rather than relying on that local database state.

## Demo accounts

Demo users must be created by the development-only backend seed command after the first superuser has been configured. Do not put the PocketBase superuser password or token in frontend code, `.env.example`, or Git. The frontend must never initialize demo accounts on page load.

## Deployment

Deploy PocketBase to a separate persistent host that supports a long-running process and persistent disk. Point `VITE_POCKETBASE_URL` in the Vercel project settings at its public HTTPS URL, then redeploy the frontend. Configure HTTPS, CORS, backups, file storage, and PocketBase API rules before sharing data publicly. A PocketBase binary, persistent backend host, domain, and production environment variable have not been provisioned by this repository change, so this document does not claim that the live site has a connected backend.
