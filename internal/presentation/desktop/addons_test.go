package desktop

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"testing"

	"studiora/internal/adapters/addons"
	"studiora/internal/application/activation"
	"studiora/internal/ports"
)

func TestRequestFileHoldsTheCodeAndReplacesNothing(t *testing.T) {
	dir := t.TempDir()
	other := filepath.Join(dir, "studiora-request.json")
	if err := os.WriteFile(other, []byte("from another computer"), 0o600); err != nil {
		t.Fatal(err)
	}
	store := &addons.Set{Computer: filepath.Join(t.TempDir(), "computer")}
	api := &API{Activation: &activation.Service{Store: store}, Dialogs: chosenRecoveryDir(dir)}
	path, err := api.SaveAddOnRequest("Where?")
	if err != nil || path != filepath.Join(dir, "studiora-request-2.json") {
		t.Fatal(path, err)
	}
	if again, _ := api.SaveAddOnRequest("Where?"); again != path {
		t.Fatalf("a second copy: %s", again)
	}
	data, _ := os.ReadFile(path)
	var request addOnRequest
	code, _ := store.ComputerCode()
	if err := json.Unmarshal(data, &request); err != nil || request.Computer != code || len(code) != 32 {
		t.Fatalf("%s, %v", data, err)
	}
	if kept, _ := os.ReadFile(other); string(kept) != "from another computer" {
		t.Fatal("another file was replaced")
	}
	if path, err := (&API{Activation: api.Activation, Dialogs: chosenRecoveryDir("")}).SaveAddOnRequest(""); path != "" || err != nil {
		t.Fatal("cancelling did something", path, err)
	}
}

type offers struct{ ports.LicenceService }

func (offers) Offer(context.Context, [][]byte) (ports.AddOnOffer, error) {
	return ports.AddOnOffer{Currency: "usd", Plans: []ports.AddOnPlan{{ID: "7", Buy: "https://shop.example/7"}}}, nil
}

func TestBuyingOpensOnlyWhatTheShopSells(t *testing.T) {
	ui := &fakeUI{}
	api := &API{Activation: &activation.Service{Store: &addons.Set{}, Shop: offers{}, Trusted: true}, Windows: ui}
	if err := api.BuyAddOnPlan(context.Background(), "https://elsewhere.example"); err == nil || len(ui.browser) > 0 {
		t.Fatalf("opened %v, %v", ui.browser, err)
	}
	if err := api.BuyAddOnPlan(context.Background(), "7"); err != nil || !slices.Equal(ui.browser, []string{"https://shop.example/7"}) {
		t.Fatalf("opened %v, %v", ui.browser, err)
	}
}
