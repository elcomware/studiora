package design

import (
	"strings"
	"testing"
)

func TestElementDeclarations(t *testing.T) {
	cases := []struct{ css, want string }{
		{"\n opacity: 0.72; outline-offset: -2px;\n object-fit: cover", "opacity: 0.72; outline-offset: -2px; object-fit: cover"},
		{"aspect-ratio: 16 / 9; max-width: calc(100% - 2rem); color: rgb(1, 2, 3)", "aspect-ratio: 16 / 9; max-width: calc(100% - 2rem); color: rgb(1, 2, 3)"},
		{"color: var(--color-brand, blue);", "color: var(--color-brand, blue)"},
	}
	for _, c := range cases {
		got, err := ElementDeclarations(c.css)
		if err != nil || strings.Join(got, "; ") != c.want {
			t.Errorf("%q: %v, %v", c.css, got, err)
		}
	}
	for _, css := range []string{".other{color:red}", "color:red; @import test", "background-image:url(test)",
		"background-image: image-set( url(test) 1x)", "color: rgb(5,2,3", "color: blue!important",
		"opacity: .5; /* hidden */ color: red", "color: red </style>", "background: \\75rl(test)", "just words",
		"z-index: 4; : red"} {
		if _, err := ElementDeclarations(css); err == nil {
			t.Errorf("accepted %q", css)
		}
	}
}
