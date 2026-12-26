package studio

import (
	"os"
	"path/filepath"

	"studiora/internal/domain/project"
)

const (
	pageVersionsMessage = "Some pages still have a separate page for a language. So this export makes a page for each language of every page. Joined into one page, they would stay one page on the website."
	onePageMessage      = "Your last export kept every language in one page on the website. The add-on for that is not available now, so this export makes a page for each language. The website already online keeps working. Renew the add-on to export one page again."
)

// languagesMark remembers, on this computer, that the last export for a target
// left the languages of a page to an add-on's plugin.
func languagesMark(dir, target string) string {
	return filepath.Join(project.Layout{Root: dir}.Internal(), "state", "languages-inside-"+target)
}

func exportedWithLanguagesInside(dir, target string) bool {
	_, err := os.Stat(languagesMark(dir, target))
	return err == nil
}

// rememberLanguages runs only after the complete export was written. The mark
// serves a notice, so failing to keep it never fails the export.
func rememberLanguages(dir, target string, inside bool) {
	mark := languagesMark(dir, target)
	if !inside {
		_ = os.Remove(mark)
		return
	}
	if os.MkdirAll(filepath.Dir(mark), 0o755) == nil {
		_ = os.WriteFile(mark, nil, 0o644)
	}
}
