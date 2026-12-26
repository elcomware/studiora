//go:build !addontestkeys

package bootstrap

import (
	"strings"
	"testing"
)

// An ordinary build must not let the environment choose whom it trusts.
func TestOrdinaryBuildIgnoresTestKeys(t *testing.T) {
	key := strings.Repeat("ab", 32)
	t.Setenv("STUDIORA_TEST_PACK_KEY", key)
	t.Setenv("STUDIORA_TEST_LICENCE_KEY", key)
	if keys := trustedKeys(); len(keys.Packs) != 0 || len(keys.Licences) != 0 {
		t.Fatalf("trusts %d pack and %d licence keys", len(keys.Packs), len(keys.Licences))
	}
}
