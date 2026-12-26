package project

import "path/filepath"

// DesignFile is the design document, relative to the project root.
const DesignFile = "design/site.json"

// Layout is the on-disk shape of a project folder. The user owns everything
// outside .studiora/; everything under .studiora/ is generated and can be
// deleted (a target's runtime state, such as a local database, is rebuilt
// from the design on next start).
//
//	<project>/
//	  studiora.json           manifest (this package)
//	  design/site.json        site and theme projects: the CMS-neutral design
//	  design/assets/          images and files the design uses
//	  design/history/         named design versions (not generated state)
//	  plugin/                 plugin projects: the extension's code (target-specific)
//	  add-ons/<id>.json       what an add-on keeps in this project, if any
//	  exports/                zips handed to the user, per target
//	  .studiora/
//	    build/<target>/       compiled output per target (mounted by runtimes)
//	    preview/              compiled canvas preview shown in Studio
//	    runtime/<target>/     a target runtime's state (e.g. WordPress wp-content)
//	    logs/                 runtime logs
type Layout struct {
	Root string
}

func (l Layout) Manifest() string { return filepath.Join(l.Root, ManifestFile) }
func (l Layout) Design() string   { return filepath.Join(l.Root, filepath.FromSlash(DesignFile)) }
func (l Layout) Assets() string   { return filepath.Join(l.Root, "design", "assets") }
func (l Layout) Plugin() string   { return filepath.Join(l.Root, "plugin") }
func (l Layout) AddOns() string   { return filepath.Join(l.Root, "add-ons") }
func (l Layout) Exports() string  { return filepath.Join(l.Root, "exports") }
func (l Layout) Internal() string { return filepath.Join(l.Root, ".studiora") }
func (l Layout) Preview() string  { return filepath.Join(l.Internal(), "preview") }
func (l Layout) Logs() string     { return filepath.Join(l.Internal(), "logs") }

// History holds named versions of the design (Studio › File › History).
func (l Layout) History() string { return filepath.Join(filepath.Dir(l.Design()), "history") }

// LegacyHistory is the original cache location, read only for migration.
func (l Layout) LegacyHistory() string { return filepath.Join(l.Internal(), "history") }

// Build is a target's compiled output folder.
func (l Layout) Build(target string) string { return filepath.Join(l.Internal(), "build", target) }

// RuntimeState is a target runtime's persistent state folder.
func (l Layout) RuntimeState(target string) string {
	return filepath.Join(l.Internal(), "runtime", target)
}

// RuntimeLog is where a target runtime writes its output.
func (l Layout) RuntimeLog(target string) string { return filepath.Join(l.Logs(), target+".log") }

// Dirs lists the directories created with a new project, parents first.
func (l Layout) Dirs(k Kind) []string {
	dirs := []string{l.Root}
	if k.HasDesign() {
		dirs = append(dirs, filepath.Dir(l.Design()), l.Assets())
	} else {
		dirs = append(dirs, l.Plugin())
	}
	return append(dirs, l.Exports(), l.Internal(), l.Logs())
}
