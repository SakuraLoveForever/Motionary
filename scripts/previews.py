"""Record local effects as silent MP4 and looping WebP previews.

Usage: python scripts/previews.py [id] [--output-dir DIRECTORY]
An output override writes DIRECTORY/<id>/preview.{mp4,webp} for safe previews.
Requires the existing Python Playwright, Chromium, ffmpeg and ffprobe tools.
"""
import argparse
import base64
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ENTRIES = ROOT / "effects"
FPS = 30
FRAMES = 205


def entries(entry_id):
    directories = sorted(p.parent for p in ENTRIES.glob("*/index.html"))
    if entry_id is not None:
        directories = [p for p in directories if p.name == entry_id]
    if not directories:
        raise ValueError("Unknown entry")
    for directory in directories:
        # Reject linked directories/files that escape the local effects tree.
        if not (directory / "index.html").resolve().is_relative_to(ENTRIES.resolve()):
            raise ValueError(f"Entry escapes effects directory: {directory.name}")
    return directories


def ease(start, end, frame):
    value = max(0, min(1, (frame - start) / (end - start)))
    return .5 - .5 * math.cos(value * math.pi)


def eclipse_step(page, frame):
    # Preserve both gesture paths; start the first 8 frames earlier and the
    # second 15 frames later so the slower default can finish its star flow.
    first_frame = frame + 8
    second_frame = frame - 15
    if first_frame == 11:
        page.mouse.move(636, 360)
        page.mouse.down()
    if 12 <= first_frame <= 71:
        x = (636 - 134 * ease(12, 38, first_frame) + 94 * ease(40, 47, first_frame)
             - 260 * ease(53, 71, first_frame))
        page.mouse.move(x, 360 + 47 * math.sin(.1 * first_frame))
    if first_frame == 72:
        page.mouse.up()
    if second_frame == 118:
        page.mouse.move(324, 360)
        page.mouse.down()
    if 119 <= second_frame <= 150:
        x = (324 + 178 * ease(119, 128, second_frame) - 82 * ease(129, 138, second_frame)
             + 184 * ease(139, 150, second_frame))
        page.mouse.move(x, 360 + 30 * math.cos(.13 * second_frame))
    if second_frame == 151:
        page.mouse.up()


def advance_dom_animations(page, elapsed):
    # Playwright's clock advances JS timers, but CSS/WAAPI need explicit seeking.
    page.evaluate("""elapsed => {
        const states = window.__previewAnimations ||= new Map();
        for (const animation of document.getAnimations()) {
            if (!states.has(animation)) {
                if (animation.playState !== 'running') continue;
                states.set(animation, {time: animation.currentTime || 0, start: elapsed});
                animation.pause();
            }
            const state = states.get(animation);
            animation.currentTime = state.time + (elapsed - state.start) * animation.playbackRate;
        }
    }""", elapsed)


def record(browser, directory, target):
    page = browser.new_page(viewport={"width": 960, "height": 720},
                            device_scale_factor=1, reduced_motion="no-preference")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.clock.install()
        page.goto((directory / "index.html").resolve().as_uri())
        page.wait_for_function("Boolean(window.effect || window.eclipse)")
        page.evaluate("document.fonts.ready")
        page.clock.pause_at(page.evaluate("Date.now() + 200"))
        if directory.name != "eclipse":
            page.evaluate("() => { window.effect.play(); }")
        session = page.context.new_cdp_session(page)
        advance_dom_animations(page, 0)
        command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                   "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(FPS),
                   "-i", "-", "-an", "-c:v", "libx264", "-crf", "16",
                   "-pix_fmt", "yuv420p", "-preset", "fast", "-movflags", "+faststart",
                   str(target)]
        # A file for stderr avoids a full pipe blocking the frame writer.
        with TemporaryDirectory(prefix="motionary-encoder-") as logs:
            with (Path(logs) / "ffmpeg.log").open("w+b") as log:
                process = subprocess.Popen(command, stdin=subprocess.PIPE, stderr=log)
                try:
                    elapsed = 0
                    for frame in range(FRAMES):
                        if directory.name == "eclipse":
                            eclipse_step(page, frame)
                        delta = 34 if frame % 3 == 0 else 33
                        page.clock.run_for(delta)
                        elapsed += delta
                        advance_dom_animations(page, elapsed)
                        encoded = session.send("Page.captureScreenshot", {
                            "format": "jpeg", "quality": 97,
                            "captureBeyondViewport": False,
                        })["data"]
                        process.stdin.write(base64.b64decode(encoded))
                    process.stdin.close()
                    if process.wait(timeout=60):
                        log.seek(0)
                        raise RuntimeError(log.read().decode(errors="replace"))
                finally:
                    if process.poll() is None:
                        process.kill()
                        process.wait()
                    if not process.stdin.closed:
                        process.stdin.close()
        if errors:
            raise RuntimeError("Page errors: " + "; ".join(errors))
    finally:
        page.close()


def encode_webp(video, target):
    subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(video),
        "-vf", "fps=20,scale=560:420:flags=lanczos", "-c:v", "libwebp_anim",
        "-lossless", "0", "-compression_level", "4", "-quality", "77",
        "-loop", "0", "-an", str(target),
    ], check=True, timeout=120)


def validate(video, webp):
    result = subprocess.run([
        "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json",
        str(video),
    ], check=True, capture_output=True, text=True, timeout=30)
    info = json.loads(result.stdout)
    streams = info["streams"]
    if (len(streams) != 1 or streams[0]["codec_name"] != "h264"
            or (streams[0]["width"], streams[0]["height"]) != (960, 720)
            or not 6 <= float(info["format"]["duration"]) <= 7):
        raise RuntimeError("Unexpected MP4 format or duration")
    data = webp.read_bytes()
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP" or b"ANIM" not in data:
        raise RuntimeError("Expected animated WebP")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("id", nargs="?", help="Record only this local effect")
    parser.add_argument("--output-dir", type=Path, help="Write previews under DIRECTORY/<id>")
    args = parser.parse_args()
    try:
        directories = entries(args.id)
        for tool in ("ffmpeg", "ffprobe"):
            if not shutil.which(tool):
                raise RuntimeError(f"Required tool not found: {tool}")
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            try:
                for directory in directories:
                    destination = (args.output_dir / directory.name if args.output_dir else directory)
                    destination.mkdir(parents=True, exist_ok=True)
                    # Build and check both files before replacing either existing preview.
                    with TemporaryDirectory(prefix=".preview-", dir=destination) as staging:
                        video = Path(staging) / "preview.mp4"
                        webp = Path(staging) / "preview.webp"
                        record(browser, directory, video)
                        encode_webp(video, webp)
                        validate(video, webp)
                        for path in (video, webp):
                            os.replace(path, destination / path.name)
                    size = (destination / "preview.webp").stat().st_size
                    print(f"{directory.name}: {FRAMES / FPS:.2f}s, WebP {size:,} bytes -> {destination}")
                    if size > 1_600_000:
                        print("  WebP exceeds the 1.6 MB target; consider lowering quality for this effect.")
            finally:
                browser.close()
    except (ValueError, RuntimeError, OSError, subprocess.SubprocessError) as error:
        parser.exit(1, f"Preview generation failed: {error}\n")


if __name__ == "__main__":
    main()
