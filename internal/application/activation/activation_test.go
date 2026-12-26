package activation

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"maps"
	"slices"
	"testing"
	"time"

	"studiora/internal/domain/addon"
	"studiora/internal/ports"
)

// store keeps everything in memory. A licence is its updatesUntil date and a
// pack its version.
type store struct {
	licence string
	issued  string
	packs   map[string]string // id to version
	place   *ports.LicencePlace
}

func (s *store) ComputerCode() (string, error) { return "computer", nil }
func (s *store) SaveLicence(data []byte) (addon.Licence, error) {
	if string(data) == `{"bad"}` {
		return addon.Licence{}, addon.ErrSignature
	}
	s.licence = string(data)
	return addon.Licence{}, nil
}
func (s *store) RemoveLicence() error { s.licence, s.place = "", nil; return nil }
func (s *store) SavePack(data []byte) (addon.Manifest, error) {
	s.packs["notes"] = string(data)
	return addon.Manifest{}, nil
}
func (s *store) Place() (ports.LicencePlace, bool) {
	if s.place == nil {
		return ports.LicencePlace{}, false
	}
	return *s.place, true
}
func (s *store) SavePlace(p ports.LicencePlace) error { s.place = &p; return nil }
func (s *store) Installed() (out ports.InstalledAddOns) {
	if s.licence != "" {
		out.Licence = &addon.Licence{UpdatesUntil: s.licence, Issued: s.issued}
	}
	for _, id := range slices.Sorted(maps.Keys(s.packs)) {
		out.Packs = append(out.Packs, addon.Manifest{ID: id, Version: s.packs[id]})
	}
	return out
}

// shop answers with err, or with what it has.
type shop struct {
	err, packErr error
	licence      string
	asked        []string
}

func (s *shop) Activate(_ context.Context, key, _ string) (string, []byte, error) {
	s.asked = append(s.asked, "activate "+key)
	return "place of " + key, []byte(s.licence), s.err
}
func (s *shop) Refresh(_ context.Context, p ports.LicencePlace, _ string) ([]byte, error) {
	s.asked = append(s.asked, "refresh "+p.Key)
	return []byte(s.licence), s.err
}
func (s *shop) Deactivate(_ context.Context, p ports.LicencePlace, _ string) error {
	s.asked = append(s.asked, "free "+p.Install)
	return s.err
}
func (s *shop) Packs(context.Context, []byte) ([]ports.OfferedPack, error) {
	offer := func(version, released string) ports.OfferedPack {
		sum := sha256.Sum256([]byte(version))
		return ports.OfferedPack{ID: "notes", Version: version, Released: released, File: version, SHA256: hex.EncodeToString(sum[:])}
	}
	return []ports.OfferedPack{offer("1.0.0", "2026-01-01"), offer("1.10.0", "2026-06-01"), offer("1.9.0", "2026-05-01")}, nil
}
func (s *shop) Pack(_ context.Context, _ []byte, file string) ([]byte, error) {
	s.asked = append(s.asked, "pack "+file)
	return []byte(file), s.packErr
}

type clock string

func (c clock) Now() time.Time { t, _ := time.Parse(time.DateOnly, string(c)); return t }

func newService() (*Service, *store, *shop) {
	st, sh := &store{packs: map[string]string{}}, &shop{licence: "2027-12-25"}
	return &Service{Store: st, Shop: sh, Trusted: true, Clock: clock("2026-12-26")}, st, sh
}

func want(t *testing.T, got, expected []string) {
	t.Helper()
	if !slices.Equal(got, expected) {
		t.Fatalf("asked %q, want %q", got, expected)
	}
}

func TestAKeyBringsTheLicenceAndTheNewestPacks(t *testing.T) {
	s, st, sh := newService()
	state := s.Activate(context.Background(), "  key-1234 \n")
	if state.Problem != "" || !state.Active || state.KeyEnd != "1234" || len(state.AddOns) != 1 || state.AddOns[0].Version != "1.10.0" {
		t.Fatalf("%+v", state)
	}
	// The same key again is a refresh and takes no second place, and packs
	// that are here already are not fetched again.
	s.Activate(context.Background(), "key-1234")
	want(t, sh.asked, []string{"activate key-1234", "pack 1.10.0", "refresh key-1234"})
	// Another key gives the first one its place back.
	s.Activate(context.Background(), "key-5678")
	want(t, sh.asked[3:], []string{"activate key-5678", "free place of key-1234"})
	if st.place.Key != "key-5678" {
		t.Fatal(st.place)
	}
}

