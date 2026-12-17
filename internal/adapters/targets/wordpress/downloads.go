package wordpress

import (
	"path"
	"strconv"
	"strings"

	"studiora/internal/domain/design"
)

func (w *blockWriter) downloadList(node design.Node) {
	if w.downloadURL == nil || w.downloadSource == nil {
		return
	}
	names, err := node.DownloadSelection()
	if err != nil || len(names) == 0 {
		return
	}
	attrs := map[string]any{}
	id := blockAnchor(node.Prop("anchor"), attrs)
	class := join("wp-block-list", classed(node, attrs))
	w.open("list", attrs)
	w.raw("<ul class=\"" + esc(class) + "\"" + id + ">")
	lang, _, _ := strings.Cut(strings.ToLower(w.language), "-")
	bytesLabel, modifiedLabel := "bytes", "Modified"
	if lang == "fr" {
		bytesLabel, modifiedLabel = "octets", "Modifié le"
	}
	for _, name := range names {
		url := w.downloadURL(name)
		if url == "" {
			continue
		}
		info, _ := w.downloadSource.DownloadInfo(name)
		kind := strings.ToUpper(strings.TrimPrefix(path.Ext(name), "."))
		if kind == "JPG" {
			kind = "JPEG"
		}
		w.open("list-item", nil)
		w.raw("<li><a href=\"" + esc(url) + "\" download=\"" + esc(name) + "\">" + esc(name) + "</a> " + esc(kind) + ", " + esc(strconv.FormatInt(info.Size, 10)) + " " + esc(bytesLabel) + ".")
		if !info.Modified.IsZero() {
			date := info.Modified.UTC().Format("2006-01-02")
			w.raw(" " + esc(modifiedLabel) + " <time datetime=\"" + date + "\">" + date + "</time>.")
		}
		w.raw("</li>")
		w.close("list-item")
	}
	w.raw("</ul>")
	w.close("list")
}
