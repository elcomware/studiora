package httpbridge

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
)

type Svc struct{}

type Pair struct {
	A string `json:"a"`
	B int    `json:"b"`
}

func (*Svc) Echo(ctx context.Context, p Pair, n int) (Pair, error) {
	if ctx == nil {
		return p, errors.New("no context")
	}
	p.B += n
	return p, nil
}
func (*Svc) Fail() error   { return errors.New("boom") }
func (*Svc) Plain() string { return "hi" }
func (*Svc) Nothing()      {}

func call(t *testing.T, b *Bridge, method, body string) *httptest.ResponseRecorder {
	t.Helper()
	id := ID("studiora/internal/presentation/httpbridge.Svc." + method)
	rec := httptest.NewRecorder()
	b.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, Prefix+strconv.FormatUint(uint64(id), 10), strings.NewReader(body)))
	return rec
}

func TestIDMatchesWails(t *testing.T) {
	// Taken from the generated frontend bindings for desktop.API.CheckLive.
	if ID("studiora/internal/presentation/desktop.API.CheckLive") != 1838017786 {
		t.Fatal("binding IDs no longer match Wails")
	}
}

func TestCalls(t *testing.T) {
	b := New(&Svc{})
	if rec := call(t, b, "Echo", `[{"a":"x","b":1},2]`); rec.Code != 200 || strings.TrimSpace(rec.Body.String()) != `{"a":"x","b":3}` {
		t.Fatalf("echo: %d %s", rec.Code, rec.Body)
	}
	if rec := call(t, b, "Fail", `[]`); rec.Code != 422 || !strings.Contains(rec.Body.String(), "boom") {
		t.Fatalf("fail: %d %s", rec.Code, rec.Body)
	}
	if rec := call(t, b, "Plain", ``); rec.Body.String() != "\"hi\"\n" {
		t.Fatalf("plain: %s", rec.Body)
	}
	if rec := call(t, b, "Nothing", `[]`); rec.Code != 200 || strings.TrimSpace(rec.Body.String()) != "null" {
		t.Fatalf("nothing: %d %s", rec.Code, rec.Body)
	}
	if rec := call(t, b, "Echo", `[1]`); rec.Code != 400 {
		t.Fatalf("arity: %d", rec.Code)
	}
	if rec := call(t, b, "Echo", `[{"a":1},2]`); rec.Code != 400 {
		t.Fatalf("type: %d", rec.Code)
	}
	if rec := call(t, b, "Nope", `[]`); rec.Code != 404 {
		t.Fatalf("unknown: %d", rec.Code)
	}
	rec := httptest.NewRecorder()
	b.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, Prefix+"1", nil))
	if rec.Code != 405 {
		t.Fatalf("get: %d", rec.Code)
	}
}

func TestLargeCallsPassUpToTheVideoLimit(t *testing.T) {
	b := New(&Svc{})
	if rec := call(t, b, "Echo", `[{"a":"`+strings.Repeat("x", 9<<20)+`","b":1},2]`); rec.Code != http.StatusOK {
		t.Errorf("a 9 MB call = %d", rec.Code)
	}
	if rec := call(t, b, "Plain", strings.Repeat(" ", maxCall+1)); rec.Code != http.StatusRequestEntityTooLarge || !strings.Contains(rec.Body.String(), "too large") {
		t.Errorf("an oversized call = %d %s", rec.Code, rec.Body)
	}
}
