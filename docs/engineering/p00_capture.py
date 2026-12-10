"""Capture the unchanged P00 artifact, not a new product build."""
import importlib.metadata
import json
import platform
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright, expect


def main():
    dist, output = map(Path, sys.argv[1:])
    output.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(dist))
    ) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base = f"http://127.0.0.1:{server.server_port}/"
        results = []
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                profile = {
                    "browser": browser.version,
                    "os": platform.platform(),
                    "playwright": importlib.metadata.version("playwright"),
                    "dpr": 1,
                    "storage": "fresh context for each page and state",
                }
                (output / "profile.json").write_text(json.dumps(profile, indent=2))
                for device, viewport in [
                    ("desktop", {"width": 1440, "height": 900}),
                    ("mobile", {"width": 390, "height": 844}),
                ]:
                    for lang in ("en", "ru"):
                        for theme in ("light", "dark"):
                            for name, route in [
                                ("home", ""),
                                ("archive", "notes/"),
                                ("article", "notes/laravel-queues/"),
                            ]:
                                context = browser.new_context(
                                    viewport=viewport,
                                    locale="ru-RU" if lang == "ru" else "en-US",
                                    color_scheme=theme,
                                    is_mobile=device == "mobile",
                                    has_touch=device == "mobile",
                                    device_scale_factor=1,
                                )
                                try:
                                    page = context.new_page()
                                    errors, requests = [], []
                                    page.on("pageerror", lambda e: errors.append(str(e)))
                                    page.on("requestfailed", lambda r: errors.append(r.url))
                                    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
                                    page.on("request", lambda r: requests.append(r.url))
                                    response = page.goto(base + route)
                                    assert response is not None and response.ok
                                    expect(page.locator("html")).to_have_attribute("lang", lang)
                                    expect(page.locator("body")).to_have_css(
                                        "background-color",
                                        "rgb(250, 250, 250)" if theme == "light" else "rgb(20, 20, 20)",
                                    )
                                    page.evaluate("document.fonts.ready")
                                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                                    page.screenshot(
                                        path=output / f"{name}-{device}-{lang}-{theme}.png",
                                        full_page=True,
                                        animations="disabled",
                                    )
                                    assert not errors, errors
                                    assert all(url.startswith(base) for url in requests), requests
                                    results.append({
                                        "page": name, "device": device, "lang": lang, "theme": theme,
                                        "status": response.status,
                                        "storage": page.evaluate("({theme:localStorage.getItem('pheo.theme'),language:localStorage.getItem('pheo.language')})"),
                                        "font": page.locator("body").evaluate("(el) => getComputedStyle(el).fontFamily"),
                                        "requests": sorted({url.removeprefix(base) for url in requests}),
                                    })
                                    (output / "matrix.json").write_text(json.dumps(results, ensure_ascii=False, indent=2))
                                finally:
                                    context.close()
                browser.close()
        finally:
            server.shutdown()
            thread.join()
    assert len(results) == 24
    print("PASS: 24 baseline states; screenshots and request inventory captured.")


if __name__ == "__main__":
    main()
