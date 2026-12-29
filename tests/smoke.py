"""Smoke test the static gallery and standalone effects in Chromium."""
import argparse
import json
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def local_site():
    handler = partial(Handler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


def viewport_ok(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url


def check_effects(browser, base, errors):
    page = browser.new_page(viewport={"width": 390, "height": 844},
                            has_touch=True, reduced_motion="reduce")
    page.on("pageerror", lambda e: errors.append(str(e)))
    for meta_file in sorted(ROOT.glob("effects/*/meta.json")):
        entry = json.loads(meta_file.read_text(encoding="utf-8"))
        page.goto(base + "effects/" + entry["id"] + "/index.html")
        page.wait_for_function("window.eclipse || window.effect")
        viewport_ok(page)
        for bound in ("min", "max", "value"):
            values = {c["key"]: c[bound] for c in entry["controls"]}
            page.evaluate("v => (window.eclipse || window.effect).setOptions(v)", values)
        if entry["id"] == "eclipse":
            assert page.evaluate("window.eclipse.dark")
            page.touchscreen.tap(195, 422)
            page.wait_for_function("!window.eclipse.dark")
            page.keyboard.press("ArrowRight")
            page.wait_for_function("window.eclipse.dark")
        elif entry["id"] in {"lotus", "sunflower"}:
            switch = page.get_by_role("switch")
            assert page.evaluate("window.effect.dark")
            assert switch.get_attribute("aria-checked") == "true"
            switch.tap()
            page.wait_for_function("!window.effect.dark")
            assert switch.get_attribute("aria-checked") == "false"
            assert page.locator("html").get_attribute("data-theme") == "light"
            switch.press("ArrowLeft")
            page.wait_for_function("window.effect.dark")
            assert switch.get_attribute("aria-checked") == "true"
            assert page.locator("html").get_attribute("data-theme") == "dark"
            switch.press("ArrowRight")
            page.wait_for_function("!window.effect.dark")
            page.evaluate("window.effect.play()")
            page.wait_for_function("window.effect.dark")
            if entry["id"] == "sunflower":
                page.goto(base + "effects/sunflower/#day")
                page.wait_for_function("window.effect && !window.effect.dark")
                assert page.get_by_role("switch").get_attribute("aria-checked") == "false"
                assert page.locator("html").get_attribute("data-theme") == "light"
        else:
            page.evaluate("window.effect.play()")
            page.touchscreen.tap(195, 422)
        page.wait_for_timeout(100)
        assert not errors, errors
        print("entry OK", entry["id"])
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", help="Test a deployed site instead of starting a local server")
    opts = parser.parse_args()
    with local_site() as local, sync_playwright() as pw:
        base = opts.base.rstrip("/") + "/" if opts.base else local
        assert urlsplit(base).scheme in {"http", "https"}
        errors = []
        browser = pw.chromium.launch()
        check_effects(browser, base, errors)
        check_gallery(browser, base, errors)
        browser.close()
        assert not errors, errors
    print("Motionary smoke checks passed")



def check_gallery(browser, base, errors):
    page = browser.new_page(viewport={"width": 1440, "height": 960})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.goto(base)
    page.wait_for_selector(".card")
    ids = page.evaluate("window.MOTIONARY.map(e => e.id)")
    assert sorted(ids) == sorted(p.parent.name for p in ROOT.glob("effects/*/meta.json"))
    total = len(ids)
    assert page.locator(".card").count() == total
    viewport_ok(page)
    search = page.locator(".search input")
    search.fill("no-match-12345")
    page.wait_for_selector(".empty")
    assert not page.locator(".card").count()
    search.fill("Eclipse Toggle")
    page.wait_for_function("document.querySelectorAll('.card').length === 1")
    assert page.locator(".card").get_attribute("data-id") == "eclipse"
    page.locator(".search input").fill("")
    page.locator(".card[data-id=eclipse] .save").click()
    page.locator("[data-nav=favorites]").click()
    page.wait_for_url("**/#favorites")
    page.reload()
    page.wait_for_selector(".card[data-id=eclipse]")
    assert page.locator(".card").count() == 1
    page.locator("[data-nav=library]").click()
    page.locator(".card[data-id=eclipse] .cover").click()
    page.wait_for_selector("#live-frame")
    page.wait_for_function("document.querySelector('#live-frame').contentWindow.eclipse?.dark")
    speed = page.locator("#control-speed")
    assert float(speed.input_value()) == 0.6
    assert page.evaluate("document.querySelector('#live-frame').contentWindow.eclipse.options.speed") == 0.6
    speed.press("End")
    assert float(speed.input_value()) == 2
    assert page.evaluate("document.querySelector('#live-frame').contentWindow.eclipse.options.speed") == 2
    page.locator("#play").click()
    page.wait_for_function("!document.querySelector('#live-frame').contentWindow.eclipse.dark")
    slider = page.locator("input[type=range]").first
    before = slider.input_value()
    slider.press("End")
    assert before != slider.input_value()
    assert page.evaluate("document.querySelector('#live-frame').contentWindow.eclipse.options.particles") == 3000
    page.locator("#reset").click()
    assert before == slider.input_value()
    assert float(speed.input_value()) == 0.6
    assert page.evaluate("document.querySelector('#live-frame').contentWindow.eclipse.options.speed") == 0.6
    for tab in page.get_by_role("tab").all():
        path = ROOT / "effects" / "eclipse" / tab.get_attribute("data-file")
        tab.click()
        page.wait_for_function(
            r"""expected => document.querySelector('#source-code')?.textContent
                .replace(/\r/g, '').trim() === expected""",
            arg=path.read_text(encoding="utf-8-sig").strip(),
        )
    assert page.get_by_role("tab").count() == 3
    for entry_id in ("lotus", "sunflower"):
        check_configurable_entry(page, base, entry_id)
    viewport_ok(page)
    page.emulate_media(reduced_motion="reduce")
    for width in (320, 390, 768):
        page.set_viewport_size({"width": width, "height": 844})
        for route in ("", *(f"#effect/{entry_id}" for entry_id in ids), "#about"):
            page.goto(base + route)
            page.wait_for_selector("#live-frame" if "effect/" in route else "h1")
            page.wait_for_timeout(150)
            viewport_ok(page)
    page.close()
    print("gallery OK", total, "entries")


def check_configurable_entry(page, base, entry_id):
    page.goto(base + "#effect/" + entry_id)
    page.wait_for_function("document.querySelector('#live-frame')?.contentWindow.effect?.dark")
    page.locator("#play").click()
    page.wait_for_function("!document.querySelector('#live-frame').contentWindow.effect.dark")
    entry = json.loads((ROOT / "effects" / entry_id / "meta.json").read_text(encoding="utf-8"))
    assert page.locator("input[type=range]").count() == 4
    page.evaluate("""() => {
        const frame = document.querySelector('#live-frame').contentWindow;
        const setOptions = frame.effect.setOptions.bind(frame.effect);
        frame.lastOptions = null;
        frame.effect.setOptions = patch => { frame.lastOptions = {...patch}; setOptions(patch); };
    }""")
    for slider, control in zip(page.locator("input[type=range]").all(), entry["controls"]):
        slider.press("End")
        assert float(slider.input_value()) == control["max"]
        assert page.evaluate(
            "key => document.querySelector('#live-frame').contentWindow.lastOptions[key]",
            control["key"],
        ) == control["max"]
    page.locator("#reset").click()
    assert page.evaluate("document.querySelector('#live-frame').contentWindow.lastOptions") == {
        c["key"]: c["value"] for c in entry["controls"]
    }
    for tab in page.get_by_role("tab").all():
        path = ROOT / "effects" / entry_id / tab.get_attribute("data-file")
        tab.click()
        page.wait_for_function(
            r"""expected => document.querySelector('#source-code')?.textContent
                .replace(/\r/g, '').trim() === expected""",
            arg=path.read_text(encoding="utf-8-sig").strip(),
        )
    assert page.get_by_role("tab").count() == 3
    viewport_ok(page)


if __name__ == "__main__":
    main()
