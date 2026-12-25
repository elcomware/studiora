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
	attrs["className"] = "studiora-download-list"
	class := join("wp-block-list studiora-download-list", classed(node, attrs))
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
		if kind == "PDF" {
			w.open("list-item", map[string]any{"className": "is-document"})
			w.raw("<li class=\"is-document\">")
		} else {
			w.open("list-item", nil)
			w.raw("<li>")
		}
		w.raw("<a href=\"" + esc(url) + "\" download=\"" + esc(name) + "\">" + esc(node.DownloadLabel(name)) + "</a>")
		if node.Prop("downloadSize") != "hide" {
			w.raw(" " + esc(kind) + " · " + strconv.FormatInt(info.Size, 10) + " " + esc(bytesLabel))
		}
		if node.Prop("downloadDate") != "hide" && !info.Modified.IsZero() {
			date := info.Modified.UTC().Format("2006-01-02")
			w.raw(" " + esc(modifiedLabel) + " <time datetime=\"" + date + "\">" + date + "</time>")
		}
		w.raw("</li>")
		w.close("list-item")
	}
	w.raw("</ul>")
	w.close("list")
}

// downloadListIconCSS draws the static page's file icons beside native list
// items, whose own content stays plain editable text.
var downloadListIconCSS = `.studiora-download-list > li::before { content: ""; display: inline-block; inline-size: 15px; block-size: 15px; margin-inline-end: .25em; background: currentColor; ` + downloadMask("M5 3h9l5 5v13H5zM14 3v5h5M8 17l3-4 2 2 2-3 2 5z") + ` }
.studiora-download-list > li.is-document::before { ` + downloadMask("M5 3h9l5 5v13H5zM14 3v5h5M8 12h8m-8 4h8") + ` }
`

func downloadMask(path string) string {
	return `mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.5'%3E%3Cpath d='` + path + `'/%3E%3C/svg%3E") center / contain no-repeat;`
}

const downloadButtonNote = "WordPress keeps this as a native button. The exported theme makes the browser save the file; with another theme the file opens instead."

// downloadButtonPHP adds the download attribute, which core buttons cannot
// store, to the links of buttons that save a file.
const downloadButtonPHP = `
add_filter( 'render_block_core/button', function ( $html, $block ) {
	if ( ! preg_match( '/(^|\s)studiora-download(\s|$)/', $block['attrs']['className'] ?? '' ) ) {
		return $html;
	}
	$tags = new WP_HTML_Tag_Processor( $html );
	if ( $tags->next_tag( 'a' ) ) {
		// The import names the file "download-<name>"; save it as it was named.
		$tags->set_attribute( 'download', preg_replace( '/^download-/', '', wp_basename( (string) $tags->get_attribute( 'href' ) ) ) );
	}
	return $tags->get_updated_html();
}, 10, 2 );
`
