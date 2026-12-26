package playground

import (
	"archive/zip"
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

// WordPress's own files are downloaded and unpacked once, by Studiora, and
// every preview on this computer mounts the same copy. Playground can do both
// itself, but it unpacks the archive again at each start, and a download that
// goes quiet leaves it waiting without a word.

// coreRevision changes when the unpacked copy does, so an older one is not
// reused.
const coreRevision = "1"

var (
	// patience is how long a download may bring nothing: a connection can open
	// and then stay silent for good.
	patience = 30 * time.Second
	// retryPause is the wait before a broken download goes on.
	retryPause = 2 * time.Second
	// releaseHost is replaced in tests.
	releaseHost = "https://wordpress.org"
)

const downloadTries = 4

var (
	errSilent  = errors.New("nothing arrived for a while")
	errRefused = errors.New("the server refused")
)

// coreStore keeps the unpacked WordPress versions.
type coreStore struct {
	dir string
	// archives lists where earlier versions of Studiora and Playground itself
	// may have left a version's archive.
	archives func(pin string) []string
}

func (c coreStore) path(version string) string {
	return filepath.Join(c.dir, "wordpress-"+version+"-r"+coreRevision)
}

func (c coreStore) has(version string) bool {
	return exists(filepath.Join(c.path(version), "complete"))
}

func (c coreStore) archive(pin string) string {
	for _, p := range c.archives(pin) {
		if completeArchive(p) {
			return p
		}
	}
	return ""
}

// coreFills lets one start at a time prepare a version.
var coreFills sync.Map // folder -> channel closed when done

func (c coreStore) ensure(ctx context.Context, pin string, log io.Writer) error {
	version := fixedReleaseVersion(pin)
	dst := c.path(version)
	for !c.has(version) {
		done := make(chan struct{})
		active, busy := coreFills.LoadOrStore(dst, done)
		if !busy {
			err := c.fill(ctx, pin, version, log)
			coreFills.Delete(dst)
			close(done)
			return err
		}
		select {
		case <-active.(chan struct{}):
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	return nil
}

func (c coreStore) fill(ctx context.Context, pin, version string, log io.Writer) error {
	if err := os.MkdirAll(c.dir, 0o755); err != nil {
		return err
	}
	// Whatever an interrupted attempt left; only complete copies are kept.
	left, _ := filepath.Glob(filepath.Join(c.dir, ".unpack-*"))
	for _, p := range left {
		_ = os.RemoveAll(p)
	}
	if old := c.archive(pin); old != "" {
		err := c.unpack(ctx, old, version, log)
		if err == nil || ctx.Err() != nil {
			return err
		}
		fmt.Fprintf(log, "studiora: the archive kept earlier cannot be used (%v)\n", err)
	}
	partial := filepath.Join(c.dir, "wordpress-"+version+".zip.partial")
	if err := download(ctx, releaseHost+"/wordpress-"+version+".zip", partial, log); err != nil {
		return err
	}
	err := c.unpack(ctx, partial, version, log)
	if ctx.Err() == nil { // unpacked, or damaged
		_ = os.Remove(partial)
	}
	return err
}

// download brings url to file, going on from what an earlier attempt left.
func download(ctx context.Context, url, file string, log io.Writer) error {
	var err error
	for try := range downloadTries {
		if try > 0 {
			fmt.Fprintf(log, "studiora: the download stopped (%v); trying again\n", err)
			select {
			case <-time.After(retryPause):
			case <-ctx.Done():
				return ctx.Err()
			}
		}
		err = downloadRest(ctx, url, file, log)
		if err == nil {
			return nil
		}
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if errors.Is(err, errRefused) {
			return fmt.Errorf("download WordPress: %w", err)
		}
	}
	return fmt.Errorf("the first live preview needs an internet connection to download WordPress, and the download stopped (%w). Check the connection and start the preview again; it goes on from where it stopped", err)
}

func downloadRest(caller context.Context, url, file string, log io.Writer) (err error) {
	ctx, cancel := context.WithCancelCause(caller)
	defer cancel(nil)
	silence := time.AfterFunc(patience, func() { cancel(errSilent) })
	defer silence.Stop()
	defer func() {
		if err != nil && context.Cause(ctx) == errSilent {
			err = errSilent
		}
	}()
	f, err := os.OpenFile(file, os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, f.Close()) }()
	have, err := f.Seek(0, io.SeekEnd)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	if have > 0 {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-", have))
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	switch {
	case resp.StatusCode == http.StatusPartialContent && strings.HasPrefix(resp.Header.Get("Content-Range"), fmt.Sprintf("bytes %d-", have)):
	case resp.StatusCode == http.StatusRequestedRangeNotSatisfiable && resp.Header.Get("Content-Range") == "bytes */"+strconv.FormatInt(have, 10):
		return nil // everything had arrived before
	case resp.StatusCode == http.StatusOK, resp.StatusCode == http.StatusPartialContent, resp.StatusCode == http.StatusRequestedRangeNotSatisfiable:
		// Not the part asked for: start over.
		have = 0
		if err := f.Truncate(0); err != nil {
			return err
		}
		if _, err := f.Seek(0, io.SeekStart); err != nil {
			return err
		}
		if resp.StatusCode != http.StatusOK {
			return errors.New("the server sent another part")
		}
	case resp.StatusCode >= 500 || resp.StatusCode == http.StatusTooManyRequests:
		return fmt.Errorf("%s answered %s", req.URL.Host, resp.Status)
	default:
		return fmt.Errorf("%w: %s answered %s", errRefused, req.URL.Host, resp.Status)
	}
	progress := &downloadProgress{log: log, bytes: have, arrived: func() { silence.Reset(patience) }}
	_, err = io.Copy(io.MultiWriter(f, progress), resp.Body)
	return err
}

// downloadProgress says how much arrived, at most once a second.
type downloadProgress struct {
	log     io.Writer
	arrived func()
	bytes   int64
	last    time.Time
}

func (p *downloadProgress) Write(b []byte) (int, error) {
	p.arrived()
	p.bytes += int64(len(b))
	if time.Since(p.last) >= time.Second {
		p.last = time.Now()
		fmt.Fprintf(p.log, "studiora: downloaded %d bytes of WordPress\n", p.bytes)
	}
	return len(b), nil
}

func (c coreStore) unpack(ctx context.Context, archive, version string, log io.Writer) error {
	fmt.Fprintf(log, "studiora: unpacking WordPress %s\n", version)
	tmp, err := os.MkdirTemp(c.dir, ".unpack-*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(tmp)
	if err := unzip(ctx, archive, tmp); err != nil {
		return fmt.Errorf("unpack WordPress: %w", err)
	}
	for _, name := range []string{"wp-load.php", "wp-config-sample.php", "wp-admin", "wp-includes", "wp-content"} {
		if !exists(filepath.Join(tmp, name)) {
			return fmt.Errorf("unpack WordPress: the archive has no %s", name)
		}
	}
	if err := os.WriteFile(filepath.Join(tmp, "complete"), nil, 0o644); err != nil {
		return err
	}
	dst := c.path(version)
	if err := os.RemoveAll(dst); err != nil {
		return err
	}
	return os.Rename(tmp, dst)
}

// unzip writes the archive's files below dir, without its top folder. The
// files are read-only: all previews share them.
func unzip(ctx context.Context, archive, dir string) error {
	zr, err := zip.OpenReader(archive)
	if err != nil {
		return err
	}
	defer zr.Close()
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer root.Close()
	made := map[string]bool{".": true}
	for _, entry := range zr.File {
		if err := ctx.Err(); err != nil {
			return err
		}
		_, name, inside := strings.Cut(path.Clean(entry.Name), "/")
		if !inside || !entry.Mode().IsRegular() {
			continue
		}
		if d := path.Dir(name); !made[d] {
			if err := root.MkdirAll(filepath.FromSlash(d), 0o755); err != nil {
				return err
			}
			made[d] = true
		}
		if err := unzipFile(root, entry, filepath.FromSlash(name)); err != nil {
			return err
		}
	}
	return nil
}

func unzipFile(root *os.Root, entry *zip.File, name string) (err error) {
	src, err := entry.Open()
	if err != nil {
		return err
	}
	defer src.Close()
	dst, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o444)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, dst.Close()) }()
	_, err = io.Copy(dst, src) // checks the entry's CRC
	return err
}

// mounts puts each part of the shared copy into the site's own WordPress
// folder. What WordPress adds beside them, such as wp-config.php, then stays
// out of the shared copy.
func (c coreStore) mounts(version string) []Mount {
	dir := c.path(version)
	entries, _ := os.ReadDir(dir) // none: Playground fetches WordPress
	var m []Mount
	for _, e := range entries {
		if name := e.Name(); name != "complete" && name != "wp-content" {
			m = append(m, Mount{Host: filepath.Join(dir, name), Guest: "/wordpress/" + name, BeforeInstall: true})
		}
	}
	return m
}

// seed gives a new project the themes and plugins WordPress comes with. It
// replaces nothing.
func (c coreStore) seed(ctx context.Context, version, state string) error {
	src := filepath.Join(c.path(version), "wp-content")
	return filepath.WalkDir(src, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		rel, err := filepath.Rel(src, p)
		if err != nil {
			return err
		}
		dst := filepath.Join(state, rel)
		if d.IsDir() {
			return os.MkdirAll(dst, 0o755)
		}
		if exists(dst) {
			return nil
		}
		data, err := os.ReadFile(p)
		if err != nil {
			return err
		}
		return os.WriteFile(dst, data, 0o644)
	})
}
