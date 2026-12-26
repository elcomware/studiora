//go:build !addontestkeys

package bootstrap

import "studiora/internal/domain/addon"

// trustedKeys are the public keys whose packs and licences this build
// accepts. There are none yet, so it loads no add-on. The private halves are
// never in a repository.
func trustedKeys() addon.Keys { return addon.Keys{} }
