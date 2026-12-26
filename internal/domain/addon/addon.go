// Package addon defines add-ons: signed packs that extend the app, and the
// licence file that says which of them may run.
//
// Neither check asks for today's date. A licence covers every pack released
// up to a day, and keeps covering those packs for good, so a wrong clock or a
// computer that is never online cannot lock anyone out.
package addon

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"time"

	"studiora/internal/domain/project"
)

// Contract is the version of the pack format and its hooks.
const Contract = 1

// HookBundles adds export bundles after a target has compiled.
const HookBundles = "bundles"

// HookLanguages adds the bundles that show the languages of a page. The app
// asks it before a target compiles: with an answer, each page stays one page,
// and without one it becomes a page for each language.
const HookLanguages = "languages"

// HookStarters adds the pack's designs/ folder to the starter gallery. It is
// the only hook that needs no code.
const HookStarters = "starters"

// HookShowcase tells what other packs bring: names, words and pictures of their
// starters, never the designs. Such a pack runs nothing and needs no licence.
const HookShowcase = "showcase"

// HookPanel adds a screen to the Studio: PanelFile, a JavaScript module, and
// PanelStyle if it has one. It needs no other code.
const HookPanel = "panel"

// HookFiles changes the project's own theme or plugin after a target has
// compiled it. It is asked only for a project that holds settings of the pack,
// and only for an export, never for a preview.
const HookFiles = "files"

// PermissionLanguages lets a page hold more than two languages. It is asked
// only when a language is added, never to open, save or export a project.
const PermissionLanguages = "languages"

// PermissionTools opens the advanced tools of the Studio. Only the editor asks:
// a design that uses them opens, saves and exports without it.
const PermissionTools = "tools"

// AllProducts in a licence covers every pack.
const AllProducts = "pro"

// Files every pack holds beside its own.
const (
	ManifestFile  = "manifest.json"
	CodeFile      = "addon.wasm"
	ListFile      = "files.json"
	SignatureFile = "files.sig"
	PanelFile     = "ui.js"
	PanelStyle    = "ui.css"
)

// What a signature is for is part of what is signed, so that one made for a
// pack never passes for a licence.
const (
	packContext    = "studiora-addon-v1\n"
	licenceContext = "studiora-licence-v1\n"
)

var (
	// ErrSignature means the content was not signed with a trusted key.
	ErrSignature = errors.New("the signature is not valid")
	// ErrDamaged means a signed pack does not hold what was signed.
	ErrDamaged = errors.New("the add-on is damaged")
	// ErrNotCovered means the licence does not include the add-on.
	ErrNotCovered = errors.New("the licence does not cover this add-on")
	// ErrEnded means the paid year is over, until it is renewed.
	ErrEnded = errors.New("the paid year has ended")
	// ErrCheck means the licence service has not been asked for too long.
	ErrCheck = errors.New("the licence has not been checked online for too long")
	// ErrVersion means a pack or licence is made for another Studiora.
	ErrVersion = errors.New("this needs another version of Studiora")
	// ErrComputer means the licence was given to another computer.
	ErrComputer = errors.New("the licence is for another computer")
)

// ID is the form of add-on ids, products and plugin folders.
var ID = regexp.MustCompile(`^[a-z][a-z0-9]*(-[a-z0-9]+)*$`)

// Keys are the public keys the app trusts. Packs and licences have their own.
type Keys struct{ Packs, Licences []ed25519.PublicKey }

func signedBy(keys []ed25519.PublicKey, context string, data, signature []byte) bool {
	message := append([]byte(context), data...)
	return slices.ContainsFunc(keys, func(key ed25519.PublicKey) bool {
		return len(key) == ed25519.PublicKeySize && ed25519.Verify(key, message, signature)
	})
}

// Manifest describes a pack.
type Manifest struct {
	Contract int               `json:"contract"`
	ID       string            `json:"id"`
	Name     map[string]string `json:"name"` // by language; "en" is required
	Version  string            `json:"version"`
	Released string            `json:"released"` // YYYY-MM-DD
	Product  string            `json:"product"`
	Hooks    []string          `json:"hooks"`
	Targets  []string          `json:"targets"`
	Kinds    []project.Kind    `json:"kinds"`
	// Place is where the Studio offers the panel, such as "languages".
	Place       string   `json:"place,omitempty"`
	Permissions []string `json:"permissions,omitempty"`
}

// Validate reports whether this version of the app can use the pack.
func (m Manifest) Validate() error {
	switch {
	case m.Contract != Contract:
		return fmt.Errorf("%w (contract %d, this one has %d)", ErrVersion, m.Contract, Contract)
	case !ID.MatchString(m.ID), !ID.MatchString(m.Product):
		return errors.New("the add-on has no valid id or product")
	case m.Name["en"] == "" || m.Version == "":
		return errors.New("the add-on has no name or version")
	}
	if _, err := time.Parse(time.DateOnly, m.Released); err != nil {
		return fmt.Errorf("the add-on has no valid release date: %w", err)
	}
	return nil
}

// Free reports whether the pack is only a showcase, which everyone may see.
func (m Manifest) Free() bool {
	return len(m.Hooks) == 1 && m.Hooks[0] == HookShowcase && len(m.Permissions) == 0
}

// Runs reports whether the pack takes part in hook for a target and a kind of
// project.
func (m Manifest) Runs(hook, target string, kind project.Kind) bool {
	return slices.Contains(m.Hooks, hook) && slices.Contains(m.Targets, target) && slices.Contains(m.Kinds, kind)
}

