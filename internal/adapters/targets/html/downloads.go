package html

import (
	"path"
	"strings"

	"studiora/internal/domain/design"
)

const downloadFileIcon = `<svg aria-hidden="true" focusable="false" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 3h9l5 5v13H5zM14 3v5h5M8 17l3-4 2 2 2-3 2 5z"/></svg>`

const downloadDocumentIcon = `<svg aria-hidden="true" focusable="false" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 3h9l5 5v13H5zM14 3v5h5M8 12h8m-8 4h8"/></svg>`

func (r *renderer) downloadList(n design.Node, attrs, style string) {
	names, err := n.DownloadSelection()
	if err != nil || len(names) == 0 {
		if r.src.Preview {
			r.w("<p%s%s>%s</p>", classAttr("studiora-download-list", style), attrs, esc(r.downloadField("empty")))
		}
		return
	}
	r.w("<ul%s%s>", classAttr("studiora-download-list", style), attrs)
	for _, name := range names {
		info, ok := r.src.DownloadInfo(name)
		if !ok {
			if r.src.Preview {
				r.w("<li>%s: %s</li>", esc(r.downloadField("missing")), esc(name))
			} else if r.missingDownload == "" {
				r.missingDownload = name
			}
			continue
		}
		icon := downloadFileIcon
		if path.Ext(name) == ".pdf" {
			icon = downloadDocumentIcon
		}
		r.w("<li>%s ", icon)
		if r.src.Preview {
			r.w("<span>%s</span>", esc(n.DownloadLabel(name)))
		} else {
			href, behaviour := r.downloadLink(name, false)
			r.w("<a href=\"%s\"%s>%s</a>", esc(href), behaviour, esc(n.DownloadLabel(name)))
		}
		kind := strings.ToUpper(strings.TrimPrefix(path.Ext(name), "."))
		if kind == "JPG" {
			kind = "JPEG"
		}
		if n.Prop("downloadSize") != "hide" {
			r.w(" <span>%s · %d %s</span>", esc(kind), info.Size, esc(r.downloadField("bytes")))
		}
		if n.Prop("downloadDate") != "hide" && !info.Modified.IsZero() {
			date := info.Modified.UTC().Format("2006-01-02")
			r.w(" <span>%s <time datetime=\"%s\">%s</time></span>", esc(r.downloadField("modified")), date, date)
		}
		r.w("</li>")
	}
	r.w("</ul>")
}

// downloadLink returns the address of a managed file and the attributes that
// save it or open it in a new tab, and ships the file with the page.
func (r *renderer) downloadLink(name string, opens bool) (href, attrs string) {
	if r.src.Preview {
		return "#", ""
	}
	if _, ok := r.src.DownloadInfo(name); !ok {
		if r.missingDownload == "" {
			r.missingDownload = name
		}
		return "#", ""
	}
	if r.selectedDownloads == nil {
		r.selectedDownloads = map[string]bool{}
	}
	r.selectedDownloads[name] = true
	attrs = " download"
	if opens {
		attrs = ` target="_blank" rel="noopener"`
	}
	return r.rel() + "downloads/" + name, attrs
}

func (r *renderer) downloadField(field string) string {
	lang, _, _ := strings.Cut(strings.ToLower(r.doc.PageLanguage(r.pageCur)), "-")
	if lang == "fr" {
		switch field {
		case "empty":
			return "Aucun téléchargement sélectionné."
		case "missing":
			return "Fichier introuvable"
		case "bytes":
			return "octets"
		case "modified":
			return "Modifié le"
		}
	}
	switch field {
	case "empty":
		return "No downloads selected."
	case "missing":
		return "File missing"
	case "bytes":
		return "bytes"
	case "modified":
		return "Modified"
	default:
		return ""
	}
}
