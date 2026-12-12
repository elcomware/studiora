package wordpress

import (
	"errors"
	"testing"
)

func TestRewriteHeaderPreservesEverythingElse(t *testing.T) {
	in := "<?php\n/**\n * Plugin Name: Old\n * Text Domain: old\n * Version: 1.0\n */\n$x = '/* not a header */';\n"
	got, err := RewriteHeader([]byte(in), map[string]string{"Plugin Name": "New", "Text Domain": "new"})
	if err != nil {
		t.Fatal(err)
	}
	want := "<?php\n/**\n * Plugin Name: New\n * Text Domain: new\n * Version: 1.0\n */\n$x = '/* not a header */';\n"
	if string(got) != want {
		t.Fatalf("got\n%s", got)
	}
	if HeaderValue(got, "Version") != "1.0" || HeaderValue(got, "Missing") != "" {
		t.Fatal("Value mismatch")
	}
}

func TestRewriteHeaderKeepsCRLF(t *testing.T) {
	got, _ := RewriteHeader([]byte("/*\r\nTheme Name: A\r\n*/"), map[string]string{"Theme Name": "B"})
	if string(got) != "/*\r\nTheme Name: B\r\n*/" {
		t.Fatalf("%q", got)
	}
}

func TestRewriteHeaderNoHeader(t *testing.T) {
	for _, in := range []string{"body{}", "/* unterminated"} {
		if _, err := RewriteHeader([]byte(in), nil); !errors.Is(err, ErrNoHeader) {
			t.Fatalf("%q: %v", in, err)
		}
	}
}
