package design

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"maps"
	"slices"
	"strconv"
	"strings"
)

// Writer checkpoints are local recovery data, never a Design field.
var ErrWriterCheckpoint = errors.New("invalid writer checkpoint")

type WriterAnchor struct {
	Path     string `json:"path"`
	Revision int    `json:"revision"`
	Digest   string `json:"digest"`
	Shape    string `json:"shape"`
}
type WriterCheckpoint struct {
	Schema     int          `json:"schema"`
	Generation uint64       `json:"generation"`
	Anchor     WriterAnchor `json:"anchor"`
	Plain      string       `json:"plain"`
	Rich       string       `json:"rich"`
	Colours    []Color      `json:"colours,omitempty"`
}
type WriterReview struct {
	// Plain is always available to copy for a valid checkpoint. A nil Design
	// means the positional target cannot safely be proven unchanged.
	Plain  string    `json:"plain"`
	Design *Document `json:"design,omitempty"`
}

func writerPath(path string) (scope, id string, indexes []int, ok bool) {
	if len(path) > 512 {
		return
	}
	raw, rest, found := strings.Cut(path, "/")
	if !found {
		return
	}
	scope, id, found = strings.Cut(raw, ":")
	if !found || id == "" || (scope != "page" && scope != "template" && scope != "part") {
		return
	}
	for _, part := range strings.Split(rest, "/") {
		i, err := strconv.Atoi(part)
		if err != nil || i < 0 || strconv.Itoa(i) != part || len(indexes) >= 32 {
			return scope, id, nil, false
		}
		indexes = append(indexes, i)
	}
	return scope, id, indexes, true
}

func (d Document) writerNode(path string) *Node {
	scope, id, indexes, ok := writerPath(path)
	if !ok {
		return nil
	}
	var nodes []Node
	switch scope {
	case "page":
		p, ok := d.Page(id)
		if !ok {
			return nil
		}
		nodes = p.Nodes
	case "template":
		p, ok := d.Template(id)
		if !ok {
			return nil
		}
		nodes = p.Nodes
	case "part":
		p, ok := d.Part(id)
		if !ok {
			return nil
		}
		nodes = p.Nodes
	}
	var n *Node
	for _, i := range indexes {
		if i >= len(nodes) {
			return nil
		}
		n = &nodes[i]
		nodes = n.Children
	}
	if n == nil {
		return nil
	}
	switch n.Type {
	case NodeParagraph, NodeHeading, NodeListItem, NodeQuote, NodeTableCell:
		return n
	default:
		return nil
	}
}

func (d Document) WriterAnchor(path string) (WriterAnchor, error) {
	if err := d.CheckReadableSchema(); err != nil {
		return WriterAnchor{}, err
	}
	n := d.writerNode(path)
	if n == nil {
		return WriterAnchor{}, ErrWriterCheckpoint
	}
	return WriterAnchor{Path: path, Revision: d.Revision, Digest: writerDigest(*n), Shape: writerShape(*n)}, nil
}
func (r WriterCheckpoint) Validate() error {
	if (r.Schema != 1 && r.Schema != 2) || (r.Schema == 2) != (len(r.Colours) != 0) || len(r.Colours) > 64 || r.Generation == 0 || r.Anchor.Revision < 0 || len(r.Plain)+len(r.Rich) > 480<<10 {
		return ErrWriterCheckpoint
	}
	if _, _, _, ok := writerPath(r.Anchor.Path); !ok {
		return ErrWriterCheckpoint
	}
	if !validWriterDigest(r.Anchor.Digest) || !validWriterDigest(r.Anchor.Shape) {
		return ErrWriterCheckpoint
	}
	var used []string
	if r.Rich != "" {
		tree, err := ParseInline(r.Rich)
		if err != nil || words(InlinePlain(tree)) != words(r.Plain) {
			return ErrWriterCheckpoint
		}
		if len(r.Colours) != 0 {
			used = InlineColors(tree)
		}
	}
	// A checkpoint may introduce only generated, actually used colours. It
	// cannot import arbitrary palette entries or retheme existing content.
	seen := map[string]bool{}
	for _, c := range r.Colours {
		if seen[c.Slug] || !hexRe.MatchString(c.Value) || c.Value != strings.ToLower(c.Value) ||
			c.Name != c.Value || len(c.Slug) > 36 || !slices.Contains(used, c.Slug) {
			return ErrWriterCheckpoint
		}
		suffix, ok := strings.CutPrefix(c.Slug, "custom-"+c.Value[1:])
		if !ok {
			return ErrWriterCheckpoint
		}
		if suffix != "" {
			n, err := strconv.Atoi(strings.TrimPrefix(suffix, "-"))
			if err != nil || n < 2 || suffix != "-"+strconv.Itoa(n) {
				return ErrWriterCheckpoint
			}
		}
		seen[c.Slug] = true
	}
	return nil
}

