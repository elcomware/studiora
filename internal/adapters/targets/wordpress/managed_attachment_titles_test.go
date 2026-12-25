package wordpress

import (
	"encoding/xml"
	"strings"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"testing"
)

func TestPortableAttachmentDuplicateKeysDoNotHideManagedFiles(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Schema = design.PDFDownloadSchemaVersion
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["guide.pdf","guide.png"]`}})
	src := ports.Source{Kind: project.KindSite, Name: "Demo", Slug: "demo", Design: d, Assets: map[string][]byte{"guide.webp": []byte("thumbnail"), "film.mp4": []byte("film"), "film.webp": []byte("poster")}, DownloadMetadata: map[string]ports.MediaInfo{"guide.pdf": {Size: 10}, "guide.png": {Size: 12}}}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	seen := map[string]string{}
	for _, b := range bundles {
		for filename, data := range b.Files {
			if !strings.HasSuffix(filename, "content.xml") {
				continue
			}
			var x struct {
				Channel struct {
					Items []struct {
						Title      string `xml:"title"`
						Date       string `xml:"post_date"`
						Type       string `xml:"post_type"`
						Attachment string `xml:"attachment_url"`
					} `xml:"item"`
				} `xml:"channel"`
			}
			if err := xml.Unmarshal(data, &x); err != nil {
				t.Fatal(err)
			}
			for _, i := range x.Channel.Items {
				if i.Type != "attachment" {
					continue
				}
				// This is the duplicate identity used by the native WordPress Importer.
				k := i.Title + "\x00" + i.Date + "\x00" + i.Type
				if old, ok := seen[k]; ok {
					t.Errorf("native importer collapses %q and %q under a single attachment", old, i.Attachment)
				}
				seen[k] = i.Attachment
			}
		}
	}
	if len(seen) != 5 {
		t.Fatalf("want five independently importable files, got %d", len(seen))
	}
}
