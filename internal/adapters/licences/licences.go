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
	"regexp"
	"slices"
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
	return c.ask(ctx, http.MethodPost, path, limit, wait, text)
}

func (c Client) ask(ctx context.Context, method, path string, limit int64, wait time.Duration, text []byte) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, wait)
	defer cancel()
	request, err := http.NewRequestWithContext(ctx, method, c.Base+path, bytes.NewReader(text))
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

type offerRequest struct {
	Licences []json.RawMessage `json:"licences"`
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

// Showcase implements ports.LicenceService.
func (c Client) Showcase(ctx context.Context) (pack ports.OfferedPack, err error) {
	data, err := c.ask(ctx, http.MethodGet, "/v1/showcase", maxAnswer, answerTime, nil)
	if err != nil {
		return pack, err
	}
	if err := json.Unmarshal(data, &pack); err != nil {
		return pack, fmt.Errorf("the licence service's answer cannot be read: %w", err)
	}
	return pack, nil
}

// ShowcasePack implements ports.LicenceService.
func (c Client) ShowcasePack(ctx context.Context, file string) ([]byte, error) {
	return c.ask(ctx, http.MethodGet, "/v1/showcase/"+url.PathEscape(file), maxPack, packTime, nil)
}

// Offer implements ports.LicenceService.
func (c Client) Offer(ctx context.Context, licences [][]byte) (ports.AddOnOffer, error) {
	var data []byte
	var err error
	if len(licences) == 0 {
		data, err = c.ask(ctx, http.MethodGet, "/v1/plans", maxAnswer, answerTime, nil)
	} else {
		request := offerRequest{}
		for _, licence := range licences {
			request.Licences = append(request.Licences, licence)
		}
		data, err = c.post(ctx, "/v1/plans", maxAnswer, answerTime, request)
	}
	if err != nil {
		return ports.AddOnOffer{}, err
	}
	var offer ports.AddOnOffer
	if err := json.Unmarshal(data, &offer); err != nil {
		return ports.AddOnOffer{}, fmt.Errorf("the licence service's answer cannot be read: %w", err)
	}
	if len(offer.Currency) != 3 {
		return ports.AddOnOffer{}, fmt.Errorf("the licence service named no currency")
	}
	// The link is opened in the user's browser.
	offer.Plans = slices.DeleteFunc(offer.Plans, func(p ports.AddOnPlan) bool {
		link, err := url.Parse(p.Buy)
		return err != nil || link.Scheme != "https" || link.Host == "" || link.User != nil
	})
	for i, plan := range offer.Plans {
		// The service names files; only its own address is ever asked for them.
		pictures := make([]string, 0, len(plan.Pictures))
		for _, name := range plan.Pictures {
			if pictureName.MatchString(name) {
				pictures = append(pictures, c.Base+"/pictures/"+name)
			}
		}
		offer.Plans[i].Pictures = pictures
	}
	return offer, nil
}

var pictureName = regexp.MustCompile(`^[a-z0-9-]+\.webp$`)
