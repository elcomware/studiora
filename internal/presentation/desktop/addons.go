package desktop

import (
	"context"
	"encoding/json"
	"errors"

	"studiora/internal/application/activation"
	"studiora/internal/ports"
)

// ---- Add-ons ------------------------------------------------------------------

// AddOns describes the licences and the add-ons on this computer.
func (a *API) AddOns() activation.State { return a.Activation.State() }

// ActivateAddOns uses a licence key on this computer.
func (a *API) ActivateAddOns(ctx context.Context, key string) activation.State {
	return a.Activation.Activate(ctx, key)
}

// RefreshAddOns asks for renewed licences and new versions.
func (a *API) RefreshAddOns(ctx context.Context) activation.State { return a.Activation.Refresh(ctx) }

// RemoveAddOnLicence takes one licence off this computer.
func (a *API) RemoveAddOnLicence(ctx context.Context, id string) activation.State {
	return a.Activation.Remove(ctx, id)
}

// UpdateShowcase looks for newer pictures of the starters on sale, and tells
// whether Starters now lists others.
func (a *API) UpdateShowcase(ctx context.Context) bool { return a.Activation.Showcase(ctx) }

// AddOnOffer lists the plans on sale, with the shop's prices and words.
func (a *API) AddOnOffer(ctx context.Context) (ports.AddOnOffer, error) {
	return a.Activation.Offer(ctx)
}

// BuyAddOnPlan opens the page to pay for a plan in the browser. It takes the
// plan's id, because this is not a general "open any link" call.
func (a *API) BuyAddOnPlan(ctx context.Context, id string) error {
	offer, err := a.Activation.Offer(ctx)
	if err != nil {
		return err
	}
	for _, plan := range offer.Plans {
		if plan.ID == id {
			return a.Windows.OpenBrowser(plan.Buy)
		}
	}
	return errors.New("this plan is not on sale any more")
}

// AddAddOnFile takes a licence or an add-on brought here as a file.
func (a *API) AddAddOnFile(data []byte) activation.State { return a.Activation.AddFile(data) }

// addOnRequest is the file a computer without internet is activated with.
type addOnRequest struct {
	Computer string `json:"computer"`
}

// AddOnRequest returns that file's text, for a browser to download.
func (a *API) AddOnRequest() (string, error) {
	code, err := a.Activation.ComputerCode()
	if err != nil {
		return "", err
	}
	text, err := json.Marshal(addOnRequest{Computer: code})
	return string(text), err
}

// SaveAddOnRequest writes that file to a folder the user chooses, and returns
// its path, or "" when the user cancels. It never replaces a file.
func (a *API) SaveAddOnRequest(title string) (string, error) {
	text, err := a.AddOnRequest()
	if err != nil {
		return "", err
	}
	return a.SaveText(title, "studiora-request.json", text)
}
