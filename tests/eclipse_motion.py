"""Check the visible motion of the switch at a fixed clock rate in Chromium."""
import sys
from playwright.sync_api import sync_playwright

from smoke import local_site


# Observe the canvas output rather than exporting private animation state.
OBSERVE = """
const proto = CanvasRenderingContext2D.prototype;
const draw = proto.drawImage;
window.seen = {x: null, sparks: 0, frames: 0, drift: 0, trail: 0};
proto.drawImage = function (image, ...args) {
  if (this.canvas.isConnected && args.length === 4) {
    const [x, y, w, h] = args;
    if (w >= 200 && w <= 220 && h === w) {
      const center = new DOMPoint(x + w / 2, y + h / 2).matrixTransform(this.getTransform());
      seen.x = Math.round(center.x);
      seen.drift = Math.max(seen.drift, Math.abs(center.y - this.canvas.height / 2));
      seen.frames++;
    } else if (h < 20) {
      seen.sparks++;
      seen.trail = Math.max(seen.trail, w);
    } else if (w >= 800) {
      seen.sparks = seen.trail = 0;
    }
  }
  return draw.call(this, image, ...args);
};
"""


def check(page):
    def sample(ms):
        page.clock.run_for(ms)
        return page.evaluate("seen.x")

    def near(x, expected, tolerance=3):
        assert abs(x - expected) <= tolerance, (x, expected)

    def drag(start, end):
        page.mouse.move(start, 300)
        page.mouse.down()
        page.mouse.move(end, 386, steps=4)
        near(sample(32), end)

    assert page.evaluate("eclipse.options.speed") == 0.6, "Unexpected default speed"
    near(sample(32), 530)
    page.mouse.click(530, 300)
    slow_opening = [sample(500), sample(300), sample(200)]
    print("default 0.6x opening at 500/800/1000ms", slow_opening)
    assert slow_opening[0] > 400, "Default motion crossed the midpoint too early"
    assert slow_opening[1] < 400, "Default motion did not cross the midpoint"
    near(slow_opening[2], 270, tolerance=8)
    near(sample(3000), 270)
    page.keyboard.press("ArrowRight")
    near(sample(4000), 530)

    # Keep the original fixed 1x curve and interaction acceptance checks.
    page.evaluate("eclipse.setOptions({speed: 1})")
    near(sample(32), 530)
    page.mouse.click(530, 300)
    opening = [sample(160), sample(128), sample(240), sample(1904)]
    print("opening", opening)
    assert 492 < opening[0] < 515 and opening[1] - opening[0] > 10
    assert opening[2] < 360
    near(opening[3], 270)

    page.keyboard.press("ArrowRight")
    closing = [sample(160), sample(128), sample(240), sample(1904)]
    print("closing", closing)
    assert 285 < closing[0] < 309 and closing[0] - closing[1] > 10
    assert closing[2] > 490
    near(closing[3], 530)

    drag(530, 439)
    assert page.evaluate("seen.sparks > 0"), "No particle response while dragging"
    moving = page.evaluate("seen.trail")
    near(sample(560), 439)
    held = page.evaluate("seen.trail")
    assert moving > held + 3, (moving, held)
    page.evaluate("eclipse.setOptions({stretch: 0})")
    near(sample(48), 439)
    assert held > page.evaluate("seen.trail") + 2
    page.evaluate("eclipse.setOptions({stretch: 1})")
    page.mouse.up()
    assert 439 < sample(80) < 530
    near(sample(240), 530)
    assert page.evaluate("eclipse.dark")

    drag(530, 330)
    page.mouse.up()
    assert sample(32) <= 333, "Release restarted the whole animation"
    near(sample(2900), 270)
    assert not page.evaluate("eclipse.dark")
    drag(270, 490)
    assert page.evaluate("seen.sparks > 0")
    page.mouse.move(380, 145)
    near(sample(32), 380)
    page.mouse.up()
    near(sample(350), 270)
    assert not page.evaluate("eclipse.dark")
    sample(2400)
    frames = page.evaluate("seen.frames")
    sample(500)
    assert frames == page.evaluate("seen.frames"), "Idle redraw"
    drift = page.evaluate("seen.drift")
    assert drift < 0.01, drift
    print("drag, stretch, reverse, release and idle OK; vertical drift", drift)


if __name__ == "__main__":
    with local_site() as host, sync_playwright() as pw:
        url = sys.argv[1] if len(sys.argv) > 1 else host + "effects/eclipse/"
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 800, "height": 600}, reduced_motion="no-preference")
        page.add_init_script(OBSERVE)
        page.clock.install()
        page.goto(url)
        page.wait_for_function("window.eclipse && seen.x !== null")
        page.clock.pause_at(page.evaluate("Date.now() + 200"))
        check(page)
        browser.close()
