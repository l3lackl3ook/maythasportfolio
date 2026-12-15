"""Exercise the portfolio in Chromium. Pass a URL to check a running deployment."""

import argparse
import functools
import os
import re
import subprocess
import sys
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = {"enterprise": 5, "commercial": 4, "ai-games": 11, "creative-tools": 4, "university": 8}


@contextmanager
def site_url(url):
    if url:
        yield url.rstrip("/") + "/"
        return
    with TemporaryDirectory() as directory:
        rendered = Path(directory) / "index.html"
        subprocess.run([sys.executable, str(ROOT / "tools/render_portfolio.py"), str(rendered)], check=True)

        class PortfolioHandler(SimpleHTTPRequestHandler):
            def translate_path(self, path):
                local = Path(super().translate_path(path))
                return str(rendered) if local in (ROOT, ROOT / "index.html") else str(local)

        handler = functools.partial(PortfolioHandler, directory=ROOT)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/"
            finally:
                server.shutdown()
                thread.join()


def check_pages(browser, url):
    page = browser.new_page(locale="en-US", viewport={"width": 1360, "height": 850}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url, wait_until="domcontentloaded")
    expect(page.locator("#cover h1")).to_be_visible()
    mark = page.locator("img.brand-mark")
    expect(mark).to_be_visible()
    assert mark.evaluate("img => img.complete && img.naturalWidth > 0")
    assert "afterglow.svg" in mark.get_attribute("src")
    page.get_by_role("button", name="DenCRM", exact=True).click()
    page.locator('.feature-slide[data-depth="front"]').click()
    expect(page.locator("#case-dencrm h1")).to_have_text("DenCRM")
    expect(page.locator("#case-dencrm details")).not_to_have_attribute("open", "")
    page.locator("#case-dencrm summary").click()
    expect(page.locator("#case-dencrm .sys-cols")).to_be_visible()
    page.locator(".brand").click()
    page.locator("#cover .primary").click()
    expect(page.locator(".project-item:visible")).to_have_count(sum(CATEGORIES.values()))
    for key, count in CATEGORIES.items():
        page.locator(f'.filters a[href="#{key}"]').click()
        links = page.locator("#directory .project-item:visible")
        expect(page.locator(f'.catalog-group[data-origin="{key}"]')).to_be_visible()
        expect(links).to_have_count(count)
        if key == "ai-games":
            expect(links.first).to_have_attribute("href", "#case-soi-sorcery")
        expect(page.locator(".catalog-group:visible")).to_have_count(1)
        for target in links.evaluate_all("links => links.map(a => a.hash)"):
            links.locator(f'xpath=self::a[@href="{target}"]').click()
            expect(page.locator(target + " h1")).to_be_visible()
            page.go_back()
            expect(page.locator("#directory")).to_be_visible()
    page.goto(url + "#case-one-life")
    one_life = page.locator("#case-one-life")
    expect(one_life.get_by_role("heading", name="One Life", exact=True)).to_be_visible()
    expect(one_life.locator(".ol-scene-gallery .gallery-slides img")).to_have_count(6)
    expect(one_life.locator(".system-map a[href^='https://github.com/']")).to_have_count(4)
    expect(one_life.locator("a[href='https://one-life-ashy.vercel.app/']")).to_be_visible()
    for index, region in enumerate(("Thailand", "Thailand", "Japan", "Nigeria", "Brazil", "Thailand")):
        one_life.locator(f'[data-gallery-index="{index}"]').click()
        shot = one_life.locator(".gallery-slides .shot-frame:visible img")
        expect(shot).to_have_attribute("alt", re.compile(region))
        shot.scroll_into_view_if_needed()
        expect(shot).to_have_js_property("complete", True)
        assert shot.evaluate("img => [img.naturalWidth,img.naturalHeight]") == [1280,860]
    expect(page.locator('.project-item[href="#case-workspace"]')).to_have_count(0)
    page.goto(url + "#case-workspace")
    expect(page.locator("#case-leave #case-workspace h2")).to_be_in_viewport()
    page.goto(url + "#studio-systems")
    expect(page.locator("#directory .project-item:visible")).to_have_count(7)
    page.locator('.work-filters a[href="#tigermala"]').click()
    expect(page.locator(".project-item:visible")).to_have_count(2)
    page.locator('.project-item[href="#case-thaiwatsadu"]').click()
    thai = page.locator("#case-thaiwatsadu")
    expect(thai.locator(".case-intro")).not_to_contain_text("Growfox")
    expect(thai.locator("a[href*='thaivassaduweb-production']")).to_have_count(0)
    expect(thai.locator(".architecture")).to_contain_text("Facebook Login")
    expect(thai.locator(".system-map dt")).to_have_count(5)
    page.goto(url + "#case-mustherd-screens")
    matrix = page.locator("#case-mustherd-screens")
    expect(matrix.locator("h2")).to_be_in_viewport()
    expect(matrix.locator(".platform-card")).to_have_count(7)
    expect(matrix.locator('a[href*="/app/brand/explore"]')).to_have_count(0)
    expect(matrix.locator('a[href$="/app/brand/discovery"]')).to_have_count(0)
    expect(matrix.locator(".atlas-sort")).to_have_count(0)
    expected = {"all", "twitter", "tiktok", "instagram", "youtube", "facebook", "lemon8"}
    states = matrix.locator(".platform-card").evaluate_all("cards => cards.map(c => c.dataset.platform)")
    assert set(states) == expected
    for card in matrix.locator(".platform-card").all():
        preview = card.locator(".atlas-preview")
        expect(preview.locator("img")).to_have_attribute("src", re.compile(r"^assets/projects/mustherd-live/"))
        assert preview.get_attribute("href") == preview.locator("img").get_attribute("src")
    for cover in page.locator('a.feature-slide[href="#case-mustherd"] img, a.project-item[href="#case-mustherd"] img').all():
        expect(cover).to_have_attribute("src", "assets/projects/mustherd-live/discovery-all-64952d06bd15.webp")
    case = page.locator("#case-mustherd")
    expect(case.locator('img[src*="aqs"], img[src*="office"], a[href*="/app/brand/explore"]')).to_have_count(0)
    choice = matrix.locator('[data-platform="twitter"] .atlas-preview')
    choice.click()
    expect(page.locator("#evidenceImage")).to_have_attribute("src", choice.get_attribute("href"))
    expect(page.locator("#evidenceCaption")).to_have_text(choice.get_attribute("data-caption-en"))
    page.keyboard.press("Escape")
    for key in ("engineering", "stack", "journey"):
        page.goto(url + "#" + key, wait_until="domcontentloaded")
        for target in page.locator(".notes-index:visible a").evaluate_all("links => links.map(a => a.hash)"):
            page.locator(f'.notes-index:visible a[href="{target}"]').click()
            expect(page.locator(target)).to_be_visible()
            page.go_back()
    for path in ("mustherd","snooplens","dencrm","leave","marketing","blogeveryday"):
        response = page.request.get(url + f"assets/live/{path}-public.webp")
        assert response.ok and response.body()[8:12] == b"WEBP"
    expect(page.locator('#case-growfox-web, [href="#case-growfox-web"], img[src$="growfox-public.webp"]')).to_have_count(0)
    expect(page.locator('#case-snooplens a[href^="https://"]')).to_have_count(0)
    expect(page.locator('#case-snooplens .case-intro')).to_contain_text("ยังไม่เปิดให้ใช้งาน")
    expect(page.locator('article.case-page:not(:has(.project-credit))')).to_have_count(0)
    page.goto(url + "#top")
    page.locator('#cover a[href="#services"]').click()
    expect(page.locator('#services .hire-row a[href="https://fastwork.com/user/yiakcr"]')).to_be_visible()
    expect(page.locator("#services .scope-grid a")).to_have_count(3)
    expect(page.locator("#services li")).to_have_count(5)
    expect(page.locator('#services a[href="#case-ai-chat"]')).to_contain_text("ผู้ช่วย AI สำหรับทีมคุณ")
    expect(page.locator("#services")).not_to_contain_text(re.compile("Slack", re.I))
    expect(page.locator('head meta[content*="Slack" i]')).to_have_count(0)
    expect(page.locator("#services img")).to_have_count(5)
    expect(page.locator("#services .rich-menu-preview")).to_have_attribute("src", "assets/projects/work-samples/line-rich-menu.jpg")
    expect(page.locator('#services [href*="dencrm"], #services [href*="snooplens"]')).to_have_count(0)
    expect(page.locator("#services .hire-row")).not_to_contain_text(re.compile(r"1 วัน|one day", re.I))
    expect(page.locator("#services")).to_contain_text("เริ่มต้น 15,000 บาท")
    expect(page.locator("#services")).not_to_contain_text(re.compile("Growfox|Tiger MALA|Hashtag", re.I))
    expect(page.locator("#services .dashboard-service img")).to_have_attribute("src", "assets/projects/marketing-live/hartbeat/page-weekly-trends.webp")
    examples = page.locator("#services .dashboard-service a")
    assert examples.evaluate_all("links => links.map(a => a.hash)") == [
        "#case-marketing", "#case-mustherd"
    ]
    for target in page.locator('#services a[href^="#"]').evaluate_all("links => links.map(a => a.hash)"):
        page.locator(f'#services a[href="{target}"]').click()
        expect(page.locator(target)).to_be_visible()
        page.go_back()
    # AI Response production evidence
    page.goto(url + "#case-search")
    ai_case = page.locator("#case-search")
    expect(ai_case.locator(".case-hero .shot-frame:visible img")).to_have_attribute("src", 'assets/projects/marketing-live/evidence/overview.webp')
    expect(ai_case.locator(".case-hero .shot-frame:visible .en")).to_contain_text('The AI Response dashboard tracks SCG Heim')
    results = ai_case.locator("#case-search-provider-results")
    expect(results.locator("h2 .en")).to_contain_text('SCG Heim')
    assert results.locator("dt").all_text_contents() == ['ChatGPT', 'Gemini', 'AI Overview', 'Perplexity']
    assert results.locator("dd strong").all_text_contents() == ['50%', '50%', '87.9%', '28.6%']
    expect(ai_case.locator(".gallery-slides .shot-frame").nth(1).locator("img")).to_have_attribute("src", 'assets/projects/ai-visibility/four-engine-visibility-0056d9a677c7.webp')
    assert results.locator("dd .en").all_text_contents() == [' · 7/14 answers · average position 1', ' · 7/14 answers · average position 1', ' · 58/66 answers · average position 1', ' · 4/14 answers · average position 1.2']
    shots = ai_case.locator(".gallery-slides .shot-frame")
    assert shots.evaluate_all("frames => frames.map(frame => frame.getAttribute('href')).filter(path => path.includes('/ai-visibility/'))") == [
        'assets/projects/ai-visibility/four-engine-visibility-0056d9a677c7.webp',
        'assets/projects/ai-visibility/ai-overview-response-a6949f982743.webp',
        'assets/projects/ai-visibility/chatgpt-response-df67f8ab9005.webp',
        'assets/projects/ai-visibility/gemini-response-d86424000314.webp',
        'assets/projects/ai-visibility/perplexity-response-72b68ce88df2.webp',
    ]
    expect(ai_case.locator(".gallery-chapters button")).to_have_count(7)
    ai_case.locator(".gallery-chapters button").nth(1).click()
    expect(ai_case.locator(".shot-frame:visible")).to_have_attribute("href", re.compile(r"/competitors\.webp$"))
    assert not re.search(r"WordPress|WooCommerce|Rusty|Easy Blog Networks", ai_case.text_content(), re.I)
    page.goto(url + "#case-blog")
    expect(page.locator("#case-blog .case-intro")).to_contain_text("PBN")
    page.goto(url + "#case-arena")
    expect(page.locator('#case-arena a[href="https://bit.ly/4bTKiAC"]')).to_have_count(0)
    page.locator("#case-arena .gallery-chapters button").last.click()
    expect(page.locator("#case-arena .shot-frame:visible")).to_have_attribute("href", re.compile(r"/daily-rewards\.webp$"))
    # End AI Response production evidence
    page.goto(url + "#case-marketing")
    frames = page.locator("#case-marketing .gallery-slides .shot-frame")
    expect(frames.first).to_have_attribute("href", "assets/projects/work-samples/sign-in.jpg")
    expect(frames.nth(1)).to_have_attribute("href", "assets/projects/marketing-live/evidence/dashboard-role.webp")
    assert all(link.endswith("/work-samples/sign-in.jpg") or "/marketing-live/" in link or "/ai-visibility/" in link
               for link in frames.evaluate_all("items => items.map(item => item.href)"))
    for key, count in (("campaign", 17), ("page", 20)):
        anchor = "#case-marketing-" + key + "-charts"
        page.locator(f'.chart-jumps a[href="{anchor}"]').click()
        report = page.locator(anchor)
        expect(report.locator("h2")).to_be_in_viewport()
        expect(report.locator("figure")).to_have_count(count)
        expect(report.locator('img[src*="hashtag"]')).to_have_count(0)
        report.locator('nav a').last.click()
        expect(report.locator("h3").last).to_be_in_viewport()
        report.locator("figure a").last.click()
        viewer = page.locator("#evidenceViewer")
        expect(viewer.locator(".viewer-strip button")).to_have_count(count)
        viewer.locator("#evidenceImage").evaluate("image => image.decode()")
        page.keyboard.press("Escape")
        page.goto(url + "#case-marketing")
    page.locator("#case-marketing .module-link").click()
    expect(page.locator("#case-marketing-modules h2")).to_be_in_viewport()
    expect(page.locator("#case-marketing .system-map dt")).to_have_count(13)
    expect(page.locator("#case-marketing .work-origin")).to_be_visible()
    for old_path, target in [("case-ghbank", "#case-arena h1"), ("case-ghbank-modules", "#case-arena-modules h2")]:
        page.goto(url + "#" + old_path)
        expect(page.locator(target)).to_be_in_viewport()
    page.goto(url + "#case-marketing")
    for link in page.locator("#case-marketing .workflow-links a").all():
        target = link.get_attribute("href")
        link.click()
        expect(page.locator(target + " h1")).to_be_visible()
        expect(page.locator(target + ' .crumb a[href="#case-marketing"]')).to_be_visible()
        page.go_back()
    page.goto(url + "#case-mustherd-office")
    expect(page.locator("#case-my-office h1")).to_be_in_viewport()
    page.goto(url + "#case-storytelling")
    for clip in page.locator(".film-choices a").all():
        clip.click()
        video = page.locator(".film-player video")
        expect(video.locator('source[type="video/mp4"]')).to_have_attribute("src", re.compile(re.escape(clip.get_attribute("href")) + "$"))
        expect(video.locator('source[type="video/webm"]')).to_have_attribute("src", re.compile(re.escape(clip.get_attribute("data-webm")) + "$"))
        video.evaluate("""v => new Promise((resolve, reject) => {
            v.onloadedmetadata = () => resolve(true);
            v.onerror = () => reject(new Error(v.error?.message || 'Cannot load clip'));
            v.load();
        })""")
        assert 14 < video.evaluate("v => v.duration") < 16
    assert not errors, errors
    page.close()


