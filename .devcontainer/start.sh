#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Keep the API on the loopback interface. Vite proxies /api from the forwarded web port.
if [[ ! -f /tmp/interview-studio-django.pid ]] || ! kill -0 "$(cat /tmp/interview-studio-django.pid)" 2>/dev/null; then
  nohup .venv/bin/python backend/manage.py runserver 127.0.0.1:8000 --noreload > /tmp/interview-studio-django.log 2>&1 < /dev/null &
  echo $! > /tmp/interview-studio-django.pid
fi
if [[ ! -f /tmp/interview-studio-web.pid ]] || ! kill -0 "$(cat /tmp/interview-studio-web.pid)" 2>/dev/null; then
  nohup env VITE_API_URL=/api npm --prefix apps/web run dev -- --strictPort > /tmp/interview-studio-web.log 2>&1 < /dev/null &
  echo $! > /tmp/interview-studio-web.pid
fi
echo "Interview Studio is available on forwarded port 5173."
