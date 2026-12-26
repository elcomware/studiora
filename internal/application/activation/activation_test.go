package activation

import (
	"cmp"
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

// store keeps everything in memory. A licence file is its id and a pack its
// version.
type store struct {
	licences map[string]*ports.LicencePlace // by id
	issued   string
	until    string
	checkBy  string
	packs    map[string]string // id to version
}

func (s *store) ComputerCode() (string, error) { return "computer", nil }
func (s *store) SaveLicence(data []byte, place *ports.LicencePlace) (addon.Licence, error) {
	if string(data) == `{"bad"}` {
		return addon.Licence{}, addon.ErrSignature
	}
	s.licences[string(data)] = place
	return addon.Licence{}, nil
}
func (s *store) RemoveLicence(id string) error { delete(s.licences, id); return nil }
func (s *store) SavePack(data []byte) (addon.Manifest, error) {
	s.packs["notes"] = string(data)
	return addon.Manifest{}, nil
}
func (s *store) Place(id string) (ports.LicencePlace, bool) {
	if s.licences[id] == nil {
		return ports.LicencePlace{}, false
	}
	return *s.licences[id], true
}
func (s *store) LicenceFiles() [][]byte { return nil }
func (s *store) Installed() (out ports.InstalledAddOns) {
	for _, id := range slices.Sorted(maps.Keys(s.licences)) {
		out.Licences = append(out.Licences, addon.Licence{ID: id, Products: []string{"notes"}, UpdatesUntil: cmp.Or(s.until, "2027-12-25"), CheckBy: s.checkBy, Issued: s.issued})
	}
	for _, id := range slices.Sorted(maps.Keys(s.packs)) {
		out.Packs = append(out.Packs, addon.Manifest{ID: id, Version: s.packs[id], Product: "notes", Released: released[s.packs[id]]})
	}
	return out
}

var released = map[string]string{"1.0.0": "2026-01-01", "1.9.0": "2026-05-01", "1.10.0": "2026-06-01"}

// shop answers with err, or with what it has. A key's licence has the key as
// its id, unless licence says otherwise.
type shop struct {
	err, packErr error
	licence      string
	withdrawn    string // a key
	asked        []string
}

func (s *shop) file(key string) []byte { return []byte(cmp.Or(s.licence, key)) }

func (s *shop) Activate(_ context.Context, key, _ string) (string, []byte, error) {
	s.asked = append(s.asked, "activate "+key)
	return "place of " + key, s.file(key), s.err
}
func (s *shop) Refresh(_ context.Context, p ports.LicencePlace, _ string) ([]byte, error) {
	s.asked = append(s.asked, "refresh "+p.Key)
	if p.Key == s.withdrawn {
		return nil, ports.LicenceWithdrawn
	}
	return s.file(p.Key), s.err
}
func (s *shop) Showcase(context.Context) (ports.OfferedPack, error) {
	s.asked = append(s.asked, "showcase")
	sum := sha256.Sum256([]byte("1.9.0"))
	return ports.OfferedPack{ID: "showcase", Version: "1.9.0", Released: released["1.9.0"], File: "1.9.0", SHA256: hex.EncodeToString(sum[:])}, s.err
}
func (s *shop) ShowcasePack(_ context.Context, file string) ([]byte, error) {
	s.asked = append(s.asked, "pack "+file)
	return []byte(file), s.packErr
}
func (s *shop) Offer(context.Context, [][]byte) (ports.AddOnOffer, error) {
	return ports.AddOnOffer{}, s.err
}
func (s *shop) Deactivate(_ context.Context, p ports.LicencePlace, _ string) error {
	s.asked = append(s.asked, "free "+p.Install)
	return s.err
}
func (s *shop) Packs(context.Context, []byte) ([]ports.OfferedPack, error) {
	offer := func(version string) ports.OfferedPack {
		sum := sha256.Sum256([]byte(version))
		return ports.OfferedPack{ID: "notes", Version: version, Released: released[version], File: version, SHA256: hex.EncodeToString(sum[:])}
	}
	return []ports.OfferedPack{offer("1.0.0"), offer("1.10.0"), offer("1.9.0")}, nil
}
func (s *shop) Pack(_ context.Context, _ []byte, file string) ([]byte, error) {
	s.asked = append(s.asked, "pack "+file)
	return []byte(file), s.packErr
}

type clock string

func (c clock) Now() time.Time { t, _ := time.Parse(time.DateOnly, string(c)); return t }

func newService() (*Service, *store, *shop) {
	st, sh := &store{licences: map[string]*ports.LicencePlace{}, packs: map[string]string{}}, &shop{}
	return &Service{Store: st, Shop: sh, Trusted: true, Clock: clock("2026-12-26")}, st, sh
}

func want(t *testing.T, got, expected []string) {
	t.Helper()
	if !slices.Equal(got, expected) {
		t.Fatalf("asked %q, want %q", got, expected)
	}
}

func TestAKeyBringsTheLicenceAndTheNewestPacks(t *testing.T) {
	s, _, sh := newService()
	state := s.Activate(context.Background(), "  key-1234 \n")
	if state.Problem != "" || len(state.Licences) != 1 || state.Licences[0].KeyEnd != "1234" || !slices.Equal(state.Licences[0].AddOns, []string{"notes"}) || len(state.AddOns) != 1 || state.AddOns[0].Version != "1.10.0" {
		t.Fatalf("%+v", state)
	}
	// The same key again is a refresh and takes no second place, and packs
	// that are here already are not fetched again.
	s.Activate(context.Background(), "key-1234")
	want(t, sh.asked, []string{"activate key-1234", "pack 1.10.0", "refresh key-1234"})
}

func TestEachKeyStandsByItself(t *testing.T) {
	ctx := context.Background()
	s, st, sh := newService()
	s.Activate(ctx, "key-1234")
	if state := s.Activate(ctx, "key-5678"); state.Problem != "" || len(state.Licences) != 2 {
		t.Fatalf("%+v", state)
	}
	want(t, sh.asked[2:], []string{"activate key-5678"})
	// A withdrawn licence goes, and the other one still gets its news.
	sh.withdrawn, sh.asked = "key-1234", nil
	if state := s.Refresh(ctx); state.Problem != "withdrawn" || len(state.Licences) != 1 || state.Licences[0].ID != "key-5678" {
		t.Fatalf("%+v", state)
	}
	want(t, sh.asked, []string{"refresh key-1234", "refresh key-5678"})
	// A licence from a file has no place to refresh or free.
	st.licences["file"], sh.asked = nil, nil
	if state := s.Remove(ctx, "file"); state.Problem != "" || len(state.Licences) != 1 || len(sh.asked) != 0 {
		t.Fatalf("%+v, %v", state, sh.asked)
	}
	if state := s.Remove(ctx, "key-5678"); len(state.Licences) != 0 {
		t.Fatalf("%+v", state)
	}
	want(t, sh.asked, []string{"free place of key-5678"})
	if state := s.Refresh(ctx); state.Problem != ProblemNoLicence {
		t.Fatalf("%+v", state)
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
		"remove offline":      {down, func(s *Service) State { return s.Remove(ctx, "key-1234") }, ProblemOffline, true},
		"remove a lost place": {ports.LicenceRefusal("no_place"), func(s *Service) State { return s.Remove(ctx, "key-1234") }, "", false},
		"remove":              {nil, func(s *Service) State { return s.Remove(ctx, "key-1234") }, "", false},
	} {
		t.Run(name, func(t *testing.T) {
			s, _, sh := newService()
			s.Activate(ctx, "key-1234")
			sh.err = test.err
			if state := test.do(s); state.Problem != test.problem || (len(state.Licences) == 1 && state.Licences[0].KeyEnd == "1234") != test.active || len(state.Licences) > 1 {
				t.Fatalf("%+v", state)
			}
		})
	}
}

func TestAFailedDownloadKeepsTheLicence(t *testing.T) {
	s, _, sh := newService()
	sh.packErr = errors.New("cut off")
	if state := s.Activate(context.Background(), "key-1234"); state.Problem != ProblemPacks || len(state.Licences) != 1 {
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
	if state := s.Activate(context.Background(), "key-1234"); state.Problem != ProblemSignature || len(state.Licences) != 0 {
		t.Fatalf("%+v", state)
	}
	want(t, sh.asked, []string{"activate key-1234", "free place of key-1234"})
}

func TestRefreshHappensEveryFewDays(t *testing.T) {
	for issued, refreshes := range map[string]bool{"2026-12-26": false, "2026-12-24": false, "2026-12-23": true, "2026-11-26": true, "2030-01-01": true, "": true} {
		s, st, sh := newService()
		s.Activate(context.Background(), "key-1234")
		st.issued, sh.asked = issued, nil
		s.RefreshWhenOld(context.Background())
		if (len(sh.asked) > 0) != refreshes {
			t.Errorf("issued %q: %v", issued, sh.asked)
		}
	}
}

func TestTheEndOfALicenceIsSaidInTime(t *testing.T) {
	for _, test := range []struct{ until, checkBy, notice, lastDay string }{
		{"2027-12-25", "2027-01-25", "", "2027-01-25"},
		{"2027-01-10", "", "", "2027-01-17"},
		{"2027-01-09", "", SoonEnds, "2027-01-16"},
		{"2026-12-25", "", SoonEnds, "2027-01-01"},
		{"2026-12-18", "", ProblemEnded, "2026-12-25"},
		{"2027-12-25", "2027-01-02", SoonCheck, "2027-01-02"},
		{"2027-12-25", "2026-12-25", ProblemCheck, "2026-12-25"},
	} {
		s, st, _ := newService()
		s.Activate(context.Background(), "key-1234")
		st.until, st.checkBy = test.until, test.checkBy
		if l := s.State().Licences[0]; l.Notice != test.notice || l.LastDay != test.lastDay {
			t.Errorf("%+v: %+v", test, l)
		}
	}
}

// A renewal is looked for at every chance once the paid days are over.
func TestAnEndedLicenceAsksForItsRenewal(t *testing.T) {
	s, st, sh := newService()
	s.Activate(context.Background(), "key-1234")
	st.issued, st.until, sh.asked = "2026-12-26", "2026-12-25", nil
	s.RefreshWhenOld(context.Background())
	if len(sh.asked) == 0 {
		t.Fatal("nothing was asked")
	}
}

func TestABuildThatTrustsNoKeyDoesNothing(t *testing.T) {
	s, st, sh := newService()
	s.Trusted = false
	s.RefreshWhenOld(context.Background())
	for _, state := range []State{s.State(), s.Activate(context.Background(), "key-1234"), s.AddFile([]byte("{}")), s.AddFile([]byte("PK"))} {
		if state.Available || state.Online || len(state.Licences) > 0 {
			t.Fatalf("%+v", state)
		}
	}
	if len(sh.asked) > 0 || len(st.licences) > 0 || len(st.packs) > 0 {
		t.Fatal("something was asked or saved")
	}
}

func TestShowcaseIsAskedForOnceADay(t *testing.T) {
	service, _, shop := newService()
	shop.err = errors.New("no internet")
	if service.Showcase(context.Background()) {
		t.Error("something new without an answer")
	}
	shop.err = nil
	if service.Showcase(context.Background()) {
		t.Error("asked twice on one day")
	}
	service.Clock = clock("2026-12-27")
	if !service.Showcase(context.Background()) {
		t.Error("the pictures were not fetched")
	}
	want(t, shop.asked, []string{"showcase", "showcase", "pack 1.9.0"})
	service.Trusted = false
	service.Clock = clock("2026-12-28")
	if service.Showcase(context.Background()) {
		t.Error("a build that accepts no add-ons fetched one")
	}
}