def check_featured_projects(browser, url):
    expected = [
        ("mustherd", "Mustherd", "assets/projects/mustherd-live/discovery-all-64952d06bd15.webp"),
        ("marketing", "Marketing", "assets/projects/marketing-live/hartbeat/page-weekly-trends.webp"),
        ("leave", "Leave", "assets/story/leave-attendance.webp"),
        ("dencrm", "DenCRM", "assets/story/dencrm-dashboard.webp"),
        ("snooplens", "SnoopLens", "assets/story/snooplens-search.webp"),
    ]
    for width in (1360, 390, 320):
        page = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion="reduce")
        page.goto(url)
        feature = page.locator("#cover .feature")
        buttons = feature.locator(".feature-switch button")
        assert buttons.all_text_contents() == [name for _, name, _ in expected]
        buttons.first.focus()
        for key, index in [("ArrowLeft", 4), ("ArrowRight", 0), ("End", 4), ("Home", 0)]:
            page.keyboard.press(key)
            expect(buttons.nth(index)).to_be_focused()
            expect(buttons.nth(index)).to_have_attribute("aria-pressed", "true")
        for lang in ("en", "th"):
            page.locator(f'[data-lang="{lang}"]').click()
            for index, (case, name, src) in enumerate(expected):
                control = buttons.nth(index)
                control.click()
                front = feature.get_by_role("link", name=name, exact=True)
                expect(front).to_have_attribute("href", "#case-" + case)
                expect(front).to_have_attribute("data-depth", "front")
                expect(front).to_have_attribute("tabindex", "0")
                expect(front.locator("img")).to_have_attribute("src", src)
                assert front.locator("img").evaluate("async img => { await img.decode(); return getComputedStyle(img).objectFit === 'contain'; }")
                expect(feature.locator('.feature-switch button[aria-pressed="true"]')).to_have_count(1)
                expect(feature.locator(".feature-slide[hidden]")).to_have_count(2)
                caption = feature.locator("[data-feature-note]:visible")
                expect(caption.locator("." + lang)).to_be_visible()
                expect(front).to_have_accessible_description(caption.inner_text().strip())
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                front.click()
                expect(page.locator("#case-" + case + " h1")).to_be_visible()
                page.go_back()
                expect(page.locator("#cover h1")).to_be_visible()
        page.close()
    plain = browser.new_page(java_script_enabled=False)
    plain.goto(url)
    expect(plain.locator(".feature-fallback a")).to_have_count(5)
    plain.locator('.feature-fallback a[href="#case-leave"]').click()
    expect(plain).to_have_url(re.compile("#case-leave$"))
    plain.close()


