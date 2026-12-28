"""Exercise the public game or an offline build in a fresh Chromium context. Requires Python Playwright."""
import argparse
import json
import statistics
from pathlib import Path
from time import monotonic

from playwright.sync_api import sync_playwright


LIVE = "https://sahyadri-1661-umberkhind.codesm.chatgpt.site/"


def check(args):
    query = "?debug=1"
    if args.mode in ("low", "med", "high"):
        query += "&q=" + args.mode
    if not args.touch:
        query += "&watch=1"
    flags = ["--disable-dev-shm-usage"]
    if args.mode == "cpu":
        flags += ["--disable-gpu", "--disable-webgl"]
    elif args.software:
        flags += ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
    width, height = (844, 390) if args.touch else (1152, 648)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=flags)
        page = browser.new_page(viewport=dict(width=width, height=height),
                                has_touch=args.touch, is_mobile=args.touch,
                                device_scale_factor=1)
        page.set_default_timeout(60000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)[:200]))
        page.on("console", lambda msg: errors.append(msg.text[:200])
                if msg.type == "error" else None)

        def unexpected(request):
            if request.url.startswith(("http:", "https:")) and (
                    not args.live or not request.url.startswith(LIVE)):
                errors.append(request.url[:200])

        page.on("request", unexpected)
        page.on("response", lambda r: errors.append((r.status, r.url[:200]))
                if r.status >= 400 else None)
        if args.live:
            res = page.goto(LIVE + query, timeout=90000)
            assert res and res.ok and page.url.startswith(LIVE), page.url
        else:
            # about:blank has no query. Substitute flags in the in-memory copy only.
            page_source = args.html.read_text(encoding="utf-8")
            key = "URLSearchParams(location.search)"
            assert page_source.count(key) == 1, "Check the Vite query injection point"
            page_source = page_source.replace(key, "URLSearchParams(" + json.dumps(query) + ")")
            page.set_content(page_source, timeout=120000)
        if args.touch:
            page.locator("#watch").tap()
        page.locator("#takeover").wait_for()
        page.wait_for_function("document.querySelector('#objective').innerText.includes('Hold')")
        print("Live", page.inner_text("#objective"), flush=True)
        if args.measure:
            # Time live AI combat. Manual play can end mid-sample if the officer dies.
            page.wait_for_timeout(1500)
            sample, widths = page.evaluate("""() => new Promise(resolve => {
                const times = [], widths = [];
                function sample(t) {
                    times.push(t);
                    const width = document.querySelector('canvas').width;
                    if (width !== widths.at(-1)) widths.push(width);
                    if (t - times[0] < 11000) requestAnimationFrame(sample);
                    else resolve([times, widths]);
                }
                requestAnimationFrame(sample);
            })""")
            print("Render widths", widths)
            duration = (sample[-1] - sample[0]) / 1000
            assert page.locator("#hud").is_visible()
            assert page.locator("#takeover").is_visible()
            intervals = [t1-t0 for t0, t1 in zip(sample, sample[1:])]
            p95 = statistics.quantiles(intervals, n=100, method="inclusive")[94]
            print(f"Median {statistics.median(intervals):.2f} ms, p95 {p95:.2f} ms")
            print(f"{len(sample) - 1} intervals in {duration:.2f}s, "
                  f"{(len(sample) - 1) / duration:.2f} FPS", flush=True)
        if args.touch:
            for button in ("#takeover", '[data-move="shove"]', '[data-move="strike"]'):
                page.locator(button).tap()
        else:
            page.keyboard.press("Enter")
            page.keyboard.down("w")
            page.keyboard.press("q")
            page.wait_for_timeout(460)
            page.keyboard.up("w")
            page.keyboard.down("j")
            page.wait_for_timeout(750)
            page.keyboard.up("j")
        page.locator("#takeover").wait_for(state="hidden")
        page.locator("#hud").wait_for()
        page.wait_for_function("document.querySelector('#debug').innerText.includes('FPS')")
        debug = page.inner_text("#debug")
        if args.mode == "cpu":
            assert "Fast view" in debug and "140 units" in debug, debug
        elif args.mode in ("med", "low", "high"):
            assert "draws" in debug and "Fast view" not in debug, debug
        print("Controlled", page.inner_text("#objective"), debug, flush=True)
        if args.touch:
            for button in ("#pause", "#back", "#pause", "#home", "#campaign"):
                page.locator(button).tap()
            page.locator("#hud.intro").wait_for()
            page.touchscreen.tap(410, 168)
            page.wait_for_function("document.querySelector('#objective').innerText.includes('cairn')")
            print("Campaign", page.inner_text("#objective"))
        else:
            page.keyboard.press("Escape")
            page.locator("#back").wait_for()
            page.keyboard.press("Escape")
            page.locator("#modal").wait_for(state="hidden")
        if args.frame:
            page.screenshot(path=str(args.frame))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="Use the public release, signed out")
    parser.add_argument("--html", type=Path, default=Path("Sahyadri.html"))
    parser.add_argument("--mode", choices=("auto", "cpu", "low", "med", "high"), default="cpu")
    parser.add_argument("--chromium", help="Override the Playwright browser path")
    parser.add_argument("--touch", action="store_true")
    parser.add_argument("--software", action="store_true", help="Use SwiftShader for WebGL")
    parser.add_argument("--measure", action="store_true", help="Time eleven seconds of the live battle before takeover")
    parser.add_argument("--frame", type=Path, help="Optional gameplay screenshot")
    start = monotonic()
    args = parser.parse_args()
    if args.touch and args.measure:
        parser.error("The benchmark uses desktop controls")
    check(args)
    print("OK in %.1f seconds" % (monotonic() - start))
