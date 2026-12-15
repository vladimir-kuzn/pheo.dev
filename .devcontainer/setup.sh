#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

npm ci
python3 -m venv "$VIRTUAL_ENV"
"$VIRTUAL_ENV/bin/python" -m pip install --only-binary=:all: -r tests/requirements.txt

# The lockfile and requirements file select their respective browser revisions.
node node_modules/@playwright/test/cli.js install --with-deps chromium firefox webkit
"$VIRTUAL_ENV/bin/python" -m playwright install chromium
