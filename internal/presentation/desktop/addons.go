package desktop

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"

	"studiora/internal/application/activation"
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
	dir, err := a.Dialogs.ChooseFolder(title)
	if err != nil || dir == "" {
		return "", err
	}
	for n := 1; ; n++ {
		name := "studiora-request.json"
		if n > 1 {
			name = fmt.Sprintf("studiora-request-%d.json", n)
		}
		path := filepath.Join(dir, name)
		f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
		if errors.Is(err, fs.ErrExist) {
			// The same request again needs no second file.
			if old, readErr := os.ReadFile(path); readErr == nil && string(old) == text {
				return path, nil
			}
			if n < 100 {
				continue
			}
		}
		if err != nil {
			return "", err
		}
		_, err = f.WriteString(text)
		return path, errors.Join(err, f.Close())
	}
}
