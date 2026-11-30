"""Exercise the portfolio in Chromium. Pass a URL to check a running deployment."""

import argparse
import functools
import os
import re
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ROOMS = ["systems", "engineering", "projects", "tigermala", "stack", "journey"]
EXHIBITS = ["#case-mustherd", "#studio-case-finops", "#case-snooplens", "#tigermala", "#stack", "#journey"]


@contextmanager
def site_url(url):
    if url:
        yield url.rstrip("/") + "/"
        return
    handler = functools.partial(SimpleHTTPRequestHandler, directory=ROOT)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


def verify_images(page):
    images = page.locator(".case-evidence img")
    assert images.count() == 15, "The live case studies should retain all fifteen screenshots"
    for image in images.all():
        image.evaluate("async el => { el.loading = 'eager'; await el.decode() }")
    first = page.locator(".shot-frame").first
    first.click()
    expect(page.locator("#certModal")).to_be_visible()
    expect(page.locator("#certModalImg")).to_have_attribute("src", "assets/story/mustherd-home.webp")
    page.keyboard.press("Escape")
    expect(page.locator("#certModal")).to_be_hidden()


def check_desktop(browser, url):
    page = browser.new_page(viewport={"width": 1360, "height": 850}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url, wait_until="domcontentloaded")
    stage = page.locator(".studio-stage")
    expect(stage).to_have_class(re.compile("is-live"), timeout=30000)
    with page.expect_response(lambda r: r.url.endswith("maythas-rigged.glb") and r.ok):
        page.locator(".studio-hotspot").click()
    expect(stage).to_have_attribute("data-place", "lobby")
    page.locator(".studio-actions .studio-primary").click()
    for room, target in zip(ROOMS, EXHIBITS):
        expect(stage).to_have_attribute("data-place", room)
        page.locator(".studio-actions .studio-primary").click()
        dialog = page.locator(".studio-exhibit")
        expect(dialog).to_be_visible()
        link = dialog.locator("a")
        expect(link).to_have_attribute("href", target)
        link.click()
        expect(page).to_have_url(url + target)
        assert page.locator(target).count() == 1
        page.go_back()
        expect(page).to_have_url(url + "#studio-" + room)
        page.locator(".studio-secondary").click()
    expect(stage).to_have_attribute("data-place", "lobby")
    for card in page.locator(".selected-card").all():
        assert page.locator(card.get_attribute("href")).count() == 1
    verify_images(page)
    assert not errors, errors
    page.close()


def check_mobile(browser, url):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    page.goto(url + "#studio-tigermala", wait_until="domcontentloaded")
    page.locator('button[data-lang="th"]').tap()
    expect(page.locator("html")).to_have_attribute("lang", "th")
    expect(page.locator("#gallery-title")).to_have_text("ครัวหลังร้าน")
    page.locator(".studio-actions .studio-primary").tap()
    expect(page.locator("#exhibit-title")).to_have_text("Tiger MALA")
    page.locator(".studio-close").tap()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator(".studio-rooms button").last.tap()
    expect(page.locator(".studio-stage")).to_have_attribute("data-place", "journey")
    page.close()


def check_fallback(browser, url):
    page = browser.new_page()
    page.add_init_script("""const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
          return kind.includes('webgl') ? null : original.call(this, kind, ...args);
        };""")
    page.goto(url + "#studio-engineering", wait_until="domcontentloaded")
    expect(page.locator(".studio-poster")).to_have_attribute("src", "assets/3d/studio-engineering.webp")
    page.locator(".studio-poster").evaluate("el => el.decode()")
    page.locator(".studio-actions .studio-primary").click()
    expect(page.locator("#exhibit-title")).to_have_text("Cloud FinOps")
    page.close()
    plain = browser.new_page(java_script_enabled=False)
    plain.goto(url, wait_until="domcontentloaded")
    expect(plain.locator(".studio-rooms a")).to_have_count(6)
    plain.locator(".selected-lead").click()
    expect(plain).to_have_url(url + "#case-mustherd")
    plain.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("url", nargs="?")
    args = parser.parse_args()
    with site_url(args.url) as base, sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
            args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        try:
            check_desktop(chromium, base)
            check_mobile(chromium, base)
            check_fallback(chromium, base)
        finally:
            chromium.close()
    print("Passed six rooms, production screenshots, featured links, Thai mobile and fallbacks.")
