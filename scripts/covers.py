"""Render entry covers directly from the local effects in Chromium."""
import argparse
import base64
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ENTRIES = ROOT / "effects"


def capture(browser, directory, delay):
    page = browser.new_page(viewport={"width": 960, "height": 720},
                            device_scale_factor=1, reduced_motion="no-preference")
    try:
        page.clock.install()
        url = (directory / "index.html").resolve().as_uri()
        page.goto(url + ("#day" if directory.name == "sunflower" else ""))
        page.wait_for_function("Boolean(window.effect || window.eclipse)")
        page.evaluate("document.fonts.ready")
        page.clock.pause_at(page.evaluate("Date.now() + 150"))
        if directory.name == "eclipse":
            # Capture the outward particle burst on the second interaction.
            page.evaluate("window.eclipse.toggle()")
            page.clock.run_for(3800)
            page.evaluate("window.eclipse.toggle()")
        page.clock.run_for(delay)
        session = page.context.new_cdp_session(page)
        encoded = session.send("Page.captureScreenshot", {"format": "webp", "quality": 93})["data"]
        data = base64.b64decode(encoded)
        assert data[8:12] == b"WEBP"
        (directory / "cover.webp").write_bytes(data)
        print(directory.name, len(data), "bytes")
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("id", nargs="?", help="Render only the specified entry")
    parser.add_argument("--ms", type=int, help="Override the animation time in milliseconds")
    args = parser.parse_args()
    directories = [d.parent for d in sorted(ENTRIES.glob("*/meta.json"))
                   if args.id is None or d.parent.name == args.id]
    if not directories:
        parser.error("Unknown entry")
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for directory in directories:
            meta = json.loads((directory / "meta.json").read_text(encoding="utf-8"))
            delay = args.ms if args.ms is not None else meta.get("coverMs", 400)
            capture(browser, directory, delay)
        browser.close()


if __name__ == "__main__":
    main()