func TestWhatGoesWrongIsSaidAndLosesNothing(t *testing.T) {
	ctx, down := context.Background(), errors.New("no route")
	for name, test := range map[string]struct {
		err     error
		do      func(*Service) State
		problem string
		active  bool
	}{
		"refused key":         {ports.LicenceRefusal("places_full"), func(s *Service) State { return s.Activate(ctx, "other") }, "places_full", true},
		"activate offline":    {down, func(s *Service) State { return s.Activate(ctx, "other") }, ProblemOffline, true},
		"refresh offline":     {down, func(s *Service) State { return s.Refresh(ctx) }, ProblemOffline, true},
		"refresh refused":     {ports.LicenceRefusal("no_place"), func(s *Service) State { return s.Refresh(ctx) }, "no_place", true},
		"refunded":            {ports.LicenceWithdrawn, func(s *Service) State { return s.Refresh(ctx) }, "withdrawn", false},
		"remove offline":      {down, func(s *Service) State { return s.Remove(ctx) }, ProblemOffline, true},
		"remove a lost place": {ports.LicenceRefusal("no_place"), func(s *Service) State { return s.Remove(ctx) }, "", false},
		"remove":              {nil, func(s *Service) State { return s.Remove(ctx) }, "", false},
	} {
		t.Run(name, func(t *testing.T) {
			s, _, sh := newService()
			s.Activate(ctx, "key-1234")
			sh.err = test.err
			if state := test.do(s); state.Problem != test.problem || state.Active != test.active || (state.KeyEnd != "") != test.active {
				t.Fatalf("%+v", state)
			}
		})
	}
}

func TestAFailedDownloadKeepsTheLicence(t *testing.T) {
	s, _, sh := newService()
	sh.packErr = errors.New("cut off")
	if state := s.Activate(context.Background(), "key-1234"); state.Problem != ProblemPacks || !state.Active {
		t.Fatalf("%+v", state)
	}
	sh.packErr = nil
	if state := s.Refresh(context.Background()); state.Problem != "" || len(state.AddOns) != 1 {
		t.Fatalf("%+v", state)
	}
}

func TestAnUnreadableLicenceGivesItsPlaceBack(t *testing.T) {
	s, _, sh := newService()
	sh.licence = `{"bad"}`
	if state := s.Activate(context.Background(), "key-1234"); state.Problem != ProblemSignature || state.Active {
		t.Fatalf("%+v", state)
	}
	want(t, sh.asked, []string{"activate key-1234", "free place of key-1234"})
}

func TestRefreshHappensOnceAMonth(t *testing.T) {
	for issued, refreshes := range map[string]bool{"2026-12-26": false, "2026-11-30": false, "2026-11-26": true, "2030-01-01": true, "": true} {
		s, st, sh := newService()
		s.Activate(context.Background(), "key-1234")
		st.issued, sh.asked = issued, nil
		s.RefreshWhenOld(context.Background())
		if (len(sh.asked) > 0) != refreshes {
			t.Errorf("issued %q: %v", issued, sh.asked)
		}
	}
}

func TestABuildThatTrustsNoKeyDoesNothing(t *testing.T) {
	s, st, sh := newService()
	s.Trusted = false
	s.RefreshWhenOld(context.Background())
	for _, state := range []State{s.State(), s.Activate(context.Background(), "key-1234"), s.AddFile([]byte("{}")), s.AddFile([]byte("PK"))} {
		if state.Available || state.Online || state.Active {
			t.Fatalf("%+v", state)
		}
	}
	if len(sh.asked) > 0 || st.licence != "" || len(st.packs) > 0 {
		t.Fatal("something was asked or saved")
	}
}
