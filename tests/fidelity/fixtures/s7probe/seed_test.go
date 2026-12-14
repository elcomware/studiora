package s7probe

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

type fixtureTransport func(*http.Request) (*http.Response, error)

func (f fixtureTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	return f(r)
}

func TestSeedPostsKeepsTheParentArchiveOutOfThePostTerms(t *testing.T) {
	origin, err := url.Parse("http://127.0.0.1:8080")
	if err != nil {
		t.Fatal(err)
	}
	var published []string
	var parentID, nextID int
	authors, terms := map[int]string{}, map[int]string{}
	c := seedClient{
		origin: origin, nonce: "0123456789",
		http: &http.Client{Transport: fixtureTransport(func(req *http.Request) (*http.Response, error) {
			if req.Header.Get("X-WP-Nonce") != "0123456789" || req.URL.Host != origin.Host {
				t.Fatal("fixture request lost its authenticated local origin")
			}
			nextID++
			var fields struct {
				Name, Slug, Status, Title, Date, Content, Excerpt string
				Author, Parent                                    int
				Categories                                        []int
			}
			if err := json.NewDecoder(req.Body).Decode(&fields); err != nil {
				t.Fatal(err)
			}
			item := restItem{ID: nextID, Name: fields.Name, Status: fields.Status, Slug: fields.Slug}
			switch req.URL.Path {
			case "/wp-json/wp/v2/categories":
				if fields.Slug == "fidelity-posts" {
					parentID = nextID
					item.Link = origin.String() + "/category/fidelity-posts/"
				} else {
					if fields.Parent != parentID {
						t.Errorf("%s category has parent %d, want %d", fields.Name, fields.Parent, parentID)
					}
					terms[nextID] = fields.Name
				}
			case "/wp-json/wp/v2/users":
				authors[nextID] = fields.Name
			case "/wp-json/wp/v2/posts":
				if len(published) == len(design.SamplePosts) {
					t.Fatal("unexpected extra post")
				}
				want := design.SamplePosts[len(published)]
				if fields.Slug != want.Slug || fields.Title != want.Title || fields.Excerpt != want.Excerpt ||
					fields.Date != want.Date+"T12:00:00" || fields.Status != "publish" || authors[fields.Author] != want.Author {
					t.Errorf("post did not receive its sample metadata: %+v", fields)
				}
				if len(fields.Categories) != len(want.Categories) {
					t.Errorf("%s terms = %v, want %v and no parent archive term", want.Slug, fields.Categories, want.Categories)
				}
				for i, category := range want.Categories {
					if i >= len(fields.Categories) || terms[fields.Categories[i]] != category {
						t.Errorf("%s omitted category %s", want.Slug, category)
					}
				}
				for _, paragraph := range want.Body {
					if !strings.Contains(fields.Content, "<p>"+paragraph+"</p>") {
						t.Errorf("%s omitted body paragraph %q", want.Slug, paragraph)
					}
				}
				published = append(published, fields.Slug)
				item.Link = origin.String() + "/" + fields.Slug + "/"
			default:
				t.Fatalf("unexpected fixture request %s", req.URL)
			}
			body, err := json.Marshal(item)
			if err != nil {
				t.Fatal(err)
			}
			return &http.Response{StatusCode: http.StatusCreated, Body: io.NopCloser(strings.NewReader(string(body)))}, nil
		})},
	}
	got, err := c.seedPosts(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if got.Archive != origin.String()+"/category/fidelity-posts/" || len(got.Posts) != len(design.SamplePosts) || len(published) != len(design.SamplePosts) {
		t.Fatalf("missing canonical archive or post links: %+v", got)
	}
	for i, p := range got.Posts {
		if link := fmt.Sprintf("%s/%s/", origin, design.SamplePosts[i].Slug); p.WordPress != link {
			t.Errorf("post link = %q, want %q", p.WordPress, link)
		}
	}
	if _, err := Seed(t.Context(), "http://example.invalid"); err == nil {
		t.Fatal("seed accepted a non-loopback origin")
	}
	if _, err := c.fixtureLink("https://example.invalid/post/"); err == nil {
		t.Fatal("seed accepted a link outside the test origin")
	}
}