def check_galleries(browser, url):
    page = browser.new_page(reduced_motion="reduce")
    page.goto(url, wait_until="domcontentloaded")
    for case, cover in [("ootd", "assets/projects/ootd-home.webp"),
                        ("qoder", "assets/projects/qoder-trendlens/radar.webp"),
                        ("antigravity-theme", "assets/projects/antigravity-theme/full-matcha.webp"),
                        ("claude-lofi", "assets/projects/claude-lofi/backdrop-scene.webp"),
                        ("cloudbar", "assets/projects/cloudbar-tour/entrance.webp"),
                        ("tiny-world", "assets/projects/tiny-world/world-gameplay.webp"),
                        ("marine-guardian", "assets/projects/marine-guardian/cover.webp"),
                        ("meshy-3d", "assets/projects/meshy-3d/meshy-walk-run-anim.webp"),
                        ("nexus", "assets/projects/nexusnote/workspace-qa.webp"),
                        ("smart-tv", "assets/projects/smart-tv/dashboard-home.webp"),
                        ("aquaworld", "assets/projects/aquaworld/fishing-action.webp")]:
        card = page.locator(f'.project-item[href="#case-{case}"] img')
        expect(card).to_have_attribute("src", cover)
        first_slide = page.locator(f"#case-{case} .shot-frame img").first
        expect(first_slide).to_have_attribute("src", cover)
    for key, count in [("case-mustherd",16), ("case-thaiwatsadu",6), ("case-dencrm",4), ("case-marketing",57),
                       ("case-leave",4), ("case-snooplens",5), ("case-coins",2),
                       ("case-nexus",3), ("case-smart-tv",2), ("case-aquaworld",3), ("case-webhooks",2),
                       ("case-blog",1), ("case-tiger-floor",5),
                       ("case-ootd",7), ("case-cloudbar",18), ("case-tiny-world",4), ("case-marine-guardian",5), ("case-meshy-3d",3), ("case-health-research",4), ("case-tiger-booking",7),
                       ("case-search",18), ("case-arena",23), ("case-media",2), ("case-graphics",6), ("case-lychee",3), ("case-lychee-orders",3), ("case-sql-lab",2),
                       ("case-storytelling",5), ("case-iot",5), ("case-qoder",5), ("case-antigravity-theme",5), ("case-claude-lofi",2), ("case-intern-film",17), ("case-tiger-film",2), ("case-tiger-line",6), ("journey-credentials",13)]:
        page.goto(url + "#" + key, wait_until="domcontentloaded")
        entry = page.locator("#" + key)
        if count > 1 and key not in {"journey-credentials", "case-intern-film"}:
            entry.locator(".gallery-selector button").last.click()
            expect(entry.locator(".shot-frame:visible")).to_have_count(1)
        opener = entry.locator("[data-cert]:visible").first
        opener.click()
        viewer = page.locator("#evidenceViewer")
        expect(viewer).to_be_visible()
        thumbs = viewer.locator(".viewer-strip button")
        expect(thumbs).to_have_count(count)
        for i in range(count):
            if count > 1:
                thumbs.nth(i).click()
            viewer.locator("img#evidenceImage").evaluate("image => image.decode()")
            expect(viewer.locator(".viewer-position")).to_have_text(f"{i+1} / {count}")
        if count > 1:
            page.keyboard.press("ArrowRight")
            expect(viewer.locator(".viewer-position")).to_have_text(f"1 / {count}")
        page.keyboard.press("Escape")
        expect(opener).to_be_focused()
    page.goto(url + "#case-tiger")
    page.locator('#case-tiger a[href="#case-tiger-line"]').click()
    line_shots = page.locator("#case-tiger-line .gallery-slides .shot-frame")
    expect(line_shots.first).to_have_attribute("href", "assets/projects/work-samples/line-rich-chat.jpg")
    expect(line_shots.nth(1)).to_have_attribute("href", "assets/projects/work-samples/line-rich-menu.jpg")
    page.locator('[data-tm-lang="en"]').click()
    page.locator('[data-tm-ask="booking"]').click()
    expect(page.locator('[data-tm-log]')).to_contain_text("VIP booking")
    page.locator('[data-tm-ask="hours"]').click()
    expect(page.locator('[data-tm-log]')).to_contain_text("17:00")
    page.close()


