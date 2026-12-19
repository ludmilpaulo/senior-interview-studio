# Senior Interview Studio

A full-stack interview practice workspace with a React and TypeScript web app, Tailwind CSS, a Django JSON API, and a React Native app built with Expo.

## Features

- Dashboard with recorded sessions, confidence, coding attempts, and technology readiness
- 36 guided questions across React, TypeScript, Django, React Native, Tailwind CSS, and PostgreSQL
- Filters for technology, difficulty, interview stage, and search
- Six timed coding challenges with line-by-line explanations and saved code and notes
- Mock session timers, answers, confidence ratings, and feedback
- Weak-area review and editable role plans with focus-based priority presets
- Local guest storage and optional Django accounts for cross-device records

## Repository layout

- `apps/web` — React, TypeScript, Vite, Tailwind CSS
- `apps/mobile` — Expo, React Native, TypeScript
- `backend` — Django API, SQLite by default, optional PostgreSQL
- `packages/shared` — shared catalog and TypeScript types
- `scripts` — catalog generation and static Pages build
- `index.html`, `assets` — generated web build for GitHub Pages

## Run the API

Use Python 3.12 or newer.

```sh
python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
python backend/manage.py migrate
python backend/manage.py runserver 0.0.0.0:8000
```

The API is at `http://localhost:8000/api`. Register from the web or mobile account screen. Guest records remain on the current device and are separate from account records.

## Run the web app

Use Node.js 22 or newer.

```sh
npm --prefix apps/web ci
cp apps/web/.env.example apps/web/.env
npm run web
```

Open http://localhost:5173. The app works as a local guest without the API. To connect a deployed API, set `VITE_API_URL` to its full `/api` URL before building.

## Run the mobile app

```sh
npm --prefix apps/mobile ci
cp apps/mobile/.env.example apps/mobile/.env
npm run mobile
```

Open the Expo project on a device or emulator. Set `EXPO_PUBLIC_API_URL` to the API address reachable from that device. Android emulators can use `http://10.0.2.2:8000/api`. Physical devices need the computer's LAN address and an allowed Django host. Guest mode works without an API.

## Run both services in GitHub Codespaces

Open the repository on GitHub, select **Code → Codespaces → Create codespace on main**. The development container installs dependencies, migrates the database, and starts Django and the web app. Open the forwarded **Interview Studio** port 5173. The web server proxies `/api` to Django on the private loopback interface, so account features work through the same forwarded URL.

Codespaces runs while the environment is active and may use your GitHub allowance or incur charges. Keep the forwarded port private for personal practice. This development setup is intended for private use. The public GitHub Pages site below remains available independently and uses guest storage.

If a service fails to start, inspect `/tmp/interview-studio-django.log` and `/tmp/interview-studio-web.log` in the Codespaces terminal. The mobile app source is also available in Codespaces and can be started with `npm run mobile`.

## GitHub Pages

The checked-in root `index.html` and `assets` contain a static guest-capable build. To refresh them after web changes:

```sh
npm run build:pages
```

Commit the generated files with the source. GitHub Pages can publish the `main` branch root. Account features require a separately hosted Django API and a rebuild with `VITE_API_URL` set. GitHub Pages cannot run Django.

## Deployment and security

For production, set `DJANGO_DEBUG=false`, a strong `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, and `CORS_ALLOWED_ORIGINS` to the exact web origin. Serve the API over HTTPS using a production WSGI server such as Gunicorn. Configure trusted proxy HTTPS handling at your hosting provider. Run migrations before starting the service.

Set `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, and `POSTGRES_PORT` to use PostgreSQL. Without `POSTGRES_DB`, Django uses SQLite. Keep secrets in deployment environment variables. The example environment files are templates and are not automatically loaded by Django.

API tokens expire after seven days and are invalidated when the account password changes. The web stores tokens in session storage and mobile uses Expo SecureStore. Use shared rate limiting and monitoring in production. The included authentication limiter is per-process.

## Verification

```sh
python backend/manage.py test practice
npm --prefix apps/web run build
npm --prefix apps/mobile run check
```

The API tests cover authentication, user isolation, plan updates, attempts, validation, and token invalidation. Coding practice records code and explanations without executing submitted code.
