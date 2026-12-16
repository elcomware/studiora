"""Second leg of an uninterrupted scripted native M1 journey.

Call only after the same unseeded Wails process has created the chosen
starter in the exact disposable folder and typed the expected home text.
No project seed, fake HTTP bridge, exporter shortcut, or paid purchases.
"""

import json
import socket
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, build_opener
from xml.etree import ElementTree
from zipfile import ZipFile

import pyatspi

from close_smoke import click_at_visible_bounds, focus_x_window, send
from smoke import BUTTONS, click, edit_running_site, guest_heading_at, live_address, visible, wait
from live_edit_probe import LoopbackRedirect, same_loopback_origin


PAGE_NAME = "Visit the workshop"
PAGE_SLUG = "visit-the-workshop"
REFRESHED_HOME = "Native workshop copy refreshed without restarting"
TABS = {"page tab", "tab", "push button", "button"}
MENU_ACTIONS = BUTTONS | {"combo box"}
OPTIONS = {"menu item", "list item", "option", "radio button"}


def eventually(predicate, label, seconds=18):
    stop = time.monotonic() + seconds
    while time.monotonic() < stop:
        if predicate():
            return
        time.sleep(0.2)
    raise AssertionError(f"Timed out waiting for {label}")


def click_tab(pid, name):
    click_at_visible_bounds(pid, name, TABS)


def pages_command(pid, title):
    def on_pages(node):
        if node.name != title or node.getRoleName() not in BUTTONS or not visible(node):
            return False
        parent = node.parent
        while parent is not None:
            if parent.getRoleName() in {"tool bar", "toolbar", "page tab panel", "section"} and parent.name == "Pages":
                return True
            parent = parent.parent
        return False

    command = wait(on_pages, f"{title} in the real Pages ribbon", timeout=14)
    focus_x_window(pid)
    if not command.queryComponent().grabFocus():
        raise AssertionError(f"Cannot focus {title} in the Pages ribbon")
    send("key", "--clearmodifiers", "Return")


def choose(pid, label, option, index):
    click_at_visible_bounds(pid, label, {"combo box"})
    try:
        choice = wait(lambda n: n.name == option and n.getRoleName() in OPTIONS and visible(n),
                      f"{option} option in {label}", timeout=3)
    except AssertionError:
        # The GTK combo can hide its native options from AT-SPI. Move using
        # real keys from the known first choice. Callers verify disk state.
        send("key", "--clearmodifiers", "Home", *(["Down"] * index), "Return")
        return
    action = choice.queryAction()
    for i in range(action.nActions):
        if action.getName(i).lower() in {"click", "press", "activate", "jump", "select"} and action.doAction(i):
            return
    raise AssertionError(f"No native action for {option} in {label}")


def authored_design(project):
    return json.loads((project / "design/site.json").read_text())


def new_page(project):
    return next((p for p in authored_design(project).get("pages", [])
                 if p.get("title") == PAGE_NAME and p.get("slug") == PAGE_SLUG), None)


def about_parent_index(design):
    """Map just the real initial menu's eligible options to its GTK index."""
    published = {p["id"] for p in design.get("pages", []) if p.get("status") == "publish"}

    def items(rows, depth=1):
        for item in rows or []:
            if depth >= 3 or item.get("page") and item.get("page") not in published:
                continue
            yield item
            yield from items(item.get("items"), depth + 1)

    menus = design.get("menus") or []
    matches = [i for i, item in enumerate(items(menus[0].get("items") if menus else []), 1)
               if item.get("label") == "About" and item.get("page") == "about"]
    if len(matches) != 1:
        raise AssertionError("Expected one eligible About item in the first starter menu")
    return matches[0]


