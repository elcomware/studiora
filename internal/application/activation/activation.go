// Package activation puts paid add-ons in use on this computer: with a key
// and the licence service, or with files brought from another computer.
package activation

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"slices"
	"strings"
	"sync"
	"time"

	"studiora/internal/domain/addon"
	"studiora/internal/ports"
)

// refreshEvery is how old a licence gets before the app asks for news.
const refreshEvery = 30 * 24 * time.Hour

// Problems the Add-ons screen words itself, beside the service's refusals.
const (
	ProblemOffline    = "offline"      // the service could not be asked
	ProblemPacks      = "packs_failed" // the licence is in use, a download failed
	ProblemSignature  = "signature"
	ProblemDamaged    = "damaged"
	ProblemNotCovered = "not_covered"
	ProblemVersion    = "version"
	ProblemComputer   = "computer"
	ProblemNoLicence  = "no_licence"
	ProblemOther      = "other"
)

// Service is the use cases of the Add-ons screen.
type Service struct {
	Store ports.AddOnStore
	// Shop is nil in a build that does not know a licence service.
	Shop ports.LicenceService
	// Page is where a computer without internet is activated.
	Page string
	// Trusted is false in a build that accepts no add-ons at all.
	Trusted bool
	Clock   ports.Clock

	mu sync.Mutex // one change at a time
}

// AddOn is one pack in use.
type AddOn struct {
	ID      string            `json:"id"`
	Name    map[string]string `json:"name"`
	Version string            `json:"version"`
}

// Licence is one purchase in use on this computer.
type Licence struct {
	ID string `json:"id"`
	// KeyEnd is the last four characters of the key, "" without one.
	KeyEnd string `json:"keyEnd"`
	// UpdatesUntil is the last release day covered, YYYY-MM-DD.
	UpdatesUntil string `json:"updatesUntil"`
	// AddOns are the ids of the packs in use that it covers.
	AddOns []string `json:"addOns"`
}

// LeftOut is a file that is not in use, and why.
type LeftOut struct {
	File    string `json:"file"`
	Problem string `json:"problem"`
}

// State is everything the Add-ons screen shows.
type State struct {
	// Available: this build accepts add-ons. Online: it can use a key.
	Available bool `json:"available"`
	Online    bool `json:"online"`
	// Page is the address a request file is taken to, "" when there is none.
	Page     string    `json:"page"`
	Licences []Licence `json:"licences"`
	AddOns   []AddOn   `json:"addOns"`
	LeftOut  []LeftOut `json:"leftOut"`
	// Problem says why the last action did not finish, "" when it did.
	Problem string `json:"problem"`
}

// State describes this computer now.
func (s *Service) State() State { return s.state(nil) }

func (s *Service) state(err error) State {
	out := State{Available: s.Trusted, Online: s.Trusted && s.Shop != nil, Licences: []Licence{}, AddOns: []AddOn{}, LeftOut: []LeftOut{}, Problem: problem(err)}
	if !s.Trusted {
		return out
	}
	out.Page = s.Page
	installed := s.Store.Installed()
	for _, l := range installed.Licences {
		licence := Licence{ID: l.ID, UpdatesUntil: l.UpdatesUntil, AddOns: []string{}}
		if place, ok := s.Store.Place(l.ID); ok {
			licence.KeyEnd = place.Key[max(0, len(place.Key)-4):]
		}
		for _, m := range installed.Packs {
			if l.Allows(m) == nil {
				licence.AddOns = append(licence.AddOns, m.ID)
			}
		}
		out.Licences = append(out.Licences, licence)
	}
	for _, m := range installed.Packs {
		out.AddOns = append(out.AddOns, AddOn{ID: m.ID, Name: m.Name, Version: m.Version})
	}
	for _, p := range installed.Problems {
		out.LeftOut = append(out.LeftOut, LeftOut{File: p.File, Problem: problem(p.Err)})
	}
	return out
}

type offline struct{ error }

func (o offline) Unwrap() error { return o.error }

type packsFailed struct{ error }

func (p packsFailed) Unwrap() error { return p.error }

// asked marks an error of the service that is not a refusal as no answer.
func asked(err error) error {
	var refusal ports.LicenceRefusal
	if err == nil || errors.As(err, &refusal) {
		return err
	}
	return offline{err}
}

func problem(err error) string {
	var refusal ports.LicenceRefusal
	switch {
	case err == nil:
		return ""
	case errors.As(err, new(packsFailed)):
		return ProblemPacks
	case errors.As(err, new(offline)):
		return ProblemOffline
	case errors.As(err, &refusal):
		return string(refusal)
	case errors.Is(err, addon.ErrSignature):
		return ProblemSignature
	case errors.Is(err, addon.ErrDamaged):
		return ProblemDamaged
	case errors.Is(err, addon.ErrNotCovered):
		return ProblemNotCovered
	case errors.Is(err, addon.ErrVersion):
		return ProblemVersion
	case errors.Is(err, addon.ErrComputer):
		return ProblemComputer
	case errors.Is(err, ports.ErrNoLicence):
		return ProblemNoLicence
	}
	return ProblemOther
}

func (s *Service) ready() error {
	if !s.Trusted || s.Shop == nil {
		return errors.New("this version of Studiora cannot use a licence key")
	}
	return nil
}

// Activate uses a key on this computer and downloads what it covers.
func (s *Service) Activate(ctx context.Context, key string) State {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.state(s.activate(ctx, strings.TrimSpace(key)))
}

