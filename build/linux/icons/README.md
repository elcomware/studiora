# Linux app icons

The deb installs each file in `/usr/share/icons/hicolor/<size>x<size>/apps/`.
The tile fills 94% of the picture, like ordinary app icons.
`build/appicon.png` has the margin that macOS expects (a tile of 824 in 1024
pixels), which looks small in a Linux menu or panel.

The 16, 24, 32, 48, 64, 96, 128 and 256 px files are the frames of
`build/windows/icon.ico`. The 22 and 512 px files are made the same way (see
`build/windows/README.md`). Replace them together.
