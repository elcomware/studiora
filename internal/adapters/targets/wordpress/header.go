package wordpress

// WordPress file headers: the comment block at the top of a theme's
// style.css or a plugin's main PHP file ("Theme Name: …", "Plugin Name: …").

import (
	"bytes"
	"errors"
	"regexp"
	"strings"
)

// ErrNoHeader means the file has no header comment.
var ErrNoHeader = errors.New("file has no WordPress header comment")

// RewriteHeader replaces the values of the given fields inside the first /* … */
// comment. Every other byte is preserved. Fields that are absent are not
// added; starters are tested to contain them.
func RewriteHeader(src []byte, values map[string]string) ([]byte, error) {
	start := bytes.Index(src, []byte("/*"))
	if start < 0 {
		return nil, ErrNoHeader
	}
	rel := bytes.Index(src[start:], []byte("*/"))
	if rel < 0 {
		return nil, ErrNoHeader
	}
	end := start + rel
	lines := strings.Split(string(src[start:end]), "\n")
	for i, line := range lines {
		for field, value := range values {
			re := regexp.MustCompile(`^(\s*\*?\s*)(` + regexp.QuoteMeta(field) + `)(\s*:\s*)(.*?)(\r?)$`)
			if m := re.FindStringSubmatch(line); m != nil {
				lines[i] = m[1] + m[2] + m[3] + value + m[5]
			}
		}
	}
	out := append([]byte{}, src[:start]...)
	out = append(out, strings.Join(lines, "\n")...)
	return append(out, src[end:]...), nil
}

// HeaderValue returns a header field's value, or "".
func HeaderValue(src []byte, field string) string {
	re := regexp.MustCompile(`(?m)^\s*\*?\s*` + regexp.QuoteMeta(field) + `\s*:\s*(.*?)\s*$`)
	if m := re.FindSubmatch(src); m != nil {
		return string(m[1])
	}
	return ""
}
