//go:build native_smoke

package native

import (
	"archive/zip"
	"crypto/ed25519"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"studiora/internal/adapters/addons"
	"studiora/internal/bootstrap"
	"studiora/internal/domain/addon"
)

// The advanced tools come with a plan. A case that needs them gets a signed
// add-on and licence, and the public test keys for a build with the tag
// addontestkeys in the file that STUDIORA_NATIVE_TOOLS_ENV names.
func TestSeedTools(t *testing.T) {
	env := os.Getenv("STUDIORA_NATIVE_TOOLS_ENV")
	if env == "" {
		t.Skip("this case runs without a plan")
	}
	paths, err := bootstrap.DefaultPaths()
	if err != nil {
		t.Fatal(err)
	}
	key := func(seed string) ed25519.PrivateKey {
		return ed25519.NewKeyFromSeed([]byte(strings.Repeat(seed, ed25519.SeedSize)))
	}
	packKey, licenceKey := key("a"), key("b")
	computer, today := strings.Repeat("0", 32), time.Now().UTC()
	files, err := addon.SignFiles(map[string][]byte{addon.ManifestFile: []byte(`{"contract":1,"id":"tools","name":{"en":"Advanced Tools"},
		"version":"1.0.0","released":"2026-12-01","product":"tools","hooks":[],"permissions":["tools"]}`)}, packKey)
	if err != nil {
		t.Fatal(err)
	}
	licence, err := addon.SignLicence(addon.Licence{V: 1, ID: "lic_native", Use: "desktop", Products: []string{"tools"}, Computers: []string{computer},
		Issued: today.Format(time.DateOnly), UpdatesUntil: today.AddDate(1, 0, 0).Format(time.DateOnly)}, licenceKey)
	if err != nil {
		t.Fatal(err)
	}
	for _, dir := range []string{"addons", "licences"} {
		if err := os.MkdirAll(filepath.Join(paths.Config, dir), 0o700); err != nil {
			t.Fatal(err)
		}
	}
	pack, err := os.Create(filepath.Join(paths.Config, "addons", "tools"+addons.Ext))
	if err != nil {
		t.Fatal(err)
	}
	defer pack.Close()
	archive := zip.NewWriter(pack)
	for name, data := range files {
		w, err := archive.Create(name)
		if err == nil {
			_, err = w.Write(data)
		}
		if err != nil {
			t.Fatal(err)
		}
	}
	if err := archive.Close(); err != nil {
		t.Fatal(err)
	}
	public := func(k ed25519.PrivateKey) string { return hex.EncodeToString(k.Public().(ed25519.PublicKey)) }
	for name, data := range map[string]string{
		filepath.Join(paths.Config, "computer"):                            computer + "\n",
		filepath.Join(paths.Config, "licences", "lic_native.licence.json"): string(licence),
		env: fmt.Sprintf("export STUDIORA_TEST_PACK_KEY=%s STUDIORA_TEST_LICENCE_KEY=%s\n", public(packKey), public(licenceKey)),
	} {
		if err := os.WriteFile(name, []byte(data), 0o600); err != nil {
			t.Fatal(err)
		}
	}
}
