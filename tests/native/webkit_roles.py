"""Read element roles correctly from WebKitGTK releases that number them wrongly.

WebKitGTK 2.50.0 to 2.50.4 left "footer" out of its role list, so every later
role reaches AT-SPI one number too low: a heading arrives as a document frame.
Ubuntu 22.04 ships 2.50.4. Releases outside that range are read as they are.
"""

import ctypes

import gi

gi.require_version("Atspi", "2.0")
from gi.repository import Atspi  # noqa: E402

FOOTER = 72  # The omitted role: WebKit sends this number for a paragraph.
APPLICATION = 75  # Sent by GTK for the program itself, which is not affected.


def misnumbered(version):
    return (2, 50, 0) <= version <= (2, 50, 4)


def webkit_version():
    for library in ("libwebkitgtk-6.0.so.4", "libwebkit2gtk-4.1.so.0"):
        try:
            webkit = ctypes.CDLL(library)
        except OSError:
            continue
        return tuple(getattr(webkit, f"webkit_get_{part}_version")() for part in ("major", "minor", "micro"))
    raise RuntimeError("WebKitGTK is not installed")


def corrected(number):
    return number if number < FOOTER or number == APPLICATION else number + 1


def install():
    """Make getRoleName tell the truth on an affected release."""
    if misnumbered(webkit_version()):
        Atspi.Accessible.getRoleName = lambda node: Atspi.role_get_name(Atspi.Role(corrected(int(node.get_role()))))
