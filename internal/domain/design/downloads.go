package design

import (
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

const MaxDownloadSelectionBytes = 12 * 1024
const MaxDownloadSelectionFiles = 32

var ErrDownloadSelection = errors.New("invalid download selection")
var ErrDownloadLabels = errors.New("invalid download labels")
var downloadFilename = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{0,63}\.(png|jpe?g|pdf)$`)

// DownloadFilename identifies only canonical flat storage keys. It's not a
// URL, arbitrary filesystem path or assertion that stored bytes are valid.
func DownloadFilename(name string) bool { return downloadFilename.MatchString(name) }

// ParseDownloadSelection returns only explicitly selected files in authored
// order. Blank means no selection, not all current or future catalog files.
func ParseDownloadSelection(raw string) ([]string, error) {
	if len(raw) > MaxDownloadSelectionBytes {
		return nil, ErrDownloadSelection
	}
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil, nil
	}
	if !strings.HasPrefix(raw, "[") {
		return nil, ErrDownloadSelection
	}
	var names []string
	if err := json.Unmarshal([]byte(raw), &names); err != nil || len(names) > MaxDownloadSelectionFiles {
		return nil, ErrDownloadSelection
	}
	seen := make(map[string]struct{}, len(names))
	for _, name := range names {
		_, duplicate := seen[name]
		if duplicate || !DownloadFilename(name) {
			return nil, ErrDownloadSelection
		}
		seen[name] = struct{}{}
	}
	return names, nil
}

// DownloadSelection never treats a property on an unrelated node as an export choice.
func (n Node) DownloadSelection() ([]string, error) {
	switch n.Type {
	case NodeDownloadList:
		return ParseDownloadSelection(n.Prop("downloadSelection"))
	case NodeButton:
		name := n.Prop("download")
		if name == "" {
			return nil, nil
		}
		if !DownloadFilename(name) {
			return nil, ErrDownloadSelection
		}
		return []string{name}, nil
	}
	return nil, nil
}

// DownloadButton returns the managed file a button links to, and whether the
// visitor's browser opens it in a new tab instead of saving it.
func (n Node) DownloadButton() (name string, opens bool) {
	if n.Type != NodeButton {
		return "", false
	}
	return n.Prop("download"), n.Prop("downloadOpen") == "true"
}

// SavesDownload reports a button whose file is saved, not opened.
func (n Node) SavesDownload() bool {
	name, opens := n.DownloadButton()
	return name != "" && !opens
}

const maxDownloadLabel = 200

// DownloadLabels returns the words that stand in for file names in a list of
// downloads. A file without its own words keeps its name.
func (n Node) DownloadLabels() (map[string]string, error) {
	raw := strings.TrimSpace(n.Prop("downloadLabels"))
	if n.Type != NodeDownloadList || raw == "" {
		return nil, nil
	}
	var labels map[string]string
	if len(raw) > 2*MaxDownloadSelectionBytes || !strings.HasPrefix(raw, "{") || json.Unmarshal([]byte(raw), &labels) != nil || len(labels) > MaxDownloadSelectionFiles {
		return nil, ErrDownloadLabels
	}
	for name, label := range labels {
		if !DownloadFilename(name) || strings.TrimSpace(label) == "" || utf8.RuneCountInString(label) > maxDownloadLabel ||
			strings.ContainsFunc(label, unicode.IsControl) {
			return nil, ErrDownloadLabels
		}
	}
	return labels, nil
}

// DownloadLabel is what visitors read for one file of a download list.
func (n Node) DownloadLabel(name string) string {
	if labels, _ := n.DownloadLabels(); labels[name] != "" {
		return labels[name]
	}
	return name
}

func (n Node) needsPDFDownloadSchema() bool {
	names, err := n.DownloadSelection()
	if err != nil {
		return false
	}
	for _, name := range names {
		if strings.HasSuffix(name, ".pdf") {
			return true
		}
	}
	return false
}

// UsesDownloadLists reports a design that offers managed files, in a list or
// from a button.
func (d Document) UsesDownloadLists() bool {
	return d.Schema >= DownloadListSchemaVersion && d.anyDesignNode(func(n Node) bool {
		name, _ := n.DownloadButton()
		return n.Type == NodeDownloadList || name != ""
	}, false)
}

// ListsDownloads reports whether any page shows a list of project files.
func (d Document) ListsDownloads() bool {
	return d.anyDesignNode(func(n Node) bool { return n.Type == NodeDownloadList }, false)
}

// Any reports whether any page, part or template has a node that matches.
func (d Document) Any(match func(Node) bool) bool { return d.anyDesignNode(match, false) }

// SelectedStarterDownloadNames observes authored selections, including draft
// nodes. Publishing still uses the target's own public projection.
func (d Document) SelectedStarterDownloadNames() map[string]struct{} {
	names := map[string]struct{}{}
	d.anyDesignNode(func(n Node) bool {
		for _, name := range validStarterSelection(n) {
			names[name] = struct{}{}
		}
		return false
	}, true)
	return names
}

func validStarterSelection(n Node) []string { names, _ := n.DownloadSelection(); return names }
