// Command pack is the add-on the tests build. The site title chooses what it
// does, so that one build covers every case.
package main

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"strings"
)

type file = map[string][]byte

func main() {
	var request struct {
		Contract  int
		Hook      string
		Target    string
		SiteTitle string
		Design    struct {
			Meta struct{ Name string }
		}
	}
	if err := json.NewDecoder(os.Stdin).Decode(&request); err != nil {
		panic(err)
	}
	root, name, version, kind := "site-notes", "site-notes/site-notes.php", "1.0.0", "plugin"
	activate := name
	switch request.SiteTitle {
	case "crash":
		panic("something broke")
	case "endless":
		for {
		}
	case "memory":
		var all [][]byte
		for {
			all = append(all, make([]byte, 16<<20))
		}
	case "nonsense":
		fmt.Print("not json")
		return
	case "outside":
		name = "site-notes/../../evil.php"
	case "other folder":
		name = "elsewhere/site-notes.php"
	case "taken":
		root, name = "acme", "acme/acme.php"
	case "theme":
		kind = "theme"
	case "activate":
		activate = "site-notes/other.php"
	case "version":
		version = "../1"
	}
	_, readErr := os.ReadFile("/etc/hostname")
	_, dirErr := os.ReadDir(".")
	_, netErr := net.Dial("tcp", "127.0.0.1:80")
	php := fmt.Sprintf("<?php // %s for %s, contract %d, %s\n// files %t, folder %t, network %t, environment %d\n",
		request.SiteTitle, request.Target, request.Contract, strings.ToUpper(request.Hook),
		readErr == nil, dirErr == nil, netErr == nil, len(os.Environ()))
	_ = json.NewEncoder(os.Stdout).Encode(map[string]any{"bundles": []any{map[string]any{
		"kind": kind, "root": root, "version": version, "files": file{name: []byte(php)}, "activate": activate}}})
}
