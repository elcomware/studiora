package licences

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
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

func TestOfferIsTheShopsOwn(t *testing.T) {
	answer := `{"currency":"usd","refundDays":14,"plans":[
		{"id":"1","title":"Pro","price":90.99,"computers":3,"featured":true,"features":[{"title":"Translator","value":""}],"pictures":["starters-canopy.webp","../v1/plans","https://other.example/a.webp"],"buy":"https://shop.example/1"},
		{"id":"2","title":"All","price":5,"computers":null,"features":[],"buy":"https://shop.example/2"},
		{"id":"3","title":"Not a page","price":5,"buy":"javascript:alert(1)"},
		{"id":"4","title":"Not safe","price":5,"buy":"http://shop.example/4"}]}`
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/v1/plans" {
			t.Errorf("asked %s %s", r.Method, r.URL.Path)
		}
		_, _ = io.WriteString(w, answer)
	}))
	defer server.Close()
	c := Client{Base: server.URL}
	offer, err := c.Offer(context.Background(), nil)
	if err != nil || offer.Currency != "usd" || len(offer.Plans) != 2 {
		t.Fatalf("%+v %v", offer, err)
	}
	pro := offer.Plans[0]
	if pro.Price != 90.99 || pro.Computers == nil || *pro.Computers != 3 || pro.Features[0].Title != "Translator" || offer.Plans[1].Computers != nil {
		t.Errorf("%+v", offer.Plans)
	}
	if !pro.Featured || offer.RefundDays == nil || *offer.RefundDays != 14 || !slices.Equal(pro.Pictures, []string{server.URL + "/pictures/starters-canopy.webp"}) {
		t.Errorf("%+v", offer)
	}
	for _, answer = range []string{`<html>`, `{}`} {
		if _, err := c.Offer(context.Background(), nil); err == nil {
			t.Errorf("%s was taken for an offer", answer)
		}
	}
}

func TestShowcaseSendsNothing(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if body, _ := io.ReadAll(r.Body); r.Method != http.MethodGet || len(body) != 0 || r.URL.RawQuery != "" {
			t.Errorf("sent %s %s %q", r.Method, r.URL, body)
		}
		if r.URL.Path == "/v1/showcase" {
			_, _ = io.WriteString(w, `{"id":"showcase","released":"2026-12-26","file":"showcase-1.0.0.studiora-addon","sha256":"ab"}`)
			return
		}
		_, _ = io.WriteString(w, r.URL.Path)
	}))
	defer server.Close()
	c := Client{Base: server.URL}
	pack, err := c.Showcase(context.Background())
	if err != nil || pack.Released != "2026-12-26" {
		t.Fatalf("%+v %v", pack, err)
	}
	if data, err := c.ShowcasePack(context.Background(), pack.File); err != nil || string(data) != "/v1/showcase/showcase-1.0.0.studiora-addon" {
		t.Fatalf("%s %v", data, err)
	}
}

// The service finds a buyer's lower prices from the licences, and only it
// knows the shop's code for them.
func TestOfferForABuyer(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if body, _ := io.ReadAll(r.Body); r.Method != http.MethodPost || r.URL.Path != "/v1/plans" || string(body) != `{"licences":[{"payload":"a"},{"payload":"b"}]}` {
			t.Errorf("sent %s %s %s", r.Method, r.URL, body)
		}
		_, _ = io.WriteString(w, `{"currency":"usd","plans":[{"id":"1","title":"Translator","price":39.99,"usual":49.99,"firstYear":true,"buy":"https://shop.example/1?coupon=x"}]}`)
	}))
	defer server.Close()
	offer, err := Client{Base: server.URL}.Offer(context.Background(), [][]byte{[]byte("{\"payload\":\"a\"}\n"), []byte(`{"payload":"b"}`)})
	if err != nil || len(offer.Plans) != 1 || offer.Plans[0].Usual != 49.99 || !offer.Plans[0].FirstYear || offer.Plans[0].Buy != "https://shop.example/1?coupon=x" {
		t.Fatalf("%+v %v", offer, err)
	}
}