func (s *Service) activate(ctx context.Context, key string) error {
	if err := s.ready(); err != nil {
		return err
	}
	computer, err := s.Store.ComputerCode()
	if err != nil {
		return err
	}
	for _, l := range s.Store.Installed().Licences {
		if place, ok := s.Store.Place(l.ID); ok && place.Key == key {
			return s.refresh(ctx, l.ID, computer)
		}
	}
	install, licence, err := s.Shop.Activate(ctx, key, computer)
	if err != nil {
		return asked(err)
	}
	place := ports.LicencePlace{Key: key, Install: install}
	if _, err = s.Store.SaveLicence(licence, &place); err != nil {
		_ = s.Shop.Deactivate(ctx, place, computer)
		return err
	}
	return s.download(ctx, licence)
}

// download fetches the newest version of every pack the licence covers.
func (s *Service) download(ctx context.Context, licence []byte) error {
	offered, err := s.Shop.Packs(ctx, licence)
	if err != nil {
		return packsFailed{err}
	}
	newest := map[string]ports.OfferedPack{}
	for _, p := range offered {
		if old, ok := newest[p.ID]; !ok || old.Released < p.Released {
			newest[p.ID] = p
		}
	}
	have := s.Store.Installed().Packs
	for _, p := range newest {
		// Another licence may have brought a newer version already.
		if slices.ContainsFunc(have, func(m addon.Manifest) bool { return m.ID == p.ID && m.Released >= p.Released }) {
			continue
		}
		data, fetchErr := s.Shop.Pack(ctx, licence, p.File)
		if fetchErr == nil {
			if sum := sha256.Sum256(data); hex.EncodeToString(sum[:]) != p.SHA256 {
				fetchErr = addon.ErrDamaged
			} else {
				_, fetchErr = s.Store.SavePack(data)
			}
		}
		if fetchErr != nil {
			err = packsFailed{fetchErr}
		}
	}
	return err
}

// Refresh asks for renewed licences and new versions. No answer changes
// nothing; only a withdrawn licence is removed.
func (s *Service) Refresh(ctx context.Context) State {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.state(s.refreshAll(ctx))
}

func (s *Service) refreshAll(ctx context.Context) error {
	if err := s.ready(); err != nil {
		return err
	}
	computer, err := s.Store.ComputerCode()
	if err != nil {
		return err
	}
	err = ports.ErrNoLicence
	var first error
	for _, l := range s.Store.Installed().Licences {
		if _, ok := s.Store.Place(l.ID); !ok {
			continue
		}
		err = nil
		// One that fails does not keep the others from their news.
		if failed := s.refresh(ctx, l.ID, computer); first == nil {
			first = failed
		}
	}
	return errors.Join(err, first)
}

func (s *Service) refresh(ctx context.Context, id, computer string) error {
	place, _ := s.Store.Place(id)
	licence, err := s.Shop.Refresh(ctx, place, computer)
	if err != nil {
		if errors.Is(err, ports.LicenceWithdrawn) {
			return errors.Join(err, s.Store.RemoveLicence(id))
		}
		return asked(err)
	}
	if _, err := s.Store.SaveLicence(licence, &place); err != nil {
		return err
	}
	return s.download(ctx, licence)
}

// RefreshWhenOld refreshes about once a month, in the background.
func (s *Service) RefreshWhenOld(ctx context.Context) {
	if s.ready() != nil {
		return
	}
	for _, licence := range s.Store.Installed().Licences {
		if _, ok := s.Store.Place(licence.ID); !ok {
			continue
		}
		issued, err := time.Parse(time.DateOnly, licence.Issued)
		if age := s.Clock.Now().Sub(issued); err != nil || age >= refreshEvery || age < -48*time.Hour {
			s.Refresh(ctx)
			return
		}
	}
}

// Remove takes a licence off this computer and frees its place.
func (s *Service) Remove(ctx context.Context, id string) State {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.state(s.remove(ctx, id))
}

func (s *Service) remove(ctx context.Context, id string) error {
	if place, ok := s.Store.Place(id); ok && s.ready() == nil {
		computer, err := s.Store.ComputerCode()
		if err != nil {
			return err
		}
		// Without an answer the licence stays, or its place would be lost.
		// A refusal means there is no place to free any more.
		var none offline
		if err := asked(s.Shop.Deactivate(ctx, place, computer)); errors.As(err, &none) {
			return err
		}
	}
	return s.Store.RemoveLicence(id)
}

// AddFile takes a licence or a pack that was brought here as a file.
func (s *Service) AddFile(data []byte) State {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.Trusted {
		return s.state(errors.New("this version of Studiora accepts no add-ons"))
	}
	var err error
	if bytes.HasPrefix(bytes.TrimSpace(data), []byte("{")) {
		_, err = s.Store.SaveLicence(data, nil)
	} else {
		_, err = s.Store.SavePack(data)
	}
	return s.state(err)
}

// ComputerCode is what the request file for another computer holds.
func (s *Service) ComputerCode() (string, error) { return s.Store.ComputerCode() }

// Offer is what can be bought now. Prices and words are the shop's.
func (s *Service) Offer(ctx context.Context) (ports.AddOnOffer, error) {
	if err := s.ready(); err != nil {
		return ports.AddOnOffer{}, err
	}
	return s.Shop.Offer(ctx)
}