def check_design_guides(browser, url):
    page = browser.new_page(viewport={"width": 390, "height": 844}, locale="th-TH")
    page.goto(url + "#case-refuss")
    cases = page.locator("article.case-page").evaluate_all("pages => pages.map(p => p.id)")
    projects = {project: project for project in cases}
    projects.update({"case-data-ingestion":"case-mustherd", "case-brand-affinity":"case-mustherd",
                     "case-lead-handoff":"case-dencrm", "case-workspace":"case-workspace", "case-ai-chat":"case-ai-chat"})
    for entry, project in projects.items():
        nav = page.locator(f'#{entry} nav.design-links[data-design-project="{project}"]')
        expect(nav).to_have_count(1)
        expected = [f"assets/projects/system-design/index.html?project={project}&view={view}"
                    for view in ("requirements", "flow", "architecture", "design", "dictionary")]
        assert nav.locator("a").evaluate_all("links => links.map(a => a.getAttribute('href'))") == expected
    refuss = page.locator("#case-refuss")
    frames = refuss.locator(".gallery-slides a")
    expected = ["refuss-dec-trend.jpg", "refuss-latest-crawl.jpg", "refuss-latest-issues.jpg", "refuss-latest-overview.jpg"]
    images = frames.locator("img").evaluate_all("images => images.map(im => im.getAttribute('src'))")
    assert images == ["assets/projects/system-design/images/" + name for name in expected]
    expect(page.locator('a.project-item[href="#case-refuss"] img')).to_have_attribute("src", images[0])
    for i, src in enumerate(images):
        refuss.locator(".gallery-selector button").nth(i).click()
        active = refuss.locator(".shot-frame:visible img")
        expect(active).to_have_attribute("src", src)
        assert active.evaluate("async image => { await image.decode(); return image.naturalWidth > 0; }")
    refuss.locator(".shot-frame:visible").click()
    expect(page.locator("#evidenceViewer .viewer-strip button")).to_have_count(4)
    page.keyboard.press("Escape")
    refuss.locator('nav.design-links a[href$="view=dictionary"]').click()
    expect(page.locator("#sections a[aria-current]")).to_contain_text("พจนานุกรมข้อมูล")
    expect(page.locator("#project")).to_have_value("case-refuss")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for proj, view, heading in [("case-search", "requirements", "ข้อกำหนดระบบ"),
                                ("case-ai-chat", "design", "ออกแบบโค้ดและ AI"),
                                ("case-snooplens", "architecture", "สถาปัตยกรรม"),
                                ("case-antigravity-theme", "design", "ออกแบบโค้ดและ AI"),
                                ("case-claude-lofi", "architecture", "สถาปัตยกรรม"),
                                ("case-marine-guardian", "architecture", "สถาปัตยกรรม"),
                                ("case-qoder", "requirements", "ข้อกำหนดระบบ")]:
        page.goto(url + f"assets/projects/system-design/index.html?project={proj}&view={view}")
        expect(page.locator("#sections a[aria-current]")).to_contain_text(heading)
        expect(page.locator("#view .spec-card").first).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (proj, view)
    page.goto(url + "assets/projects/system-design/index.html?project=case-refuss&view=dictionary")
    page.locator("#back").click()
    expect(page.locator("#case-refuss h1")).to_be_visible()
    page.close()


