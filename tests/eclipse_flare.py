"""Exercise the visible diamond ring in the actual gallery, including a rapid reversal."""
import sys
from playwright.sync_api import sync_playwright

from smoke import local_site


# Count warm streaks in the annulus around the moon, not the sun inside it.
# A bright right limb and a dark disk distinguish a diamond ring from dawn.
SAMPLE = """
() => {
    const source = document.querySelector('canvas');
    const raster = document.createElement('canvas');
    raster.width = 320; raster.height = 240;
    const ctx = raster.getContext('2d');
    ctx.drawImage(source, 0, 0, 320, 240);
    const data = ctx.getImageData(0, 0, 320, 240).data;
    const scale = Math.min(innerWidth / (innerWidth < innerHeight ? 640 : 800), innerHeight / 520);
    let gold = 0, rim = 0, pixels = 0;
    for (let y = 0; y < 240; ++y) {
        for (let x = 0; x < 320; ++x) {
            const X = (x / 320 - .5) * innerWidth / scale - 130;
            const Y = (y / 240 - .5) * innerHeight / scale;
            const r2 = X*X + Y*Y;
            const k = 4*(320*y+x);
            if (r2 > 111*111 && r2 < 235*235) {
                pixels++;
                if (data[k]>147 && data[k+1]>80 && data[k]-data[k+2]>41) gold++;
            }
            if (X>84 && X<112 && Math.abs(Y)<9 && data[k]>228 && data[k+1]>182) rim++;
        }
    }
    const cx = Math.round((.5 + 130*scale/innerWidth)*320);
    return [gold/pixels, rim, data[4*(320*120+cx)]];
}
"""


def advance(page, ms):
    # The simulation limits a single step after an inactive tab.
    while ms:
        dt = min(ms, 50)
        page.clock.fast_forward(dt)
        ms -= dt


def check_ring(frame, scenario):
    gold, rim, disk = frame.evaluate(SAMPLE)
    print(scenario, f"gold={gold:.1%}, bright limb={rim}, center={disk}")
    assert gold > .055 and rim >= 3 and disk < 136, scenario


def check(page, base):
    page.clock.install()
    page.clock.pause_at(page.evaluate("Date.now() + 100"))
    page.goto(base)
    card = page.locator('[data-id="eclipse"] .cover')
    card.hover()
    advance(page, 300)
    preview = page.locator('.preview-frame').element_handle().content_frame()
    preview.wait_for_function('!!window.eclipse')
    advance(page, 300)
    check_ring(preview, "hover")
    card.click()
    frame = page.locator('#live-frame').element_handle().content_frame()
    frame.wait_for_function('!!window.eclipse')
    advance(page, 200)
    check_ring(frame, "entry")

    # Start from a settled night. Return before the previous dawn has finished.
    advance(page, 5300)
    page.locator('#play').click()
    advance(page, 1300)
    assert not frame.evaluate('eclipse.dark')
    page.locator('#play').click()
    # Reversing during a spring can skip the click's initial pullback.
    # Require a sustained visible burst across several frames, not a single pixel.
    advance(page, 300)
    streak = longest = 0
    for _ in range(12):
        advance(page, 100)
        gold, rim, disk = frame.evaluate(SAMPLE)
        visible = gold > .055 and rim >= 3 and disk < 136
        streak = streak + 1 if visible else 0
        longest = max(longest, streak)
    print("rapid return, consecutive 100 ms samples", longest)
    assert longest >= 3, "Missing sustained gold burst on a rapid return"

    page.get_by_role('button', name='重播日食').click()
    advance(page, 250)
    assert frame.evaluate(SAMPLE)[2] > 200, "Replay should start from daylight"
    advance(page, 1900)
    check_ring(frame, "replay")


if __name__ == '__main__':
    with local_site() as local, sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1080, 'height': 820},
                                reduced_motion='no-preference')
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        check(page, sys.argv[1] if len(sys.argv) > 1 else local)
        assert not errors, errors
        browser.close()
        print("Eclipse flare checks passed")
