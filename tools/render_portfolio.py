"""Compose reviewed portfolio fragments into the public HTML using the Python standard library."""
import argparse
from html import escape
import re
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FRAGMENTS = ROOT / 'components/portfolio'
SCOPES = {'head', 'cover', 'directory', 'journey-timeline', 'case-blog', 'case-intern-film',
          'case-mustherd', 'case-marketing', 'case-search'}
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())


class Elements(HTMLParser):
    """Locate original markup without serializing or rewriting any untouched HTML."""
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.line_offsets = [0]
        for line in source.splitlines(keepends=True):
            self.line_offsets.append(self.line_offsets[-1] + len(line))
        self.stack = []
        self.elements = []
        self.by_scope = {scope: [] for scope in SCOPES}
        self.feed(source)
        self.close()

    def position(self):
        line, column = self.getpos()
        return self.line_offsets[line - 1] + column

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        scope = self.stack[-1][0] if self.stack else None
        if tag == 'head':
            scope = 'head'
        elif tag == 'article' or (tag == 'section' and attributes.get('id') in SCOPES):
            scope = attributes.get('id')
        start = self.position()
        record = [tag, attributes, start, start + len(self.get_starttag_text())]
        self.elements.append(record)
        if scope in self.by_scope:
            self.by_scope[scope].append(record)
        if tag not in VOID:
            self.stack.append((scope, record))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            record = self.stack[i][1]
            if record[0] == tag:
                record[3] = self.source.index('>', self.position()) + 1
                del self.stack[i:]
                return

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)


DESIGN_PATH = "assets/projects/system-design/"
ENGINEERING_NOTES = {
    "case-data-ingestion": "case-mustherd",
    "case-brand-affinity": "case-mustherd",
    "case-lead-handoff": "case-dencrm",
}
REFUSS_SCREENS = [
    ("refuss-dec-trend.jpg", "Daily Trend in Google Sheets tracks referring domains, domain rating and keyword positions by snapshot date.", "Daily Trend ใน Google Sheets แสดงโดเมนที่ลิงก์เข้า Domain Rating และอันดับคีย์เวิร์ดตามวันที่บันทึก"),
    ("refuss-latest-crawl.jpg", "Latest Crawl records the crawl date, site health score, and counts of errors, warnings and notices.", "Latest Crawl แสดงวันที่ตรวจเว็บ คะแนนสุขภาพเว็บไซต์ และจำนวนข้อผิดพลาด คำเตือน และข้อสังเกต"),
    ("refuss-latest-issues.jpg", "Latest Issues groups findings by severity and shows the affected URLs and changes from the previous crawl.", "Latest Issues แยกปัญหาตามความรุนแรง พร้อมจำนวน URL ที่ได้รับผลและการเปลี่ยนแปลงจากรอบก่อน"),
    ("refuss-latest-overview.jpg", "Latest Overview puts the latest domain, search and crawl indicators on one reporting row.", "Latest Overview รวมตัวชี้วัดโดเมน ผลค้นหา และการตรวจเว็บไซต์ล่าสุดไว้ในรายงานแถวเดียว"),
]


def bilingual(english, thai):
    return f'<span class="en" lang="en">{escape(english)}</span><span class="th" lang="th">{escape(thai)}</span>'


def screenshot_frame(src, english, thai):
    if not src.startswith('assets/'):
        raise ValueError(f'Expected a portfolio asset: {src}')
    src = escape(src, quote=True)
    return (f'<a class="shot-frame" data-cert="{src}" href="{src}">'
            f'<img loading="lazy" src="{src}" alt="{escape(english, quote=True)}">'
            f'<span>{bilingual(english, thai)}</span></a>')


def project_links(project, title=("System design", "เอกสารระบบ")):
    options = [("requirements", "Requirements", "ข้อกำหนดระบบ"),
               ("flow", "Workflow", "ขั้นตอนการทำงาน"),
               ("architecture", "Architecture", "สถาปัตยกรรม"),
               ("design", "Code & AI design", "ออกแบบโค้ดและ AI"),
               ("dictionary", "Data dictionary", "พจนานุกรมข้อมูล")]
    links = []
    for view, english, thai in options:
        url = f'{DESIGN_PATH}index.html?project={project}&amp;view={view}'
        links.append(f'<a href="{url}">{bilingual(english, thai)}</a>')
    return (f'<nav class="design-links" aria-label="{escape(title[0], quote=True)} / {escape(title[1], quote=True)}" '
            f'data-design-project="{project}"><strong>{bilingual(*title)}</strong>'
            f'<div>{"".join(links)}</div></nav>')


def refuss_gallery():
    frames = [screenshot_frame(DESIGN_PATH + 'images/' + name, english, thai)
              for name, english, thai in REFUSS_SCREENS]
    return '<div class="case-media refuss-sheets"><div class="gallery-slides">' + ''.join(frames) + '</div></div>'


