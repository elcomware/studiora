package s7probe

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"regexp"
	"strings"
	"time"

	"studiora/internal/domain/design"
)

type WordPressPosts struct {
	Archive string
	Posts   []Post
}

type seedClient struct {
	origin *url.URL
	http   *http.Client
	nonce  string
}

type restItem struct {
	ID     int    `json:"id"`
	Link   string `json:"link"`
	Name   string `json:"name"`
	Slug   string `json:"slug"`
	Status string `json:"status"`
}

var restNonce = regexp.MustCompile(`^[0-9a-f]{10}$`)

// Seed uses the ordinary WordPress REST API in the test's disposable
// Playground. Session cookies and the REST nonce never leave its origin.
func Seed(ctx context.Context, base string) (WordPressPosts, error) {
	origin, err := url.Parse(base)
	if err != nil || origin.Scheme != "http" || !net.ParseIP(origin.Hostname()).IsLoopback() ||
		origin.User != nil || origin.RawQuery != "" || origin.Fragment != "" || (origin.Path != "" && origin.Path != "/") {
		return WordPressPosts{}, fmt.Errorf("S7 seed requires a loopback Playground origin")
	}
	jar, err := cookiejar.New(nil)
	if err != nil {
		return WordPressPosts{}, err
	}
	c := seedClient{origin: origin, http: &http.Client{
		Jar: jar, Timeout: 20 * time.Second,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) > 3 || !sameOrigin(origin, req.URL) {
				return http.ErrUseLastResponse
			}
			return nil
		},
	}}
	// Visiting the front page triggers Playground's existing auto-login.
	if _, err := c.request(ctx, http.MethodGet, "/", nil, http.StatusOK); err != nil {
		return WordPressPosts{}, err
	}
	nonce, err := c.request(ctx, http.MethodGet, "/wp-admin/admin-ajax.php?action=rest-nonce", nil, http.StatusOK)
	if err != nil {
		return WordPressPosts{}, err
	}
	c.nonce = strings.TrimSpace(string(nonce))
	if !restNonce.MatchString(c.nonce) {
		return WordPressPosts{}, fmt.Errorf("S7 seed did not receive a WordPress REST nonce")
	}
	return c.seedPosts(ctx)
}

func sameOrigin(origin, u *url.URL) bool {
	return u != nil && u.User == nil && u.Scheme == origin.Scheme && u.Host == origin.Host
}

func (c seedClient) request(ctx context.Context, method, path string, payload []byte, wantStatus int) ([]byte, error) {
	u, err := c.origin.Parse(path)
	if err != nil || !sameOrigin(c.origin, u) {
		return nil, fmt.Errorf("S7 seed request must stay at the Playground origin")
	}
	req, err := http.NewRequestWithContext(ctx, method, u.String(), bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	if method == http.MethodPost {
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-WP-Nonce", c.nonce)
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, fmt.Errorf("%s %s: %w", method, path, err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return nil, fmt.Errorf("read %s %s: %w", method, path, err)
	}
	if resp.StatusCode != wantStatus {
		var info struct{ Code, Message string }
		_ = json.Unmarshal(body, &info)
		return nil, fmt.Errorf("%s %s: HTTP %d, want %d (%s %s)", method, path, resp.StatusCode, wantStatus, info.Code, info.Message)
	}
	return body, nil
}

func (c seedClient) create(ctx context.Context, resource string, fields map[string]any) (restItem, error) {
	payload, err := json.Marshal(fields)
	if err != nil {
		return restItem{}, err
	}
	result, err := c.request(ctx, http.MethodPost, "/wp-json/wp/v2/"+resource, payload, http.StatusCreated)
	if err != nil {
		return restItem{}, err
	}
	var item restItem
	if err := json.Unmarshal(result, &item); err != nil {
		return restItem{}, fmt.Errorf("decode WordPress %s: %w", resource, err)
	}
	if item.ID <= 0 {
		return restItem{}, fmt.Errorf("WordPress %s returned no fixture ID", resource)
	}
	return item, nil
}

func (c seedClient) fixtureLink(link string) (string, error) {
	u, err := url.Parse(link)
	if err != nil || !sameOrigin(c.origin, u) || u.Path == "" || u.Path == "/" || u.RawQuery != "" || u.Fragment != "" {
		return "", fmt.Errorf("WordPress returned a noncanonical fixture link %q", link)
	}
	return u.String(), nil
}

func wordSlug(value string) string {
	return strings.Join(strings.Fields(strings.ToLower(value)), "-")
}

func (c seedClient) seedPosts(ctx context.Context) (WordPressPosts, error) {
	parent, err := c.create(ctx, "categories", map[string]any{"name": "Posts", "slug": "fidelity-posts"})
	if err != nil {
		return WordPressPosts{}, err
	}
	archive, err := c.fixtureLink(parent.Link)
	if err != nil {
		return WordPressPosts{}, err
	}
	result := WordPressPosts{Archive: archive}
	categories, authors := map[string]int{}, map[string]int{}
	for _, sample := range design.SamplePosts {
		if authors[sample.Author] == 0 {
			name := "fidelity-" + wordSlug(sample.Author)
			author, err := c.create(ctx, "users", map[string]any{
				"username": name, "name": sample.Author, "email": name + "@example.invalid",
				"password": rand.Text(), "roles": []string{"author"},
			})
			if err != nil {
				return WordPressPosts{}, err
			}
			if author.Name != sample.Author {
				return WordPressPosts{}, fmt.Errorf("WordPress returned author %q, want %q", author.Name, sample.Author)
			}
			authors[sample.Author] = author.ID
		}
		var terms []int
		for _, category := range sample.Categories {
			if categories[category] == 0 {
				term, err := c.create(ctx, "categories", map[string]any{
					"name": category, "slug": wordSlug(category), "parent": parent.ID,
				})
				if err != nil {
					return WordPressPosts{}, err
				}
				categories[category] = term.ID
			}
			terms = append(terms, categories[category])
		}
		var content strings.Builder
		for _, paragraph := range sample.Body {
			fmt.Fprintf(&content, "<!-- wp:paragraph -->\n<p>%s</p>\n<!-- /wp:paragraph -->\n", html.EscapeString(paragraph))
		}
		post, err := c.create(ctx, "posts", map[string]any{
			"slug": sample.Slug, "title": sample.Title, "status": "publish", "date": sample.Date + "T12:00:00",
			"author": authors[sample.Author], "categories": terms, "excerpt": sample.Excerpt, "content": content.String(),
		})
		if err != nil {
			return WordPressPosts{}, err
		}
		if post.Slug != sample.Slug || post.Status != "publish" {
			return WordPressPosts{}, fmt.Errorf("WordPress did not publish the fixture at slug %q", sample.Slug)
		}
		link, err := c.fixtureLink(post.Link)
		if err != nil {
			return WordPressPosts{}, err
		}
		result.Posts = append(result.Posts, Post{SamplePost: sample, WordPress: link})
	}
	return result, nil
}
