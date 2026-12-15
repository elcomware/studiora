package targetcoverage

import (
	"bytes"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"studiora/internal/ports"
)

var refreshCapabilityDocs = flag.Bool("update-capability-docs", false, "rewrite the adapter capability reference")

func TestCapabilityReferenceMatchesRegisteredAdapters(t *testing.T) {
	dest := filepath.Join("..", "..", "docs", "EXPORT-CAPABILITIES.md")
	want := renderCapabilityReference(registeredTargets(t))
	if *refreshCapabilityDocs {
		if err := os.WriteFile(dest, want, 0644); err != nil {
			t.Fatal(err)
		}
	}
	got, err := os.ReadFile(dest)
	if err != nil || !bytes.Equal(got, want) {
		t.Fatalf("capability reference is missing or stale; regenerate it using the command in docs/STATUS.md: %v", err)
	}
}

func renderCapabilityReference(targets []ports.Target) []byte {
	var out strings.Builder
	out.WriteString("# Export capability reference\n\n")
	out.WriteString("Generated from the application registry. This describes the destination export, not what you can edit on the canvas. A version in brackets is a declared compatibility boundary; the export comparison applies the known project version when available.\n\n")
	out.WriteString("**Native** uses a destination feature or the exported site itself; **emulated** uses generated styling or markup; **companion** needs the named add-on; **none** is left out. A dash is not a support claim. Check an individual project's export report for data-dependent restrictions.\n\n")
	out.WriteString("| Feature |")
	maps := make([]map[string]ports.Capability, len(targets))
	all := map[string]bool{}
	for i, target := range targets {
		info := target.Info()
		fmt.Fprintf(&out, " %s |", strings.ReplaceAll(info.Name, "|", `\|`))
		maps[i] = make(map[string]ports.Capability, len(info.Capabilities))
		for _, capability := range info.Capabilities {
			all[capability.Feature] = true
			maps[i][capability.Feature] = capability
		}
	}
	out.WriteString("\n| --- |" + strings.Repeat(" --- |", len(maps)) + "\n")
	keys := make([]string, 0, len(all))
	for key := range all {
		keys = append(keys, key)
	}
	slices.Sort(keys)
	for _, feature := range keys {
		fmt.Fprintf(&out, "| `%s` |", feature)
		for _, catalog := range maps {
			capability, ok := catalog[feature]
			if !ok {
				out.WriteString(" — |")
				continue
			}
			fmt.Fprintf(&out, " %s", capability.Support)
			if capability.Companion != "" {
				fmt.Fprintf(&out, " (%s)", strings.ReplaceAll(capability.Companion, "|", `\|`))
			}
			if capability.Since != "" {
				fmt.Fprintf(&out, " [≥%s]", capability.Since)
			}
			if capability.Before != "" {
				fmt.Fprintf(&out, " [<%s]", capability.Before)
			}
			out.WriteString(" |")
		}
		out.WriteByte('\n')
	}
	return []byte(out.String())
}