def marketing_chart_report(report):
    anchor = 'case-marketing-' + report['key'] + '-charts'
    jumps = []
    sections = []
    for section in report['sections']:
        section_id = anchor + '-' + section['key']
        heading = bilingual(*section['title'])
        jumps.append(f'<a href="#{section_id}">{heading}</a>')
        figures = []
        for chart in section['figures']:
            src = 'assets/projects/marketing-live/hartbeat/' + escape(chart['file'], quote=True)
            width, height = chart['size']
            english, thai = chart['caption']
            figures.append(
                f'<figure><a href="{src}" data-cert="{src}" '
                f'data-caption-en="{escape(english, quote=True)}" data-caption-th="{escape(thai, quote=True)}">'
                f'<img loading="lazy" decoding="async" width="{width}" height="{height}" '
                f'src="{src}" alt="{escape(chart["title"][0], quote=True)}"></a>'
                f'<figcaption><strong>{bilingual(*chart["title"])}</strong>'
                f'<p>{bilingual(english, thai)}</p></figcaption></figure>')
        sections.append(f'<section id="{section_id}" data-case-section><h3>{heading}</h3>'
                        f'<div class="report-figures">{"".join(figures)}</div></section>')
    return (f'<section class="chart-report" id="{anchor}" data-case-section data-evidence-group>'
            f'<h2>{bilingual(*report["title"])}</h2><p>{bilingual(*report["intro"])}</p>'
            f'<nav aria-label="Report sections / หัวข้อรายงาน">{"".join(jumps)}</nav>'
            + ''.join(sections) + '<span class="web-link">' + bilingual('Internal staff report (access restricted)', 'รายงานภายในองค์กร (จำกัดสิทธิ์พนักงาน)')
            + '</span></section>')


def add_design_links(source, registry):
    tree = Elements(source)
    projects = {record["id"] for record in registry}
    if len(projects) != len(registry) or not all(re.fullmatch(r"case-[a-z0-9-]+", p) for p in projects):
        raise ValueError("Design registry contains an invalid or duplicate project ID")

    def find(tag=None, cls=None, parent=None, **attributes):
        return [r for r in tree.elements if (not parent or parent[2] < r[2] < parent[3])
                and (not tag or r[0] == tag) and (not cls or cls in r[1].get("class", "").split())
                and all(r[1].get(key) == value for key, value in attributes.items())]

    def one(tag=None, cls=None, parent=None, **attributes):
        records = find(tag, cls, parent, **attributes)
        if len(records) != 1:
            raise ValueError(f"Expected one design entry anchor for {tag}, {cls}, {attributes}. Found {len(records)}")
        return records[0]

    edits = []

    def after(record, value):
        edits.append((record[3], record[3], value))

    def inside(record, value):
        closing = source.rfind("</" + record[0], record[2], record[3])
        if closing < record[2]:
            raise ValueError("Expected an element closing tag")
        edits.append((closing, closing, value))

    def replace(record, value):
        edits.append((record[2], record[3], value))

    case_pages = {record[1]["id"]: record for record in find("article", "case-page")}
    galleries = json.loads((FRAGMENTS / 'gallery-flows.json').read_text())
    for project, steps in galleries['projects'].items():
        gallery = one("div", "gallery-slides", case_pages[project])
        existing = {Path(attrs['href']).name: source[start:end]
                    for _, attrs, start, end in find("a", "shot-frame", gallery)}
        frames = [screenshot_frame(*galleries['screens'][step]) if step in galleries['screens']
                  else existing[step] for step in steps]
        if not frames or len(set(steps)) != len(steps):
            raise ValueError(f'Empty or repeated gallery step for {project}')
        replace(gallery, '<div class="gallery-slides">\n' + '\n'.join(frames) + '\n</div>')
        chapters = galleries.get('chapters', {}).get(project, [])
        if chapters:
            links = []
            for step, english, thai in chapters:
                index = steps.index(step)
                links.append(f'<button type="button" data-gallery-index="{index}">{bilingual(english, thai)}</button>')
            after(gallery, '<div class="gallery-chapters" role="group" aria-label="Gallery sections / เลือกหัวข้อ">'
                  + ''.join(links) + '</div>')
    arena = case_pages["case-arena"]
    after(one("a", "module-link", arena), '<span class="web-link">'
          + bilingual("Internal staff referral campaign flow", "โฟลว์แคมเปญลิงก์แนะนำภายในองค์กร")
          + '</span>')
    marketing_card = one("a", "project-item", href="#case-marketing")
    replace(one("img", parent=marketing_card),
            '<img loading="lazy" src="assets/projects/marketing-live/hartbeat/page-weekly-trends.webp" alt="Weekly audience trends">')
    marketing_tech = one("section", "architecture", case_pages["case-marketing"])
    replace(one("p", "source-line", marketing_tech), '<p class="source-line">' + bilingual(
        'Sanitized screens from the internal marketing platform. Routes and tools verified against the Django codebase.',
        'ภาพหน้าจอที่เซนเซอร์ข้อมูลอ่อนไหวจากระบบการตลาดภายใน ตรวจสอบเส้นทางและเครื่องมือเทียบกับโค้ด Django ของระบบ') + '</p>')
    required = {*case_pages, "case-workspace", "case-ai-chat"}
    if not required <= projects:
        raise ValueError(f"Missing documentation for public cases: {sorted(required - projects)}")
    for project, page in case_pages.items():
        after(one("div", "case-hero", page), project_links(project))
    for alias, project in ENGINEERING_NOTES.items():
        note = one("article", id=alias)
        after(one("h1", parent=note), project_links(project))
    workspace = one("section", parent=case_pages["case-leave"], id="case-workspace")
    inside(workspace, project_links("case-workspace", ("Workspace documentation", "เอกสารระบบ Workspace")))

    modules = one("section", parent=case_pages["case-marketing"], id="case-marketing-modules")
    reports = json.loads((FRAGMENTS / 'marketing-charts.json').read_text())
    chart_links = ''.join(f'<a href="#case-marketing-{report["key"]}-charts">{bilingual(*report["title"])}</a>'
                          for report in reports)
    after(one("a", "module-link", case_pages["case-marketing"]), '<nav class="chart-jumps" '
          'aria-label="Hartbeat analytics / กราฟฮาร์ทบีท">' + chart_links + '</nav>')
    after(modules, ''.join(marketing_chart_report(report) for report in reports))
    ai_headings = [r for r in find("dt", parent=modules) if "Staff AI workspace" in source[r[2]:r[3]]]
    if len(ai_headings) != 1:
        raise ValueError("Expected the existing staff AI workspace module in Marketing")
    definitions = [r for r in find("dd", parent=modules) if r[2] >= ai_headings[0][3]]
    if not definitions:
        raise ValueError("Expected the staff AI workspace description")
    inside(definitions[0], '<div id="case-ai-chat" data-case-section>' +
           project_links("case-ai-chat", ("AI Chat documentation", "เอกสารระบบ AI Chat")) + '</div>')

    refuss = case_pages["case-refuss"]
    replace(one("div", "workflow-hero", refuss), refuss_gallery())
    card = one("a", "project-item", href="#case-refuss")
    name, english, _ = REFUSS_SCREENS[0]
    replace(one("div", "workflow-cover", card), f'<img loading="lazy" src="{DESIGN_PATH}images/{name}" alt="{escape(english, quote=True)}">')
    inside(one("head"), f'<link rel="stylesheet" href="{DESIGN_PATH}links.css">\n')

    for start, end, html in sorted(edits, reverse=True):
        source = source[:start] + html + source[end:]
    return source