def check_mustherd_diagrams(browser, url):
    page = browser.new_page(viewport={"width": 390, "height": 840})
    page.goto(url + "#case-mustherd-diagrams")
    diagram = page.locator("#case-mustherd-diagrams")
    expect(diagram.locator("h2")).to_be_in_viewport()
    expect(diagram.locator("#mh-tab-campaign")).to_be_checked()
    views = [
        ("campaign", "From sign-in to campaign results", "จากการเข้าสู่ระบบสู่ผลแคมเปญ"),
        ("roles", "Who can do what", "แต่ละบทบาทใช้งานอะไรได้บ้าง"),
        ("data", "From source data to reporting", "จากแหล่งข้อมูลสู่รายงาน"),
    ]
    for lang in ("en", "th"):
        page.locator(f'[data-lang="{lang}"]').click()
        for mode, english, thai in views:
            diagram.locator(f'label[for="mh-tab-{mode}"]').click()
            expect(diagram.locator(f"#mh-tab-{mode}")).to_be_checked()
            expect(diagram.locator(".mh-panel:visible")).to_have_count(1)
            panel = diagram.locator(f"#mh-panel-{mode}")
            expect(panel.locator(f"h3 .{lang}")).to_be_visible()
            expect(panel.locator(f"h3 .{lang}")).to_have_text(english if lang == "en" else thai)
            assert panel.locator("h4:visible").count() >= 3
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.close()


