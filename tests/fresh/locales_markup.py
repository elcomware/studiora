"""Verify rendered language navigation, ignoring CSS and SEO head links."""

from html.parser import HTMLParser
from pathlib import Path
import sys


class LanguageMarkup(HTMLParser):
    def __init__(self):
        super().__init__()
        self.document_language = ""
        self.switchers = 0
        self.inside_switcher = False
        self.links = {}
        self.alternates = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html":
            self.document_language = attrs.get("lang", "")
        if tag == "link" and "alternate" in attrs.get("rel", "").split():
            language = attrs.get("hreflang", "").split("-", 1)[0]
            if language:
                assert language not in self.alternates, attrs
                self.alternates[language] = attrs.get("href", "")
        if tag == "nav" and "studiora-language-switcher" in attrs.get("class", "").split():
            assert attrs.get("aria-label") == "Choose site language", attrs
            self.switchers += 1
            self.inside_switcher = True
        elif tag == "a" and self.inside_switcher:
            href = attrs.get("href", "")
            assert href and href not in self.links, attrs
            self.links[href] = attrs.get("aria-current") == "page"

    def handle_endtag(self, tag):
        if tag == "nav":
            self.inside_switcher = False


def check(document, language, current, alternate):
    markup = LanguageMarkup()
    markup.feed(Path(document).read_text(encoding="utf-8"))
    assert markup.document_language.split("-", 1)[0] == language, markup.document_language
    assert markup.switchers == 1, f"expected one switcher, got {markup.switchers}"
    assert markup.links == {current: True, alternate: False}, markup.links


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "--alternate":
        markup = LanguageMarkup()
        markup.feed(Path(sys.argv[3]).read_text(encoding="utf-8"))
        print(markup.alternates[sys.argv[2]])
    else:
        english_url, french_url, english_page, french_page = sys.argv[1:]
        check(english_page, "en", english_url, french_url)
        check(french_page, "fr", french_url, english_url)
