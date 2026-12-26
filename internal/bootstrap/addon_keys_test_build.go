//go:build addontestkeys

package bootstrap

import (
	"crypto/ed25519"
	"encoding/hex"
	"log"
	"os"

	"studiora/internal/domain/addon"
)

// trustedKeys lets a test build name its own keys: hexadecimal public keys
// in the environment. No release is built with this tag.
func trustedKeys() addon.Keys {
	key := func(name string) []ed25519.PublicKey {
		data, err := hex.DecodeString(os.Getenv(name))
		if err != nil || len(data) != ed25519.PublicKeySize {
			return nil
		}
		return []ed25519.PublicKey{data}
	}
	log.Print("this is a test build: it accepts add-ons signed with test keys")
	return addon.Keys{Packs: key("STUDIORA_TEST_PACK_KEY"), Licences: key("STUDIORA_TEST_LICENCE_KEY")}
}

func licenceService() string { return os.Getenv("STUDIORA_TEST_LICENCE_SERVICE") }
