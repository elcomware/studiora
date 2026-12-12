// Command studiora is the desktop app: a project launcher that runs each
// project's WordPress locally and opens Studio in its own window.
package main

import (
	"embed"
	"io/fs"
	"log"

	"studiora/internal/bootstrap"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	dist, err := fs.Sub(assets, "frontend/dist")
	if err != nil {
		log.Fatal(err)
	}
	if err := bootstrap.Run(dist); err != nil {
		log.Fatal(err)
	}
}
