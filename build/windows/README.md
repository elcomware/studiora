# Windows app icon

`icon.ico` is the Windows-specific, checked-in asset. The Windows build embeds
it in the executable as a native icon resource, picked up by the window and
the desktop shortcut to the executable. NSIS also references the same asset.
Common Wails icon generation does not overwrite this file. The source shared
with macOS (`build/appicon.png`) and the web favicon are unchanged. Linux has
its own files in `build/linux/icons/`.

To refresh the Windows asset from the Studiora app artwork, crop the
transparent outer padding of `build/appicon.png`. Center the existing tile
and ribbon at 964×964 on a transparent 1024×1024 canvas, using an antialiased
resize, then encode these RGBA ICO sizes: 16, 20, 24, 32, 40, 48, 64, 96, 128,
and 256 pixels. The 20 and 24 px entries avoid scaling a nearby frame at
common Windows display scaling factors. Check the native 16, 24 and 32 px
frames on both light and dark backgrounds.