// Review builds a read-only, detached candidate on the identical revision and
// anchor only. Callers notify a conflict rather than overwriting another node.
func (d Document) ReviewWriterCheckpoint(r WriterCheckpoint) (WriterReview, error) {
	if err := r.Validate(); err != nil {
		return WriterReview{}, err
	}
	if err := d.CheckReadableSchema(); err != nil {
		return WriterReview{}, err
	}
	view := WriterReview{Plain: r.Plain}
	if d.Revision != r.Anchor.Revision {
		return view, nil
	}
	current, err := d.WriterAnchor(r.Anchor.Path)
	if err != nil || current != r.Anchor {
		return view, nil
	}
	raw, err := json.Marshal(d)
	if err != nil {
		return WriterReview{}, err
	}
	var next Document
	if err = json.Unmarshal(raw, &next); err != nil {
		return WriterReview{}, err
	}
	for _, c := range r.Colours {
		old, exists := next.Tokens.Color(c.Slug)
		if exists && old.Value != c.Value {
			return view, nil
		}
		if !exists {
			next.Tokens.Colors = append(next.Tokens.Colors, c)
		}
	}
	n := next.writerNode(r.Anchor.Path)
	if n.Props == nil {
		n.Props = map[string]string{}
	}
	n.Props["text"] = r.Plain
	delete(n.Props, "rich")
	if r.Rich != "" {
		n.Props["rich"] = r.Rich
	}
	if err := next.Validate(); err != nil {
		return view, nil
	}
	view.Design = &next
	return view, nil
}

// WriterCopy is a local list entry. It never includes private draft text.
type WriterCopy struct {
	Session    string `json:"session"`
	Generation uint64 `json:"generation"`
}

// AppliedWriterCheckpoint is deliberately conservative: this must be the
// immediately following saved revision with the same non-text shape.
func (d Document) AppliedWriterCheckpoint(r WriterCheckpoint) bool {
	if r.Validate() != nil || d.CheckReadableSchema() != nil || d.Revision <= r.Anchor.Revision ||
		d.Revision-r.Anchor.Revision != 1 {
		return false
	}
	for _, c := range r.Colours {
		old, exists := d.Tokens.Color(c.Slug)
		if !exists || old.Value != c.Value {
			return false
		}
	}
	n := d.writerNode(r.Anchor.Path)
	return n != nil && writerShape(*n) == r.Anchor.Shape &&
		n.Prop("text") == r.Plain && n.Prop("rich") == r.Rich
}

func writerDigest(node Node) string {
	raw, _ := json.Marshal(node) // Node has only strings and finite child slices.
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:])
}
func writerShape(node Node) string {
	node.Props = maps.Clone(node.Props)
	delete(node.Props, "text")
	delete(node.Props, "rich")
	delete(node.Props, "sectionSample")
	return writerDigest(node)
}
func validWriterDigest(s string) bool {
	raw, err := hex.DecodeString(s)
	return err == nil && len(raw) == sha256.Size && hex.EncodeToString(raw) == s
}

// MatchesSource checks the caller's writer actually opened on the same
// saved node. It refuses a positional anchor based on another live draft.
func (a WriterAnchor) MatchesSource(revision int, original Node) bool {
	return a.Revision == revision && a.Digest == writerDigest(original)
}
