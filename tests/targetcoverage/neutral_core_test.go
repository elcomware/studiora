package targetcoverage

import (
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

func TestCoreHasNoAdapterNamedUserFacingStrings(t *testing.T) {
	adapterName := regexp.MustCompile(`(?i)\b(?:wordpress|woocommerce|drupal|joomla)\b`)
	files := token.NewFileSet()
	for _, layer := range []string{"application", "domain", "ports", "presentation"} {
		root := filepath.Join("..", "..", "internal", layer)
		if err := filepath.WalkDir(root, func(path string, entry fs.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if entry.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
				return nil
			}
			f, err := parser.ParseFile(files, path, nil, parser.SkipObjectResolution)
			if err != nil {
				return err
			}
			ast.Inspect(f, func(node ast.Node) bool {
				lit, ok := node.(*ast.BasicLit)
				if !ok || lit.Kind != token.STRING {
					return true
				}
				value, err := strconv.Unquote(lit.Value)
				if err == nil && adapterName.MatchString(value) {
					t.Errorf("%s: adapter-specific string %q belongs in an adapter", files.Position(lit.Pos()), value)
				}
				return true
			})
			return nil
		}); err != nil {
			t.Fatal(err)
		}
	}
}