def check_mobile(browser, url):
    page = browser.new_page(viewport={"width": 320, "height": 780}, locale="th-TH", is_mobile=True, has_touch=True)
    page.goto(url + "#case-dencrm", wait_until="domcontentloaded")
    expect(page.locator("html")).to_have_attribute("lang","th")
    expect(page.locator("#case-dencrm .case-intro")).to_contain_text("ฝ่ายขาย")
    expect(page.locator("#case-dencrm .shot-frame:visible img")).to_be_in_viewport()
    expect(page.locator("#case-dencrm .deep-body")).to_be_hidden()
    page.locator("#case-dencrm .gallery-selector button").first.tap()
    page.locator("#case-dencrm .shot-frame:visible").tap()
    expect(page.locator("#evidenceCaption")).to_contain_text("เข้าสู่ระบบ")
    page.locator("[data-close]").tap()
    page.locator('[data-lang="en"]').tap()
    page.reload()
    expect(page.locator("html")).to_have_attribute("lang","en")
    for target in ("directory","work","projects","university","stack","case-antigravity-theme","case-claude-lofi","case-marine-guardian","case-qoder","case-thaiwatsadu","case-mustherd-screens","case-sql-lab","case-dencrm","case-marketing","case-tiger-line","case-search","case-one-life","profile","services","contact"):
        page.goto(url+"#"+target,wait_until="domcontentloaded")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), target
    page.goto(url + "#stack", wait_until="networkidle")
    stack_imgs = page.locator("#stack .stack-showcase img")
    assert stack_imgs.count() >= 100
    assert stack_imgs.evaluate_all("async imgs => (await Promise.all(imgs.map(async im => { im.loading = 'eager'; if (!im.complete) await new Promise((res, rej) => { im.onload = res; im.onerror = rej; }); return im.naturalWidth > 0; }))).every(Boolean)")
    page.goto(url + "#case-qoder", wait_until="domcontentloaded")
    expect(page.locator("#case-qoder .project-kind")).to_be_visible()
    page.close()
    plain = browser.new_page(java_script_enabled=False)
    plain.goto(url + "#case-dencrm", wait_until="domcontentloaded")
    plain.locator("#case-dencrm .shot-frame").first.focus()
    plain.keyboard.press("Enter")
    expect(plain).to_have_url(re.compile(r"/dencrm-public.webp$"))
    plain.close()


