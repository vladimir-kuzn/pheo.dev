#!/usr/bin/env bash
set -euo pipefail

test "$(id -u)" -ne 0
test "$(node --version)" = "v$(cat .nvmrc)"
test "$(npm --version)" = "12.2.3"
test "$(python --version)" = "Python 3.12.16"
test "$(python -c 'import sys; print(sys.prefix)')" = "$VIRTUAL_ENV"

python - <<'PY'
from playwright.sync_api import sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page()
    page.set_content("<title>Dev Container</title>")
    assert page.title() == "Dev Container"
    browser.close()
PY

npm run verify:static
npm run test:e2e
git diff --exit-code
