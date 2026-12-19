# Senior Interview Studio

A senior interview practice workspace with a React and TypeScript web app, Tailwind CSS, a React Native Expo app, and a Django JSON API.

## Data and authentication

Both clients require a Django account. Django serves the question bank, coding challenges, explanations, filter options and role presets through the authenticated `GET /api/catalog/` endpoint. It stores plans, answers, feedback, confidence ratings and coding attempts per user in its database. The clients calculate dashboard summaries from the records returned by Django.

The web app keeps its signed authentication token in session storage. Mobile keeps its token in Expo SecureStore. The web app may save the API URL in local storage. Practice records are never saved locally by these clients. Previous guest records, if any, remain on the device and are not automatically imported.

## Repository layout

- `apps/web` — React, TypeScript, Vite and Tailwind CSS
- `apps/mobile` — Expo, React Native and TypeScript
- `backend` — Django API, SQLite by default, optional PostgreSQL
- `backend/practice/catalog.json` — server-owned interview content
- `packages/shared` — client types and display calculations
- `scripts` — catalog generation and static Pages build
- `index.html`, `assets` — static web build for GitHub Pages

## Run both services in GitHub Codespaces

Select **Code → Codespaces → Create codespace on main**. The development container installs dependencies, migrates the database and starts Django and the web app. Open the forwarded **Interview Studio** port 5173. Vite proxies `/api` to Django on the private loopback interface.

Codespaces runs while active and may use your GitHub allowance or incur charges. Keep the forwarded port private for personal practice. This setup is intended for development. Logs are in `/tmp/interview-studio-django.log` and `/tmp/interview-studio-web.log`.

## Run locally

Use Python 3.12+ and Node.js 22+.

```sh
python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
python backend/manage.py migrate
python backend/manage.py runserver 127.0.0.1:8000
```

In another terminal run the web app.

```sh
npm --prefix apps/web ci
npm run web
```

Open http://localhost:5173 and create an account. The Vite development server proxies API requests to Django. An optional `VITE_API_URL` overrides the proxy.

## Mobile

```sh
npm --prefix apps/mobile ci
cp apps/mobile/.env.example apps/mobile/.env
npm run mobile
```

Mobile defaults to https://kudya.pythonanywhere.com/api. Set `EXPO_PUBLIC_API_URL` to override it with a reachable Django API URL. Android emulators can use `http://10.0.2.2:8000/api`. Physical devices need a reachable host and an allowed Django host. Use HTTPS for deployed services.

## GitHub Pages

GitHub Pages serves the static web client at https://ludmilpaulo.github.io/senior-interview-studio/. The published client defaults to the Django API at https://kudya.pythonanywhere.com/api. Use Change API URL on the sign-in screen to select another deployment, or set `VITE_API_URL` before building. Django must allow the Pages origin in CORS.

Django is hosted separately on PythonAnywhere. The free PythonAnywhere web app requires monthly renewal and currently uses SQLite for persistence. For a development-only full-stack session, use Codespaces.

To refresh the checked-in static build run `npm run build:pages` and commit the generated files.

## Deployment and security

For production, set `DJANGO_DEBUG=false`, a strong `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS` to the exact web origin. Serve the API over HTTPS using a production WSGI server such as Gunicorn. Configure trusted proxy HTTPS handling at your hosting provider and run migrations before starting the service.

Set `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST` and `POSTGRES_PORT` to use PostgreSQL. Without `POSTGRES_DB`, Django uses SQLite. Keep secrets in deployment environment variables. Example environment files are templates and Django does not load them automatically.

Tokens expire after seven days and are invalidated when the account password changes. Use shared rate limiting and monitoring in production. The included authentication limiter is per-process.

## Verification

```sh
python backend/manage.py test practice
npm --prefix apps/web run build
npm --prefix apps/mobile run check
```

The API tests cover authentication, catalog access, user isolation, plan updates, attempts, validation and token invalidation. Coding practice records code and explanations without executing submitted code.