def typed_page_and_menu(app, project):
    click_tab(app.pid, "Pages")
    pages_command(app.pid, "Add page")
    name = wait(lambda n: n.name == "Page title" and n.getRoleName() in {"entry", "text"} and visible(n),
                "new page title field", timeout=12)
    focus_x_window(app.pid)
    if not name.queryComponent().grabFocus():
        click_at_visible_bounds(app.pid, "Page title", {"entry", "text"})
    send("type", "--clearmodifiers", "--delay", "25", PAGE_NAME)
    send("key", "--clearmodifiers", "Return")
    wait(lambda n: n.name == PAGE_NAME and visible(n), "new page selected in editor", timeout=15)
    eventually(lambda: new_page(project), "created page saved at the intended slug")
    print("M1 native continuation: a new page was authored through the Pages ribbon.", flush=True)
    click_tab(app.pid, "Pages")
    pages_command(app.pid, "Page settings")
    choose(app.pid, "Status", "Published", 1)
    eventually(lambda: (new_page(project) or {}).get("status") == "publish",
               "new page saved as published before choosing its menu")
    click_tab(app.pid, "Navigation menus")
    choose(app.pid, "Place under", "About", about_parent_index(authored_design(project)))
    click("Add to menu")

    def persisted():
        raw = json.loads((project / "design/site.json").read_text())
        page = next((p for p in raw.get("pages", []) if p.get("title") == PAGE_NAME and p.get("slug") == PAGE_SLUG
                     and p.get("status") == "publish"), None)
        if not page:
            return False
        for menu in raw.get("menus", []):
            for item in menu.get("items", []):
                if (item.get("label") == "About" or item.get("page") == "about") and any(
                    child.get("page") == page["id"] for child in item.get("items", [])):
                    return True
        return False

    eventually(persisted, "published page persisted as a child of About in the authored menu")
    click("Close")
    print("M1 native continuation: new page published and saved in the About submenu.", flush=True)


class NavigationLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            href = dict(attrs).get("href")
            if href:
                self.hrefs.append(href)


def guest_page(url):
    if not same_loopback_origin(url, url):
        raise AssertionError("Unsafe nonlocal diagnostic address")
    with build_opener(LoopbackRedirect()).open(Request(url, headers={
            "Cookie": "playground_auto_login_already_happened=1", "Cache-Control": "no-cache"}), timeout=15) as response:
        result = response.read().decode("utf-8")
        if response.status != 200 or 'id="wpadminbar"' in result:
            raise AssertionError("Expected an actual guest WordPress page")
    return result


def live_guest_and_stop(app, project, expected_home_text):
    click("Home", roles={"push button", "button"})
    wait(lambda n: n.name == expected_home_text and n.getRoleName() == "heading" and visible(n),
         "authored Home selected before live preview", timeout=16)
    click("Live preview")
    startup = wait(lambda n: n.name in {"Open live site", "Download now"} and visible(n),
                   "real preview startup progress/use", timeout=370)
    if startup.name == "Download now":
        click("Download now")
    opened = wait(lambda n: n.name == "Open live site" and visible(n),
                  "native live WordPress actions", timeout=370)
    url = live_address(opened)
    if not url:
        click("File", roles=MENU_ACTIONS)
        click("Live preview")
        url = live_address(wait(live_address, "visible loopback address"))
        click("Back")
    if not url:
        raise AssertionError("No real preview address")
    home = guest_page(url)
    if not guest_heading_at(url, expected_home_text, timeout=15):
        raise AssertionError("The first-run authored home text never reached WordPress")
    links = NavigationLinks()
    links.feed(home)
    for href in links.hrefs:
        linked = urljoin(url, href)
        if urlsplit(linked).netloc == urlsplit(url).netloc and urlsplit(linked).path.rstrip("/").endswith("/" + PAGE_SLUG):
            if PAGE_NAME not in guest_page(linked):
                raise AssertionError("The new WordPress page did not load from its generated menu link")
            break
    else:
        raise AssertionError("The first-run author's new submenu link is missing from live WordPress")
    final_revision = edit_running_site(app, url, project / "design/site.json", expected_home_text, REFRESHED_HOME)
    if not guest_heading_at(url, REFRESHED_HOME, timeout=15):
        raise AssertionError("The changed Home was not served from the original guest address")
    if PAGE_NAME not in guest_page(linked):
        raise AssertionError("The published submenu page stopped resolving after refresh")
    try:
        click("Stop", timeout=5)
    except AssertionError:
        click("Stop live site")
    address = urlsplit(url)

    def stopped():
        try:
            with socket.create_connection((address.hostname, address.port), timeout=1):
                return False
        except ConnectionRefusedError:
            return True

    eventually(stopped, "that exact isolated native preview port stopped")
    print("M1 native continuation: real guest WordPress served the updated Home and new menu page, then stopped.", flush=True)
    return final_revision