// VerifyFiles checks a pack's files against its signed list: the signature,
// every hash, and that nothing is missing or added.
func VerifyFiles(files map[string][]byte, keys Keys) (Manifest, error) {
	list := files[ListFile]
	if !signedBy(keys.Packs, packContext, list, files[SignatureFile]) {
		return Manifest{}, ErrSignature
	}
	var sums map[string]string
	if err := json.Unmarshal(list, &sums); err != nil {
		return Manifest{}, fmt.Errorf("%w: %v", ErrDamaged, err)
	}
	for name, want := range sums {
		data, ok := files[name]
		if sum := sha256.Sum256(data); !ok || hex.EncodeToString(sum[:]) != want {
			return Manifest{}, fmt.Errorf("%w: %s", ErrDamaged, name)
		}
	}
	for name := range files {
		if _, listed := sums[name]; !listed && name != ListFile && name != SignatureFile {
			return Manifest{}, fmt.Errorf("%w: %s was added", ErrDamaged, name)
		}
	}
	var m Manifest
	if err := json.Unmarshal(files[ManifestFile], &m); err != nil {
		return Manifest{}, fmt.Errorf("%w: %v", ErrDamaged, err)
	}
	return m, m.Validate()
}

// Licence says which packs may run on which computers.
type Licence struct {
	V            int      `json:"v"`
	ID           string   `json:"id"`
	Use          string   `json:"use"` // desktop or server
	Products     []string `json:"products"`
	UpdatesUntil string   `json:"updatesUntil"` // the last paid day, YYYY-MM-DD
	// CheckBy is the last day the licence counts without a newer one from the
	// service, or "" for a computer without internet.
	CheckBy   string   `json:"checkBy,omitempty"`
	Computers []string `json:"computers"`
	Users     int      `json:"users"`
	Issued    string   `json:"issued"` // YYYY-MM-DD
}

// signedLicence is the licence file. The payload stays exactly as signed.
type signedLicence struct {
	Payload   []byte `json:"payload"`
	Signature []byte `json:"signature"`
}

// ReadLicence opens a licence file for one computer.
func ReadLicence(data []byte, computer string, keys Keys) (Licence, error) {
	var file signedLicence
	if err := json.Unmarshal(data, &file); err != nil {
		return Licence{}, fmt.Errorf("the licence file cannot be read: %w", err)
	}
	if !signedBy(keys.Licences, licenceContext, file.Payload, file.Signature) {
		return Licence{}, ErrSignature
	}
	var l Licence
	if err := json.Unmarshal(file.Payload, &l); err != nil {
		return Licence{}, fmt.Errorf("the licence file cannot be read: %w", err)
	}
	if l.V != 1 {
		return Licence{}, ErrVersion
	}
	if _, err := time.Parse(time.DateOnly, l.UpdatesUntil); err != nil {
		return Licence{}, fmt.Errorf("the licence has no valid date: %w", err)
	}
	if _, err := time.Parse(time.DateOnly, l.CheckBy); l.CheckBy != "" && err != nil {
		return Licence{}, fmt.Errorf("the licence has no valid date: %w", err)
	}
	if computer == "" || !slices.Contains(l.Computers, computer) {
		return Licence{}, ErrComputer
	}
	return l, nil
}

// Grace is how many days packs still run after the paid year, so that a renewal
// has time to arrive.
const Grace = 7

// LastDay is the last day the licence's packs run, YYYY-MM-DD.
func (l Licence) LastDay() string {
	last := l.UpdatesUntil
	if day, err := time.Parse(time.DateOnly, last); err == nil && day.Year() < 9999 {
		last = day.AddDate(0, 0, Grace).Format(time.DateOnly)
	}
	if l.CheckBy != "" && l.CheckBy < last {
		last = l.CheckBy
	}
	return last
}

// Today is the day the licence goes by. A clock that is behind the day the
// licence was made is wrong.
func (l Licence) Today(now time.Time) string {
	return max(now.UTC().Format(time.DateOnly), l.Issued)
}

// Open reports whether the licence's packs run now: ErrEnded after the paid
// year, ErrCheck when the licence service was not asked for too long.
func (l Licence) Open(now time.Time) error {
	if l.Today(now) <= l.LastDay() {
		return nil
	}
	if l.Today(now) <= l.UpdatesUntil {
		return ErrCheck
	}
	return ErrEnded
}

// Allows reports whether the licence covers a pack. Dates are compared as
// text, which orders YYYY-MM-DD correctly.
func (l Licence) Allows(m Manifest) error {
	if !slices.Contains(l.Products, m.Product) && !slices.Contains(l.Products, AllProducts) {
		return ErrNotCovered
	}
	if m.Released > l.UpdatesUntil {
		return fmt.Errorf("%w: released on %s, after the licence's updates ended on %s", ErrNotCovered, m.Released, l.UpdatesUntil)
	}
	return nil
}

// SignFiles returns a copy of files with its list and signature. The app
// never signs: release tools and tests do.
func SignFiles(files map[string][]byte, key ed25519.PrivateKey) (map[string][]byte, error) {
	sums, out := map[string]string{}, map[string][]byte{}
	for name, data := range files {
		sum := sha256.Sum256(data)
		sums[name], out[name] = hex.EncodeToString(sum[:]), data
	}
	list, err := json.Marshal(sums)
	if err != nil {
		return nil, err
	}
	out[ListFile] = list
	out[SignatureFile] = ed25519.Sign(key, append([]byte(packContext), list...))
	return out, nil
}

// SignLicence returns the licence file. The licence service and tests use it.
func SignLicence(l Licence, key ed25519.PrivateKey) ([]byte, error) {
	payload, err := json.Marshal(l)
	if err != nil {
		return nil, err
	}
	return json.Marshal(signedLicence{payload, ed25519.Sign(key, append([]byte(licenceContext), payload...))})
}