ASSET_CODE_RE = re.compile(r'((?:href|src)=")(assets/[^"?#]+\.(?:css|js))(")')


def version_assets(source):
    digests = {}

    def stamp(match):
        prefix, rel_path, suffix = match.groups()
        if rel_path not in digests:
            asset_file = ROOT / rel_path
            if not asset_file.is_file():
                raise FileNotFoundError(f'Cannot fingerprint missing asset: {rel_path}')
            digests[rel_path] = sha256(asset_file.read_bytes()).hexdigest()[:8]
        return f'{prefix}{rel_path}?v={digests[rel_path]}{suffix}'

    return ASSET_CODE_RE.sub(stamp, source)


def render(source):
    tree = Elements(source)
    edits = []
    for slot in json.loads((FRAGMENTS / 'slots.json').read_text()):
        selector = slot['element']
        matches = []
        for tag, attrs, start, end in tree.by_scope[slot['scope']]:
            if tag != selector['tag'] or any(attrs.get(key) != val for key, val in selector.items() if key != 'tag'):
                continue
            if sha256(source[start:end].encode()).hexdigest() == slot['sha256']:
                matches.append((start, end))
        if len(matches) != 1:
            raise ValueError(f"{slot['scope']}: expected one unchanged source element for {slot['name']}, found {len(matches)}")
        start, end = matches[0]
        mode = slot['mode']
        if mode == 'after':
            start = end
        elif mode == 'before':
            end = start
        elif mode == 'remove':
            line_start = source.rfind('\n', 0, start) + 1
            if source[line_start:start].strip() or source[end:end + 1] != '\n':
                raise ValueError('Expected a standalone element for removal')
            start, end = line_start, end + 1
        elif mode != 'replace':
            raise ValueError(f'Unexpected fragment operation: {mode}')
        value = '' if mode == 'remove' else (FRAGMENTS / (slot['name'] + '.html')).read_text()
        edits.append((start, end, value))
    previous = len(source)
    for start, end, value in sorted(edits, reverse=True):
        if end > previous:
            raise ValueError('Overlapping portfolio fragments')
        source = source[:start] + value + source[end:]
        previous = start
    registry = json.loads((ROOT / DESIGN_PATH / "index.json").read_text())
    return version_assets(add_design_links(source, registry))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.output.resolve() == (ROOT / 'index.html').resolve():
        parser.error('Write to a separate output file to preserve the checked-in public source.')
    content = render((ROOT / 'index.html').read_text())
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(content)
