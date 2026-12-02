"""Compose reviewed portfolio fragments into the public HTML using the Python standard library."""
import argparse
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FRAGMENTS = ROOT / 'components/portfolio'
SCOPES = {'head', 'case-mustherd', 'case-marketing', 'case-search'}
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
        elif tag == 'article':
            scope = attributes.get('id')
        start = self.position()
        record = [tag, attributes, start, start + len(self.get_starttag_text())]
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
    return source


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.output.resolve() == (ROOT / 'index.html').resolve():
        parser.error('Write to a separate output file to preserve the checked-in public source.')
    content = render((ROOT / 'index.html').read_text())
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(content)
