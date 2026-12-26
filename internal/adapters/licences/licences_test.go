package licences

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"studiora/internal/ports"
)

func TestRequestsAndAnswers(t *testing.T) {
	var path, body string
	status, answer := http.StatusOK, ""
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		data, _ := io.ReadAll(r.Body)
		path, body = r.Method+" "+r.URL.Path, string(data)
		w.WriteHeader(status)
		_, _ = io.WriteString(w, answer)
	}))
	defer server.Close()
	c, ctx := Client{Base: server.URL}, context.Background()

	answer = `{"install":"7","licence":{"payload":"e30="}}`
	install, licence, err := c.Activate(ctx, "a key", "abc")
	if err != nil || install != "7" || string(licence) != `{"payload":"e30="}` ||
		path != "POST /v1/activate" || body != `{"key":"a key","computer":"abc"}` {
		t.Fatalf("%q %s %v; sent %s %s", install, licence, err, path, body)
	}
	if err := c.Deactivate(ctx, ports.LicencePlace{Key: "k", Install: "7"}, "abc"); err != nil || body != `{"key":"k","computer":"abc","install":"7"}` {
		t.Fatalf("%v; sent %s", err, body)
	}
	answer = "zip"
	if data, err := c.Pack(ctx, licence, "a-1.0.0.studiora-addon"); err != nil || string(data) != "zip" || path != "POST /v1/packs/a-1.0.0.studiora-addon" {
		t.Fatalf("%s %v; sent %s", data, err, path)
	}

	// A refusal is the service's own word. Everything else is no answer.
	for _, test := range []struct {
		status  int
		answer  string
		refusal bool
	}{
		{403, `{"error":"withdrawn"}`, true},
		{403, `<html>Sign in to the hotel</html>`, false},
		{404, `{}`, false},
		{502, `{"error":"shop_unavailable"}`, false},
	} {
		status, answer = test.status, test.answer
		_, err := c.Refresh(ctx, ports.LicencePlace{}, "abc")
		if refused := errors.Is(err, ports.LicenceWithdrawn); err == nil || refused != test.refusal {
			t.Errorf("%d %s: %v", test.status, test.answer, err)
		}
	}
}
