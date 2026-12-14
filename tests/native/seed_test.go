//go:build native_smoke

// A fixture for the native desktop end-to-end test. The real Wails app
// finds the seeded project through its regular recent project store.
package native

import (
	"os"
	"testing"

	"studiora/internal/application/projects"
	"studiora/internal/bootstrap"
	"studiora/internal/domain/project"
)

func TestSeedProject(t *testing.T) {
	parent := os.Getenv("STUDIORA_NATIVE_PROJECT_PARENT")
	if parent == "" {
		t.Fatal("STUDIORA_NATIVE_PROJECT_PARENT must designate an isolated test folder")
	}
	paths, err := bootstrap.DefaultPaths()
	if err != nil {
		t.Fatal(err)
	}
	svc, err := bootstrap.Build(paths, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer svc.Shutdown()
	_, err = svc.API.Create(t.Context(), projects.CreateRequest{
		Kind: project.KindSite, Name: "Studiora Native Bakery", Target: "wordpress",
		StarterID: "simple", ParentDir: parent,
	})
	if err != nil {
		t.Fatal(err)
	}
}
