"""Evidence helpers for the disposable native running-site edit regression."""

from html.parser import HTMLParser
import json
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler

_HEADINGS = {"h1", "h2", "h3", "h4", "h5", "h6"}


class _GuestPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.headings = []
        self.admin_toolbar = False
        self._current = None
        self._text = []

    def handle_starttag(self, tag, attrs):
        if ("id", "wpadminbar") in attrs:
            self.admin_toolbar = True
        if tag in _HEADINGS:
            self._current = tag
            self._text = []

    def handle_data(self, data):
        if self._current:
            self._text.append(data)

    def handle_endtag(self, tag):
        if self._current and tag == self._current:
            self.headings.append(" ".join("".join(self._text).split()))
            self._current = None


def has_guest_heading(markup, heading):
    page = _GuestPage()
    page.feed(markup)
    page.close()
    if page.admin_toolbar:
        raise AssertionError("An administrator toolbar was visible in the guest WordPress preview")
    return heading in page.headings


def same_loopback_origin(before, after):
    def origin(address):
        try:
            url = urlsplit(address)
            if (url.scheme == "http" and url.hostname in {"127.0.0.1", "localhost"}
                    and url.port and url.username is None and url.password is None):
                return url.hostname, url.port
        except ValueError:
            pass
        return None

    initial = origin(before)
    return initial is not None and initial == origin(after)


class LoopbackRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not same_loopback_origin(req.full_url, newurl):
            raise AssertionError("The guest response tried to leave the original preview address")
        return super().redirect_request(req, fp, code, msg, headers, newurl)



def saved_heading_revision(path, baseline, heading):
    def includes(nodes):
        return any((node.get("type") == "heading" and node.get("props", {}).get("text") == heading)
                   or includes(node.get("children") or []) for node in nodes)

    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return None
    revision = doc.get("revision")
    if isinstance(revision, int) and revision > baseline:
        if any(p.get("id") == "home" and includes(p.get("nodes") or []) for p in doc.get("pages") or []):
            return revision
    return None