def check_mission_control_and_motion(browser, url):
    viewports = [
        ("desktop", 1440, 900, False),
        ("ipad-landscape", 1024, 768, False),
        ("ipad-portrait", 768, 1024, False),
        ("mobile-390", 390, 844, True),
        ("mobile-320", 320, 780, True),
    ]
    routes = (
        "#cover",
        "#directory",
        "#stack",
        "#case-marine-guardian",
        "#case-mustherd",
        "#profile",
        "#contact",
    )

    page = browser.new_page(viewport={"width": 1440, "height": 900}, locale="th-TH", reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    hero_resp = page.request.get(url + "assets/hero/hero-mission.webp")
    assert hero_resp.status == 200 and hero_resp.body()[8:12] == b"WEBP", hero_resp.status
    for removed in ("hero-orbital.webp", "hero-aerospace.webp"):
        removed_resp = page.request.get(url + f"assets/hero/{removed}")
        assert removed_resp.status == 404, (removed, removed_resp.status)

    page.goto(url, wait_until="domcontentloaded")
    expect(page.locator("#themeDock")).to_have_count(0)
    expect(page.locator('meta[name="theme-color"]')).to_have_attribute("content", "#06131B")
    assert not page.evaluate("document.documentElement.hasAttribute('data-theme')")
    expect(page.locator("#cover h1")).to_be_visible()

    hero_loaded = page.evaluate(r"""async () => {
        const el = document.querySelector('#cover.splash');
        if (!el) return { ok: false, reason: 'missing-cover' };
        const bg = [
            getComputedStyle(el).backgroundImage,
            getComputedStyle(el, '::before').backgroundImage,
            getComputedStyle(el, '::after').backgroundImage,
        ].join(' ');
        const match = bg.match(/url\(["']?([^"')]*hero-mission\.webp[^"')]*)["']?\)/i);
        if (!match) return { ok: false, reason: 'missing-mission-hero', bg };
        const res = await fetch(match[1]);
        if (res.status !== 200) return { ok: false, status: res.status, url: match[1] };
        const img = new Image();
        img.src = match[1];
        await img.decode();
        return { ok: img.naturalWidth > 0, width: img.naturalWidth, height: img.naturalHeight, url: match[1] };
    }""")
    assert hero_loaded["ok"], hero_loaded
    assert not errors, errors
    page.close()

    for label, width, height, is_mobile in viewports:
        page = browser.new_page(
            viewport={"width": width, "height": height},
            locale="th-TH",
            is_mobile=is_mobile,
            has_touch=is_mobile,
            reduced_motion="reduce",
        )
        vp_errors = []
        page.on("pageerror", lambda e: vp_errors.append(str(e)))

        for route_hash in routes:
            page.goto(url + route_hash, wait_until="domcontentloaded")
            expect(page.locator("#themeDock")).to_have_count(0)
            expect(page.locator('meta[name="theme-color"]')).to_have_attribute("content", "#06131B")
            overflow = page.evaluate("({ sw: document.documentElement.scrollWidth, iw: innerWidth })")
            assert overflow["sw"] <= overflow["iw"], (label, route_hash, overflow)

            if label == "mobile-390" and route_hash in ("#cover", "#directory"):
                for check_lang in ("th", "en"):
                    page.locator(f'[data-lang="{check_lang}"]').click()
                    metrics = page.evaluate("""() => {
                        const links = [...document.querySelectorAll('.site-head nav a')];
                        const langs = document.querySelector('.site-head .langs').getBoundingClientRect();
                        const rects = links.map(a => a.getBoundingClientRect());
                        return {
                            count: rects.length,
                            topSpread: Math.max(...rects.map(r => r.top)) - Math.min(...rects.map(r => r.top)),
                            navRight: Math.max(...rects.map(r => r.right)),
                            langsLeft: langs.left,
                            sw: document.documentElement.scrollWidth,
                            iw: innerWidth,
                        };
                    }""")
                    assert metrics["count"] >= 4 and metrics["topSpread"] < 12, (label, route_hash, check_lang, metrics)
                    assert metrics["navRight"] <= metrics["langsLeft"] - 2, (label, route_hash, check_lang, metrics)
                    assert metrics["sw"] <= metrics["iw"], (label, route_hash, check_lang, metrics)
                page.locator('[data-lang="th"]').click()

        assert not vp_errors, (label, vp_errors)
        page.close()

    # Live bi-directional scroll-down AND scroll-up animation verification
    motion = browser.new_page(
        viewport={"width": 1440, "height": 900},
        locale="th-TH",
        reduced_motion="no-preference",
    )
    motion_errors = []
    motion.on("pageerror", lambda e: motion_errors.append(str(e)))
    motion.goto(url, wait_until="load")
    assert motion.evaluate("document.documentElement.classList.contains('js-motion')"), "missing html.js-motion"
    motion.wait_for_timeout(160)

    def collect_entering_anims():
        return motion.evaluate("""() => [...document.querySelectorAll('.reveal-ready.is-entering')]
            .filter(el => !el.hidden && !el.closest('[hidden]'))
            .flatMap(el =>
                getComputedStyle(el).animationName
                    .split(',')
                    .map(s => s.trim())
                    .filter(s => s && s !== 'none')
            )""")

    max_y = motion.evaluate("Math.max(0, document.documentElement.scrollHeight - window.innerHeight)")
    assert max_y > 900, f"expected scrollable home/directory page, got max_y={max_y}"

    down_steps = list(range(320, max_y, 320)) + [max_y]
    down_anims = set()
    saw_parallax = False
    for y in down_steps:
        motion.evaluate("(pos) => window.scrollTo({ top: pos, behavior: 'instant' })", y)
        motion.wait_for_timeout(110)
        down_anims.update(collect_entering_anims())
        if y <= 700:
            pvals = motion.evaluate("""() => {
                const c = document.getElementById('cover');
                return {
                    p: parseFloat(c?.style.getPropertyValue('--hero-parallax') || '0'),
                    bg: parseFloat(c?.style.getPropertyValue('--hero-bg-y') || '0'),
                };
            }""")
            if pvals["p"] > 0 and pvals["bg"] > 0:
                saw_parallax = True

    assert saw_parallax, "expected --hero-parallax and --hero-bg-y to update on scroll"
    assert "cosmicRevealUp" in down_anims, f"expected cosmicRevealUp on scroll down, got: {down_anims}"
    assert "missionHeaderUp" in down_anims, f"expected missionHeaderUp on scroll down, got: {down_anims}"

    motion.wait_for_timeout(260)
    up_steps = list(range(max_y - 320, 0, -320)) + [0]
    up_anims = set()
    for y in up_steps:
        motion.evaluate("(pos) => window.scrollTo({ top: pos, behavior: 'instant' })", y)
        motion.wait_for_timeout(110)
        up_anims.update(collect_entering_anims())

    assert "cosmicRevealDown" in up_anims, f"expected cosmicRevealDown on scroll up, got: {up_anims}"
    assert "missionHeaderDown" in up_anims, f"expected missionHeaderDown on scroll up, got: {up_anims}"

    motion.evaluate("window.scrollTo({ top: 0, behavior: 'instant' })")
    motion.wait_for_timeout(900)
    stuck = motion.evaluate("""() => {
        const bad = [];
        for (const el of document.querySelectorAll('.reveal-ready')) {
            if (el.hidden || el.closest('[hidden]')) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 && r.height === 0) continue;
            if (r.top < window.innerHeight && r.bottom > 0) {
                const op = parseFloat(getComputedStyle(el).opacity);
                if (op < 0.9) {
                    bad.push({ tag: el.tagName, cls: el.className, id: el.id, opacity: op, top: r.top, bottom: r.bottom });
                }
            }
        }
        return bad;
    }""")
    assert not stuck, f"stuck invisible elements at y=0: {stuck}"
    assert not motion_errors, motion_errors
    motion.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("url", nargs="?")
    args = parser.parse_args()
    with site_url(args.url) as base, sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check_pages(chromium, base)
            check_featured_projects(chromium, base)
            check_galleries(chromium, base)
            check_design_guides(chromium, base)
            check_mustherd_diagrams(chromium, base)
            check_mobile(chromium, base)
            check_mission_control_and_motion(chromium, base)
        finally:
            chromium.close()
    print("Passed project routes, module descriptions, five original film excerpts, galleries, Thai mobile, Mission Control responsive + bi-directional motion and no-JS evidence.")
