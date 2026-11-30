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
ENTRY_COUNTS = [11, 4, 7, 3, 10, 2]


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


def check_index(page, url):
    page.locator(".cover-actions a").first.click()
    for room, count in zip(ROOMS, ENTRY_COUNTS):
        page.locator(f'.folio-directory a[href="#{room}"]').click()
        section = page.locator(f"#{room}")
        links = section.locator(".case-list a")
        expect(links).to_have_count(count)
        for link in links.all():
            target = link.get_attribute("href")
            link.click()
            entry = page.locator(target)
            expect(entry).to_be_visible()
            expect(page.locator("[data-entry]:visible")).to_have_count(1)
            assert entry.inner_text().strip()
            page.locator(".reader-trail:visible a").last.click()
            expect(links.first).to_be_visible()
        section.locator(".folio-heading > a").click()
    page.locator('.selected-client').click()
    expect(page.locator('#tigermala .case-list')).to_be_visible()
    page.locator('.case-list a[href="#case-tiger-line"]').click()
    page.locator('[data-tm-lang="en"]').click()
    page.locator('[data-tm-ask="hours"]').click()
    expect(page.locator('[data-tm-log]')).to_contain_text("17:00")
    page.goto(url + "#case-dencrm")
    page.reload()
    expect(page.locator("#case-dencrm")).to_be_visible()
    page.locator(".reader-next:visible").click()
    expect(page.locator("#case-marketing")).to_be_visible()
    page.go_back()
    expect(page.locator("#case-dencrm")).to_be_visible()


def verify_images(page, url):
    for key, count in [("case-mustherd",2), ("case-dencrm",3), ("case-marketing",2),
                       ("case-leave",2), ("case-snooplens",3), ("case-coins",1),
                       ("case-tiger-floor",5), ("case-tiger-film",2),
                       ("case-tiger-line",7), ("journey-credentials",13)]:
        page.goto(url + "#" + key, wait_until="domcontentloaded")
        entry = page.locator("#" + key)
        trigger = entry.locator("[data-cert]").first
        trigger.click()
        viewer = page.locator("#evidenceViewer")
        expect(viewer).to_be_visible()
        expect(viewer.locator(".viewer-strip button")).to_have_count(count)
        first = trigger.get_attribute("data-cert")
        expect(viewer.locator("#evidenceImage")).to_have_attribute("src", first)
        for n in range(count):
            expect(viewer.locator(".viewer-position")).to_have_text(f"{n+1} / {count}")
            viewer.locator("#evidenceImage").evaluate("image => image.decode()")
            assert viewer.locator("#evidenceCaption").inner_text().strip()
            if n + 1 < count:
                if n == 0:
                    viewer.locator("[data-next]").click()
                else:
                    page.keyboard.press("ArrowRight")
        if count > 1:
            viewer.locator(".viewer-strip button").first.click()
            viewer.locator("[data-previous]").click()
            expect(viewer.locator(".viewer-position")).to_have_text(f"{count} / {count}")
        else:
            expect(viewer.locator("[data-next]")).to_be_hidden()
        page.keyboard.press("Escape")
        expect(viewer).to_be_hidden()
        expect(trigger).to_be_focused()


def check_desktop(browser, url):
    page = browser.new_page(viewport={"width": 1360, "height": 850}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url, wait_until="domcontentloaded")
    expect(page.locator("#cover-title")).to_be_visible()
    page.locator(".cover-scene img").evaluate("image => image.decode()")
    check_index(page, url)
    verify_images(page, url)
    page.goto(url + "#explore", wait_until="domcontentloaded")
    stage = page.locator(".studio-stage")
    expect(stage).to_have_class(re.compile("is-live"), timeout=30000)
    with page.expect_response(lambda r: r.url.endswith("maythas-rigged.glb") and r.ok):
        page.locator(".studio-hotspot").click()
    expect(stage).to_have_attribute("data-place", "lobby")
    page.locator(".studio-actions .studio-primary").click()
    for room in ROOMS:
        expect(stage).to_have_attribute("data-place", room)
        shortcuts = page.locator(".room-works a")
        expect(shortcuts).to_have_count(2)
        shortcut = shortcuts.last.get_attribute("href")
        shortcuts.last.click()
        expect(page.locator(shortcut)).to_be_visible()
        page.go_back()
        page.locator(".studio-actions .studio-primary").click()
        expect(page.locator(f"#{room} .case-list")).to_be_visible()
        page.go_back()
        expect(page).to_have_url(url + "#studio-" + room)
        page.locator(".studio-secondary").click()
    expect(stage).to_have_attribute("data-place", "lobby")
    assert not errors, errors
    page.close()


def check_mobile(browser, url):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    page.goto(url, wait_until="domcontentloaded")
    page.locator('button[data-lang="th"]').tap()
    page.locator("#menuBtn").tap()
    page.locator('#navLinks a[href="#directory"]').tap()
    page.locator('.folio-directory a[href="#systems"]').tap()
    page.locator('.case-list a[href="#case-dencrm"]').tap()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator('#case-dencrm [data-cert]').first.tap()
    expect(page.locator("#evidenceCaption")).to_contain_text("หน้า")
    image = page.locator("#evidenceImage")
    image.dispatch_event("touchstart", {"touches":[{"identifier":1,"clientX":240,"clientY":100}]})
    image.dispatch_event("touchend", {"changedTouches":[{"identifier":1,"clientX":80,"clientY":100}]})
    expect(page.locator(".viewer-position")).to_have_text("2 / 3")
    page.locator("[data-close]").tap()
    page.goto(url + "#studio-tigermala", wait_until="domcontentloaded")
    expect(page.locator("#gallery-title")).to_have_text("ครัวหลังร้าน")
    page.locator(".studio-actions .studio-primary").tap()
    expect(page.locator("#tigermala .folio-heading")).to_contain_text("งานลูกค้า")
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
    expect(page.locator("#engineering .case-list")).to_be_visible()
    page.close()
    plain = browser.new_page(java_script_enabled=False)
    plain.goto(url, wait_until="domcontentloaded")
    expect(plain.locator(".studio-rooms a")).to_have_count(6)
    plain.locator(".selected-lead").click()
    expect(plain).to_have_url(url + "#case-mustherd")
    evidence_link = plain.locator("#case-mustherd .shot-frame").nth(1)
    evidence_link.focus()
    plain.keyboard.press("Enter")
    expect(plain).to_have_url(re.compile(r"/mustherd-trending.webp$"))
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
    print("Passed 37 entries, 40 gallery images, six studio rooms, mobile Thai, and fallbacks.")
