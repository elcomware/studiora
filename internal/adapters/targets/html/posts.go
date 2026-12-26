package html

import (
	"fmt"
	"path"
	"slices"
	"strconv"
	"strings"
	"time"

	"studiora/internal/adapters/targets/consent"
	"studiora/internal/domain/design"
)

const postsTitle = "Posts"

const postCSS = `:where(.studiora-post-list) { margin: 0; padding: 0; list-style: none; }
.studiora-post-list { display: grid; gap: var(--block-gap); }
.studiora-post-card > * + * { margin-block-start: var(--block-gap); }
.studiora-post-image { display: block; background: color-mix(in srgb, currentColor 8%, transparent); }
.studiora-post-image.studiora-ratio-16-9 { aspect-ratio: 16 / 9; }
.studiora-post-image.studiora-ratio-4-3 { aspect-ratio: 4 / 3; }
.studiora-post-image.studiora-ratio-1-1 { aspect-ratio: 1 / 1; }
.studiora-post-image.studiora-ratio-9-16 { aspect-ratio: 9 / 16; }
@media (min-width: 600px) {
  .studiora-post-list.is-grid.columns-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .studiora-post-list.is-grid.columns-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .studiora-post-list.is-grid.columns-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
`

type postView struct {
	single         *design.SamplePost
	archivePage    int
	activeQuery    *archiveQuery
	pagers         map[string]*archiveQuery
	fallback       bool
	appendFallback bool
}

type archiveQuery struct {
	owner string
	index int
	pages int
}

func isPostNode(kind design.NodeType) bool {
	return kind == design.NodePostList || kind == design.NodePagination || slices.Contains(design.PostFields, kind)
}

func postIssues(d *design.Document) []design.Issue {
	var issues []design.Issue
	for _, tpl := range d.Templates {
		walkNodes("template:"+tpl.ID, tpl.Nodes, func(owner string, node design.Node) {
			if isPostNode(node.Type) {
				issues = append(issues, design.Issue{Path: owner,
					Message: fmt.Sprintf("Static HTML has no post content for %s. This node is available in the canvas only.", node.Type)})
			}
		})
	}
	for _, key := range []string{"post-title", "post-title:hover", "post-meta", "pagination"} {
		for _, property := range design.SortedKeys(d.Tokens.Elements[key]) {
			issues = append(issues, design.Issue{Path: "tokens.elements." + key,
				Message: fmt.Sprintf("Static HTML has no posts or post pagination to style with %s.", property)})
		}
	}
	return issues
}

func archivePath(page int) string {
	if page == 1 {
		return design.PreviewPosts + "/"
	}
	return path.Join(design.PreviewPosts, "page", strconv.Itoa(page)) + "/"
}

func (q *archiveQuery) pagePath(page int) string {
	if page == 1 || q.index == 1 {
		return archivePath(page)
	}
	return path.Join(design.PreviewPosts, "query", strconv.Itoa(q.index), "page", strconv.Itoa(page)) + "/"
}

func archiveQueries(tpl design.Template) (postView, []*archiveQuery) {
	view := postView{pagers: make(map[string]*archiveQuery), archivePage: 1}
	var queries []*archiveQuery
	var visit func(string, []design.Node, *archiveQuery)
	visit = func(base string, nodes []design.Node, parent *archiveQuery) {
		var preceding *archiveQuery
		for i, node := range nodes {
			owner := fmt.Sprintf("%s/%d", base, i)
			switch node.Type {
			case design.NodePostList:
				count := max(1, postCount(node))
				preceding = &archiveQuery{owner: owner, pages: max(1, (len(design.SamplePosts)+count-1)/count)}
				visit(owner, node.Children, preceding)
			case design.NodePagination:
				query := parent
				if query == nil {
					query = preceding
				}
				if query != nil {
					if query.index == 0 {
						queries = append(queries, query)
						query.index = len(queries)
					}
					view.pagers[owner] = query
				}
			default:
				preceding = nil
				visit(owner, node.Children, nil)
			}
		}
	}
	visit("template:"+tpl.ID, tpl.Nodes, nil)
	return view, queries
}

func postPath(post design.SamplePost) string {
	return path.Join(design.PreviewPosts, post.Slug) + "/"
}

func postTemplate(doc *design.Document, name string) (design.Template, bool) {
	if tpl, ok := doc.Template(name); ok {
		return tpl, true
	}
	index, _ := doc.Template("index")
	return index, false
}

func archiveFallback(tpl design.Template, view postView, hasArchive bool) postView {
	if !hasArchive {
		var hasList, hasContent bool
		walkNodes("template:"+tpl.ID, tpl.Nodes, func(_ string, node design.Node) {
			hasList = hasList || node.Type == design.NodePostList
			hasContent = hasContent || node.Type == design.NodeContent
		})
		view.fallback = !hasList
		view.appendFallback = !hasList && !hasContent
	}
	return view
}

