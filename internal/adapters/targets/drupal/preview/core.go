package preview

import (
	"archive/tar"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// release is a Drupal the preview can run: the archive drupal.org publishes
// for everyone, and the SHA-256 it must have.
type release struct {
	url, sha256 string
	bytes       int64
}

var releases = map[string]release{
	"11.5.1": {"https://ftp.drupal.org/files/projects/drupal-11.5.1.tar.gz", "dd7d466c044ac4df18acd0fdc331513c18bd3297205ab218f43837ea8bbfdc21", 23676345},
}

// coreRevision changes when adapt does, so that an older copy is not reused.
const coreRevision = "1"

func (k *Kit) coreDir(version string) string {
	return filepath.Join(k.CacheDir, "drupal-"+version+"-r"+coreRevision)
}

func (k *Kit) hasCore(version string) bool {
	_, err := os.Stat(filepath.Join(k.coreDir(version), "complete"))
	return err == nil
}

// fetchCore downloads Drupal once for all projects on this computer.
func (k *Kit) fetchCore(ctx context.Context, version string, log io.Writer) error {
	k.fetching.Lock()
	defer k.fetching.Unlock()
	if k.hasCore(version) {
		return nil
	}
	r, ok := k.releases()[version]
	if !ok {
		return fmt.Errorf("this Studiora cannot preview Drupal %s; update Studiora", version)
	}
	if err := os.MkdirAll(k.CacheDir, 0o755); err != nil {
		return err
	}
	// Whatever an interrupted attempt left; only complete copies are kept.
	if left, _ := filepath.Glob(filepath.Join(k.CacheDir, ".drupal-*")); left != nil {
		for _, p := range left {
			_ = os.RemoveAll(p)
		}
	}
	archive, err := os.CreateTemp(k.CacheDir, ".drupal-*.tar.gz")
	if err != nil {
		return err
	}
	defer os.Remove(archive.Name())
	defer archive.Close()
	if err := download(ctx, r, archive, log); err != nil {
		return err
	}
	if _, err := archive.Seek(0, io.SeekStart); err != nil {
		return err
	}
	tmp, err := os.MkdirTemp(k.CacheDir, ".drupal-*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(tmp)
	fmt.Fprintf(log, "studiora: unpacking Drupal %s\n", version)
	if err := unpack(ctx, archive, tmp); err != nil {
		return fmt.Errorf("unpack Drupal: %w", err)
	}
	if err := os.WriteFile(filepath.Join(tmp, "complete"), nil, 0o644); err != nil {
		return err
	}
	dst := k.coreDir(version)
	if err := os.RemoveAll(dst); err != nil {
		return err
	}
	return os.Rename(tmp, dst)
}

// patience is how long a download may bring nothing: a connection can open and
// then stay silent for good.
var patience = 30 * time.Second

var errSilent = errors.New("the download of Drupal stopped: nothing arrived for a while. Check the internet connection and start the preview again")

func download(caller context.Context, r release, dst io.Writer, log io.Writer) (err error) {
	ctx, cancel := context.WithCancelCause(caller)
	defer cancel(nil)
	silence := time.AfterFunc(patience, func() { cancel(errSilent) })
	defer silence.Stop()
	defer func() {
		if err != nil && context.Cause(ctx) == errSilent {
			err = errSilent
		}
	}()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, r.url, nil)
	if err != nil {
		return err
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		return fmt.Errorf("the first preview needs an internet connection to download Drupal (%w)", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("download Drupal: %s answered %s", req.URL.Host, resp.Status)
	}
	sum := sha256.New()
	progress := &progressWriter{log: log, arrived: func() { silence.Reset(patience) }}
	// The archive's size is known, so a wrong file cannot fill the disk.
	n, err := io.Copy(io.MultiWriter(dst, sum, progress), io.LimitReader(resp.Body, r.bytes+1))
	if err != nil {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		return fmt.Errorf("download Drupal: the connection was lost (%w)", err)
	}
	if n != r.bytes || hex.EncodeToString(sum.Sum(nil)) != r.sha256 {
		return errors.New("download Drupal: the file is not the one drupal.org published; try again later")
	}
	return nil
}

// progressWriter says how much arrived, at most once a second.
type progressWriter struct {
	log     io.Writer
	arrived func()
	bytes   int64
	last    time.Time
}

func (p *progressWriter) Write(b []byte) (int, error) {
	p.arrived()
	p.bytes += int64(len(b))
	if time.Since(p.last) >= time.Second {
		p.last = time.Now()
		fmt.Fprintf(p.log, "studiora: downloaded %d bytes of Drupal\n", p.bytes)
	}
	return len(b), nil
}

// unpack writes the archive's files below dir, without its top folder,
// adapted to the preview's PHP.
func unpack(ctx context.Context, archive io.Reader, dir string) error {
	zr, err := gzip.NewReader(archive)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer root.Close()
	made := map[string]bool{".": true}
	for tr := tar.NewReader(zr); ; {
		if err := ctx.Err(); err != nil {
			return err
		}
		h, err := tr.Next()
		if errors.Is(err, io.EOF) {
			return nil
		}
		if err != nil {
			return err
		}
		_, name, inside := strings.Cut(path.Clean(h.Name), "/")
		if h.Typeflag != tar.TypeReg || !inside || skipped(name) {
			continue
		}
		data, err := io.ReadAll(tr)
		if err != nil {
			return err
		}
		if d := path.Dir(name); !made[d] {
			if err := root.MkdirAll(filepath.FromSlash(d), 0o755); err != nil {
				return err
			}
			made[d] = true
		}
		if err := root.WriteFile(filepath.FromSlash(name), adapt(name, data), 0o644); err != nil {
			return err
		}
	}
}

// skipped are Drupal's own tests: a third of its files, and never used here.
func skipped(name string) bool {
	return strings.HasPrefix(name, "core/") && strings.Contains(name, "/tests/")
}

var (
	fiberUse = regexp.MustCompile(`new \\?Fiber\(`)
	sapiUse  = regexp.MustCompile(`\\?\bPHP_SAPI\b|\\?\bphp_sapi_name\(\)`)
)

// adapt lets Drupal use the stand-ins of site/stand-ins.php.
func adapt(name string, data []byte) []byte {
	if !strings.HasPrefix(name, "core/") {
		return data
	}
	switch path.Ext(name) {
	case ".php", ".inc", ".module", ".install":
		data = fiberUse.ReplaceAllLiteral(data, []byte(`new \StudioraFiber(`))
		return sapiUse.ReplaceAllLiteral(data, []byte(`\STUDIORA_SAPI`))
	}
	return data
}
