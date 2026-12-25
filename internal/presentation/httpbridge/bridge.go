// Package httpbridge serves a Wails-bound service over HTTP so the real
// frontend can run in an ordinary browser against the real Go API. It
// exists for browser tests (tests/e2e); the desktop app never uses it.
//
// The generated bindings call methods by ID: FNV-32a of
// "<package path>.<Type>.<Method>". The bridge computes the same IDs, so
// the frontend runs unchanged; only @wailsio/runtime is swapped for a shim
// that POSTs to /call/<id>.
package httpbridge

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"hash/fnv"
	"io"
	"net/http"
	"reflect"
	"strconv"
	"strings"
)

// Prefix is the URL path of method calls: POST /call/<id> with a JSON
// array of arguments.
const Prefix = "/call/"

// maxCall fits the largest upload, a 50 MB video, written as base64.
const maxCall = 80 << 20

// Bridge implements http.Handler.
type Bridge struct {
	methods map[uint32]method
}

type method struct {
	name string
	fn   reflect.Value
}

var (
	ctxType = reflect.TypeOf((*context.Context)(nil)).Elem()
	errType = reflect.TypeOf((*error)(nil)).Elem()
)

// ID is the binding ID Wails assigns to a method.
func ID(fullName string) uint32 {
	h := fnv.New32a()
	h.Write([]byte(fullName))
	return h.Sum32()
}

// New exposes every exported method of service (a pointer to a struct).
func New(service any) *Bridge {
	v := reflect.ValueOf(service)
	t := v.Type()
	base := t.Elem().PkgPath() + "." + t.Elem().Name() + "."
	b := &Bridge{methods: map[uint32]method{}}
	for i := 0; i < t.NumMethod(); i++ {
		m := t.Method(i)
		b.methods[ID(base+m.Name)] = method{name: m.Name, fn: v.Method(i)}
	}
	return b
}

// Names lists the exposed method names (for diagnostics and tests).
func (b *Bridge) Names() []string {
	out := make([]string, 0, len(b.methods))
	for _, m := range b.methods {
		out = append(out, m.name)
	}
	return out
}

type failure struct {
	Message string `json:"message"`
}

func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func (b *Bridge) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost || !strings.HasPrefix(r.URL.Path, Prefix) {
		reply(w, http.StatusMethodNotAllowed, failure{"POST " + Prefix + "<id>"})
		return
	}
	id, err := strconv.ParseUint(strings.TrimPrefix(r.URL.Path, Prefix), 10, 32)
	m, ok := b.methods[uint32(id)]
	if err != nil || !ok {
		reply(w, http.StatusNotFound, failure{"unknown method"})
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxCall))
	if tooLarge := (*http.MaxBytesError)(nil); errors.As(err, &tooLarge) {
		reply(w, http.StatusRequestEntityTooLarge, failure{"this file is too large"})
		return
	}
	if err != nil {
		reply(w, http.StatusBadRequest, failure{err.Error()})
		return
	}
	var raw []json.RawMessage
	if len(body) > 0 {
		if err := json.Unmarshal(body, &raw); err != nil {
			reply(w, http.StatusBadRequest, failure{"arguments must be a JSON array"})
			return
		}
	}
	ft := m.fn.Type()
	var args []reflect.Value
	in := 0
	if ft.NumIn() > 0 && ft.In(0) == ctxType {
		args = append(args, reflect.ValueOf(r.Context()))
		in = 1
	}
	if len(raw) != ft.NumIn()-in {
		reply(w, http.StatusBadRequest, failure{fmt.Sprintf("%s takes %d arguments, got %d", m.name, ft.NumIn()-in, len(raw))})
		return
	}
	for i, a := range raw {
		p := reflect.New(ft.In(in + i))
		if err := json.Unmarshal(a, p.Interface()); err != nil {
			reply(w, http.StatusBadRequest, failure{fmt.Sprintf("%s argument %d: %v", m.name, i+1, err)})
			return
		}
		args = append(args, p.Elem())
	}
	out := m.fn.Call(args)
	if n := len(out); n > 0 && ft.Out(n-1) == errType {
		if e := out[n-1]; !e.IsNil() {
			reply(w, http.StatusUnprocessableEntity, failure{e.Interface().(error).Error()})
			return
		}
		out = out[:n-1]
	}
	if len(out) == 0 {
		reply(w, http.StatusOK, nil)
		return
	}
	reply(w, http.StatusOK, out[0].Interface())
}