func (r *renderer) previewPosts(files map[string][]byte, root string) {
	archive, hasArchive := postTemplate(r.doc, "archive")
	single, _ := postTemplate(r.doc, "single")
	view, queries := archiveQueries(archive)
	view = archiveFallback(archive, view, hasArchive)
	file := archivePath(1) + "index.html"
	files[path.Join(root, file)] = []byte(r.renderPage(design.Page{Title: postsTitle}, archive, file, view))
	for _, query := range queries {
		for page := 2; page <= query.pages; page++ {
			view.archivePage, view.activeQuery = page, query
			file := query.pagePath(page) + "index.html"
			files[path.Join(root, file)] = []byte(r.renderPage(design.Page{Title: postsTitle}, archive, file, view))
		}
	}
	for i := range design.SamplePosts {
		post := &design.SamplePosts[i]
		file := postPath(*post) + "index.html"
		files[path.Join(root, file)] = []byte(r.renderPage(design.Page{Title: post.Title}, single, file, postView{single: post}))
	}
}

func (r *renderer) contentSlot() {
	switch {
	case r.host != nil:
		r.b.WriteString(r.host.Content)
	case r.postView.single != nil:
		for _, paragraph := range r.postView.single.Body {
			r.w("<p>%s</p>\n", esc(paragraph))
		}
	case r.postView.fallback:
		r.sampleArchiveList()
	default:
		before := r.lazyImages
		for i := range r.pageCur.Nodes {
			r.lazyImages = i > 0
			r.sequenceNode("page:"+r.pageCur.ID, r.pageCur.Nodes, i)
			r.b.WriteByte('\n')
		}
		r.lazyImages = before
	}
}

func (r *renderer) sampleArchiveList() {
	r.w(`<ul class="studiora-post-list">`)
	for _, post := range design.SamplePosts {
		r.w(`<li class="studiora-post-card"><a href="%s">%s</a></li>`, esc(r.rel()+postPath(post)), esc(post.Title))
	}
	r.w("</ul>")
}

func postCount(n design.Node) int {
	if count, err := strconv.Atoi(n.Prop("count")); err == nil && count > 0 {
		return count
	}
	return len(design.SamplePosts)
}

func (r *renderer) postList(owner string, n design.Node, attrs, style string) {
	posts := design.SamplePosts
	if r.postView.single != nil && n.Prop("source") != "latest" {
		posts = []design.SamplePost{*r.postView.single}
	}
	classes := []string{"studiora-post-list", style}
	if n.Prop("layout") == "grid" {
		columns := n.Prop("columns")
		if columns == "" {
			columns = "3"
		}
		classes = append(classes, "is-grid", "columns-"+columns)
	}
	first, count := 0, postCount(n)
	if query := r.postView.activeQuery; query != nil && owner == query.owner {
		first = min((r.postView.archivePage-1)*count, len(posts))
	}
	current, repeated := r.currentPost, r.repeatedPost
	r.w("<ul%s%s>\n", classAttr(classes...), attrs)
	for i := first; i < min(first+count, len(posts)); i++ {
		r.currentPost = &posts[i]
		r.repeatedPost = repeated || i > first
		r.w("<li class=\"studiora-post-card\">\n")
		for index, child := range n.Children {
			if child.Type != design.NodePagination {
				r.node(fmt.Sprintf("%s/%d", owner, index), child)
				r.b.WriteByte('\n')
			}
		}
		r.w("</li>\n")
	}
	r.currentPost, r.repeatedPost = current, repeated
	r.w("</ul>")
	for index, child := range n.Children {
		if child.Type == design.NodePagination {
			r.node(fmt.Sprintf("%s/%d", owner, index), child)
		}
	}
}

