package install

import (
	"image/png"
	"os"
	"strings"
	"testing"
)

// macOS expects a tile of 824 in 1024 pixels, in the middle. It would also
// prefer an asset catalogue over icons.icns, and the one from the Wails
// template held the Wails logo.
func TestMacOSShowsTheStudioraIcon(t *testing.T) {
	for _, path := range []string{"build/darwin/Info.plist", "build/darwin/Info.dev.plist"} {
		if strings.Contains(read(t, path), "CFBundleIconName") {
			t.Errorf("%s names an asset catalogue instead of icons.icns", path)
		}
	}
	file, err := os.Open(root + "build/appicon.png")
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	picture, err := png.Decode(file)
	if err != nil {
		t.Fatal(err)
	}
	if size := picture.Bounds().Size(); size.X != 1024 || size.Y != 1024 {
		t.Fatalf("the picture is %d by %d pixels", size.X, size.Y)
	}
	solid := func(x, y int) bool {
		_, _, _, alpha := picture.At(x, y).RGBA()
		return alpha > 0x7fff
	}
	for _, at := range [][2]int{{104, 512}, {919, 512}, {512, 104}, {512, 919}} {
		if !solid(at[0], at[1]) {
			t.Errorf("the tile does not reach %v", at)
		}
	}
	for _, at := range [][2]int{{96, 512}, {927, 512}, {512, 96}, {512, 927}} {
		if solid(at[0], at[1]) {
			t.Errorf("the tile goes past %v", at)
		}
	}
}
