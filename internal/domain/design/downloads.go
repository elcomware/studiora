package design

import (
	"encoding/json"
	"errors"
	"regexp"
	"strings"
)

const MaxDownloadSelectionBytes = 12 * 1024
const MaxDownloadSelectionFiles = 32

var ErrDownloadSelection = errors.New("invalid download selection")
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
	if n.Type != NodeDownloadList {
		return nil, nil
	}
	return ParseDownloadSelection(n.Prop("downloadSelection"))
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

func (d Document) UsesDownloadLists() bool {
	return d.Schema >= DownloadListSchemaVersion && d.anyDesignNode(func(n Node) bool {
		return n.Type == NodeDownloadList
	}, false)
}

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