func (r *renderer) postNode(owner string, n design.Node, attrs, style string) {
	switch n.Type {
	case design.NodePostList:
		r.postList(owner, n, attrs, style)
		return
	case design.NodePagination:
		r.postPagination(owner, n, attrs, style)
		return
	}
	if r.currentPost == nil {
		return
	}
	post := *r.currentPost
	href := esc(r.rel() + postPath(post))
	switch n.Type {
	case design.NodePostTitle:
		level, title := n.Prop("level"), esc(post.Title)
		if level == "" {
			level = "2"
		}
		if n.Prop("link") == "true" {
			title = fmt.Sprintf(`<a href="%s">%s</a>`, href, title)
		}
		r.w("<h%s%s%s>%s</h%s>", level, classAttr("studiora-post-title", style), attrs, title, level)
	case design.NodePostDate:
		language := "en"
		if site := r.doc.Site; site != nil && site.Language != "" {
			language = site.Language
		}
		r.w(`<time%s datetime="%s"%s>%s</time>`, classAttr("studiora-post-meta", style), esc(post.Date), attrs, esc(postDate(post.Date, language)))
	case design.NodePostAuthor:
		r.w("<p%s%s>%s</p>", classAttr("studiora-post-author", "studiora-post-meta", style), attrs, esc(post.Author))
	case design.NodePostCategories:
		r.w("<p%s%s>%s</p>", classAttr("studiora-post-categories", "studiora-post-meta", style), attrs, esc(strings.Join(post.Categories, ", ")))
	case design.NodePostExcerpt:
		excerpt := post.Excerpt
		if count, err := strconv.Atoi(n.Prop("words")); err == nil && count > 0 {
			if words := strings.Fields(excerpt); len(words) > count {
				excerpt = strings.Join(words[:count], " ") + "…"
			}
		}
		r.w("<p%s%s>%s</p>", classAttr("studiora-post-excerpt", style), attrs, esc(excerpt))
	case design.NodePostImage:
		ratio := n.Prop("ratio")
		if ratio == "" {
			ratio = "16:9"
		}
		classes := classAttr("studiora-post-image", consent.RatioClass(ratio), style)
		if n.Prop("link") == "true" {
			r.w(`<a%s%s href="%s" aria-label="%s"></a>`, classes, attrs, href, esc(post.Title))
		} else {
			r.w(`<div%s%s aria-hidden="true"></div>`, classes, attrs)
		}
	case design.NodePostReadMore:
		label := n.Prop("text")
		if label == "" {
			label = "Read more"
		}
		r.w(`<a%s%s href="%s" aria-label="%s: %s">%s</a>`, classAttr("studiora-post-read-more", style), attrs,
			href, esc(label), esc(post.Title), esc(label))
	}
}

func postDate(value, language string) string {
	date, err := time.Parse(time.DateOnly, value)
	if err != nil {
		return value
	}
	lang := strings.ToLower(strings.ReplaceAll(language, "_", "-"))
	switch lang {
	case "en", "en-us":
		return date.Format("January 2, 2006")
	case "en-gb", "en-au", "en-nz", "en-ie":
		return date.Format("2 January 2006")
	}
	return value
}

func (r *renderer) postPagination(owner string, n design.Node, attrs, style string) {
	query := r.postView.pagers[owner]
	current, pages := 1, 1
	if query != nil {
		pages = query.pages
		if query == r.postView.activeQuery {
			current = r.postView.archivePage
		}
	}
	r.w(`<nav%s aria-label="Posts pagination"%s><ul>`, classAttr("studiora-pagination", style), attrs)
	link := func(page int, label string) {
		r.w(`<li><a href="%s">%s</a></li>`, esc(r.rel()+query.pagePath(page)), esc(label))
	}
	if n.Prop("style") == "prev-next" {
		if current > 1 {
			link(current-1, "Previous")
		}
		if current < pages {
			link(current+1, "Next")
		}
	} else {
		for page := 1; page <= pages; page++ {
			if page == current {
				r.w(`<li><span aria-current="page">%d</span></li>`, page)
			} else {
				link(page, strconv.Itoa(page))
			}
		}
	}
	if n.Prop("style") == "prev-next" && pages == 1 {
		r.w(`<li><span aria-current="page">1</span></li>`)
	}
	r.w("</ul></nav>")
}

func (r *renderer) breadcrumbs(n design.Node, attrs, style string) {
	home, separator := n.Prop("home"), n.Prop("separator")
	if home == "" {
		home = "Home"
	}
	if separator == "" {
		separator = "›"
	}
	r.w(`<nav%s aria-label="Breadcrumbs"%s><ol>`, classAttr("studiora-breadcrumbs", style), attrs)
	if r.host != nil {
		r.b.WriteString(r.host.Breadcrumbs(home, separator))
		r.w("</ol></nav>")
		return
	}
	divider := fmt.Sprintf(`<span class="breadcrumb-separator" aria-hidden="true">%s</span>`, esc(separator))
	if r.pageCur.Home {
		r.w(`<li><span aria-current="page">%s</span></li>`, esc(home))
	} else {
		r.w(`<li><a href="%s">%s</a></li>`, esc(r.home()), esc(home))
		if r.postView.single != nil {
			r.w(`<li>%s<a href="%s">%s</a></li>`, divider, esc(r.rel()+archivePath(1)), postsTitle)
		}
		r.w(`<li>%s<span aria-current="page">%s</span></li>`, divider, esc(r.pageCur.Title))
	}
	r.w("</ol></nav>")
}
