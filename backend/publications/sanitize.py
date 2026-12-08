from html import escape
from html.parser import HTMLParser
import re

ALLOWED_TAGS = {
    'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's',
    'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'span', 'mark',
}
VOID_TAGS = {'br'}
SKIP_CONTENT_TAGS = {'script', 'style', 'iframe', 'object', 'embed'}
STYLE_TAGS = {'span', 'mark', 'p', 'h2', 'h3'}

COLOR_VALUE_RE = re.compile(
    r'^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\s*\)|[a-zA-Z]{3,20})$'
)
FONT_FAMILY_RE = re.compile(r'^[a-zA-Z0-9,\s"\'-]{1,80}$')
TEXT_ALIGN_VALUES = {'left', 'center', 'right', 'justify'}


def _sanitize_style(style_raw: str) -> str:
    lowered = style_raw.lower()
    if 'url(' in lowered or 'expression(' in lowered or 'javascript:' in lowered:
        return ''
    safe_declarations = []
    for declaration in style_raw.split(';'):
        if ':' not in declaration:
            continue
        prop, val = declaration.split(':', 1)
        prop = prop.strip().lower()
        val = val.strip()
        if not val:
            continue
        if prop in ('color', 'background-color') and COLOR_VALUE_RE.match(val):
            safe_declarations.append(f'{prop}: {val}')
        elif prop == 'font-family' and FONT_FAMILY_RE.match(val):
            safe_declarations.append(f'{prop}: {val}')
        elif prop == 'text-align' and val.lower() in TEXT_ALIGN_VALUES:
            safe_declarations.append(f'{prop}: {val.lower()}')
    return '; '.join(safe_declarations)


def _is_safe_href(href: str) -> bool:
    stripped = href.strip()
    lowered = stripped.lower()
    return lowered.startswith(('http://', 'https://', 'mailto:'))


class _PublicationHTMLSanitizer(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.chunks = []
        self.skip_depth = 0
        self.open_tags = []

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in SKIP_CONTENT_TAGS:
            self.skip_depth += 1
            return
        if self.skip_depth > 0 or tag not in ALLOWED_TAGS:
            return

        attrs_dict = dict((k.lower(), v or '') for k, v in attrs)
        safe_attrs = []

        if tag == 'a':
            href = attrs_dict.get('href', '').strip()
            if _is_safe_href(href):
                safe_attrs.append(('href', href))
                safe_attrs.append(('target', '_blank'))
                safe_attrs.append(('rel', 'noopener noreferrer'))
        elif tag in STYLE_TAGS and 'style' in attrs_dict:
            clean_style = _sanitize_style(attrs_dict['style'])
            if clean_style:
                safe_attrs.append(('style', clean_style))

        attr_str = ''.join(f' {k}="{escape(v, quote=True)}"' for k, v in safe_attrs)
        self.chunks.append(f'<{tag}{attr_str}>')
        if tag not in VOID_TAGS:
            self.open_tags.append(tag)

    def handle_startendtag(self, tag, attrs):
        tag = tag.lower()
        if self.skip_depth > 0:
            return
        if tag in VOID_TAGS:
            self.chunks.append(f'<{tag}>')

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in SKIP_CONTENT_TAGS:
            if self.skip_depth > 0:
                self.skip_depth -= 1
            return
        if self.skip_depth > 0 or tag not in ALLOWED_TAGS or tag in VOID_TAGS:
            return
        if tag in self.open_tags:
            while self.open_tags:
                top = self.open_tags.pop()
                self.chunks.append(f'</{top}>')
                if top == tag:
                    break

    def handle_data(self, data):
        if self.skip_depth == 0:
            self.chunks.append(escape(data, quote=False))

    def handle_entityref(self, name):
        if self.skip_depth == 0:
            self.chunks.append(f'&{name};')

    def handle_charref(self, name):
        if self.skip_depth == 0:
            self.chunks.append(f'&#{name};')

    def get_html(self) -> str:
        while self.open_tags:
            self.chunks.append(f'</{self.open_tags.pop()}>')
        return ''.join(self.chunks)


HTML_TAG_HINT_RE = re.compile(
    r'<\s*/?\s*(p|br|strong|b|em|i|u|s|h[1-6]|ul|ol|li|blockquote|a|span|mark|div|script|style|iframe|img)\b',
    re.IGNORECASE,
)


def sanitize_publication_html(value: str) -> str:
    if not isinstance(value, str) or not value:
        return value
    if not HTML_TAG_HINT_RE.search(value):
        return value
    parser = _PublicationHTMLSanitizer()
    parser.feed(value)
    parser.close()
    return parser.get_html()
