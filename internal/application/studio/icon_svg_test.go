package studio

import "testing"

func TestCheckIconSVG(t *testing.T) {
	if err := checkIconSVG([]byte(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g><circle cx="12" cy="12" r="8" fill="#abc"/></g></svg>`)); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{
		`<!DOCTYPE svg><svg><path d="M0 0"/></svg>`,
		`<svg><circle r="8" fill="url(#gradient)"/></svg>`,
		`<svg><circle r="8" style="fill:red"/></svg>`,
		`<svg><image href="external.png"/></svg>`,
		`<svg><circle r="8" onload="nothing"/></svg>`,
		`<svg><circle r="8"/></svg><svg><path d="M0 0"/></svg>`,
		`<svg><foreignObject/></svg>`,
	} {
		if checkIconSVG([]byte(bad)) == nil {
			t.Errorf("accepted %q", bad)
		}
	}
}