def gui_exports(pid, project, expected_home_text):
    # File is a Wails/WebKit combo whose AT-SPI click action may be absent.
    # Use the same real X pointer path already proven on the ribbon.
    click_at_visible_bounds(pid, "File", MENU_ACTIONS)
    # The exact accessible File menu name includes its visible CMS hint.
    click_at_visible_bounds(pid, "Export… Choose a CMS", {"menu item"})
    wait(lambda n: n.name == "Export as…" and visible(n), "native export dialog", timeout=12)
    prefix = project.name
    exports = project / "exports"
    def versioned_output(kind):
        candidates = list(exports.glob(f"{prefix}-{kind}-*.zip"))
        if len(candidates) != 1:
            raise AssertionError(f"Expected one {kind} archive, found {len(candidates)}")
        return candidates[0]

    def verify(kind, members):
        archive = versioned_output(kind)
        with ZipFile(archive) as bundle:
            if bundle.testzip() is not None:
                raise AssertionError(f"{kind} archive failed its integrity check")
            return [bundle.read(name) for name in members]

    for target, accessible_title, output in (
        ("WordPress", "WordPressHome", "wordpress-content"),
        ("Static HTML", "Static HTML", "html-site"),
    ):
        # GTK concatenates the WordPress Home badge and puts the
        # description on a separate accessibility line.
        radio = wait(lambda n: n.getRoleName() == "radio button" and visible(n)
                     and (n.name or "").splitlines()[0:1] == [accessible_title],
                     f"{target} export target", timeout=12)
        if not radio.getState().contains(pyatspi.STATE_CHECKED):
            click_at_visible_bounds(pid, radio.name, {"radio button"})
        wait(lambda n: n.name == "Export" and n.getRoleName() in BUTTONS and visible(n)
             and n.getState().contains(pyatspi.STATE_SENSITIVE), f"{target} compatibility enables export", timeout=20)
        click_at_visible_bounds(pid, "Export", BUTTONS)
        eventually(lambda: len(list(exports.glob(f"{prefix}-{output}-*.zip"))) == 1,
                   f"actual {target} archive persisted after native button click", seconds=35)
        if target == "Static HTML":
            home, page = verify("html-site", [f"{prefix}/index.html", f"{prefix}/{PAGE_SLUG}/index.html"])
            if expected_home_text not in home.decode("utf-8") or PAGE_SLUG not in home.decode("utf-8") or PAGE_NAME not in page.decode("utf-8"):
                raise AssertionError("Static HTML archive lost the authored heading or menu page")
        else:
            verify("wordpress-theme", [f"{prefix}/theme.json", f"{prefix}/style.css"])
            wxr, = verify("wordpress-content", [f"{prefix}-content/content.xml"])
            ns = {"wp": "https://wordpress.org/export/1.2/", "content": "http://purl.org/rss/1.0/modules/content/"}
            items = ElementTree.fromstring(wxr).findall("./channel/item")
            kind = lambda item: item.findtext("wp:post_type", namespaces=ns)
            body = lambda item: item.findtext("content:encoded", default="", namespaces=ns)
            authored = [item for item in items if kind(item) == "page" and item.findtext("title") == PAGE_NAME
                        and item.findtext("wp:post_name", namespaces=ns) == PAGE_SLUG
                        and item.findtext("wp:status", namespaces=ns) == "publish"]
            navigation = [body(item) for item in items if kind(item) == "wp_navigation"]
            if len(authored) != 1 or not any(expected_home_text in body(item) for item in items if kind(item) == "page"):
                raise AssertionError("WordPress portable content lost the published authored pages")
            if not any("wp:navigation-submenu" in blocks and PAGE_SLUG in blocks for blocks in navigation):
                raise AssertionError("WordPress portable content lost the authored submenu")
    click("Close")
    print("M1 native continuation: actual UI archives passed integrity, portable WordPress contents and static linked page.", flush=True)


def continue_m1(app, project: Path, expected_home_text: str):
    typed_page_and_menu(app, project)
    revision = live_guest_and_stop(app, project, expected_home_text)
    gui_exports(app.pid, project, REFRESHED_HOME)
    return revision
