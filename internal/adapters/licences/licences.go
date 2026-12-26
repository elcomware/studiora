// Package licences asks the licence service over HTTPS. It sends the licence
// key and this computer's random code, and nothing about projects.
package licences

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"time"

	"studiora/internal/ports"
)

const (
	answerTime = 30 * time.Second
	packTime   = 10 * time.Minute
	maxAnswer  = 1 << 20
	maxPack    = 64 << 20
)

// Client implements ports.LicenceService.
type Client struct {
	// Base is the service's address, without a slash at the end.
	Base string
	HTTP *http.Client // nil uses http.DefaultClient
}

var _ ports.LicenceService = Client{}

func (c Client) post(ctx context.Context, path string, limit int64, wait time.Duration, body any) ([]byte, error) {
	text, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, wait)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, c.Base+path, bytes.NewReader(text))
	if err != nil {
		return nil, err
	}
	request.Header.Set("Content-Type", "application/json")
	client := c.HTTP
	if client == nil {
		client = http.DefaultClient
	}
	response, err := client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()
	data, err := io.ReadAll(io.LimitReader(response.Body, limit+1))
	switch {
	case err != nil:
		return nil, err
	case int64(len(data)) > limit:
		return nil, fmt.Errorf("the licence service's answer is too long")
	case response.StatusCode == http.StatusOK:
		return data, nil
	}
	var refusal struct{ Error ports.LicenceRefusal }
	// Only the service itself refuses. A proxy's or a hotel's page is no
	// answer, and neither is a fault on the service's side.
	if response.StatusCode < 500 && json.Unmarshal(data, &refusal) == nil && refusal.Error != "" {
		return nil, refusal.Error
	}
	return nil, fmt.Errorf("the licence service answered %d", response.StatusCode)
}

type placeRequest struct {
	Key      string `json:"key"`
	Computer string `json:"computer"`
	Install  string `json:"install,omitempty"`
}

type licenceRequest struct {
	Licence json.RawMessage `json:"licence"`
}

func (c Client) licence(ctx context.Context, path string, body placeRequest) (string, []byte, error) {
	data, err := c.post(ctx, path, maxAnswer, answerTime, body)
	if err != nil {
		return "", nil, err
	}
	var answer struct {
		Install string          `json:"install"`
		Licence json.RawMessage `json:"licence"`
	}
	if err := json.Unmarshal(data, &answer); err != nil {
		return "", nil, fmt.Errorf("the licence service's answer cannot be read: %w", err)
	}
	return answer.Install, answer.Licence, nil
}

// Activate implements ports.LicenceService.
func (c Client) Activate(ctx context.Context, key, computer string) (string, []byte, error) {
	return c.licence(ctx, "/v1/activate", placeRequest{Key: key, Computer: computer})
}

// Refresh implements ports.LicenceService.
func (c Client) Refresh(ctx context.Context, place ports.LicencePlace, computer string) ([]byte, error) {
	_, licence, err := c.licence(ctx, "/v1/refresh", placeRequest{place.Key, computer, place.Install})
	return licence, err
}

// Deactivate implements ports.LicenceService.
func (c Client) Deactivate(ctx context.Context, place ports.LicencePlace, computer string) error {
	_, err := c.post(ctx, "/v1/deactivate", maxAnswer, answerTime, placeRequest{place.Key, computer, place.Install})
	return err
}

// Packs implements ports.LicenceService.
func (c Client) Packs(ctx context.Context, licence []byte) ([]ports.OfferedPack, error) {
	data, err := c.post(ctx, "/v1/packs", maxAnswer, answerTime, licenceRequest{licence})
	if err != nil {
		return nil, err
	}
	var packs []ports.OfferedPack
	if err := json.Unmarshal(data, &packs); err != nil {
		return nil, fmt.Errorf("the licence service's answer cannot be read: %w", err)
	}
	return packs, nil
}

// Pack implements ports.LicenceService.
func (c Client) Pack(ctx context.Context, licence []byte, file string) ([]byte, error) {
	return c.post(ctx, "/v1/packs/"+url.PathEscape(file), maxPack, packTime, licenceRequest{licence})
}
