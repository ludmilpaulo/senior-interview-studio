#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix apps/web ci
npm --prefix apps/mobile ci
.venv/bin/python backend/manage.py migrate --noinput
