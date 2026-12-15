package studio

import (
	"errors"
	"os"
	"path/filepath"
)

type exportFolder struct {
	path string
	info os.FileInfo
}

// rememberExportFolder runs only after the complete export was written.
func (s *Service) rememberExportFolder(projectDir, output string) string {
	path, err := filepath.EvalSymlinks(output)
	if err != nil || !filepath.IsAbs(path) {
		return ""
	}
	info, err := os.Stat(path)
	if err != nil || !info.IsDir() {
		return ""
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.exportFolders == nil {
		s.exportFolders = make(map[string]exportFolder)
	}
	s.exportFolders[filepath.Clean(projectDir)] = exportFolder{path: path, info: info}
	return path
}

// KnownExportFolder refuses arbitrary paths, symlinks that now point
// elsewhere, and stale output directories replaced since the export.
func (s *Service) KnownExportFolder(projectDir, folder string) (string, error) {
	s.mu.Lock()
	known := s.exportFolders[filepath.Clean(projectDir)]
	s.mu.Unlock()
	if folder == "" || folder != known.path {
		return "", errors.New("export to this folder before opening it")
	}
	info, err := os.Lstat(known.path)
	if err != nil || !info.IsDir() || !os.SameFile(info, known.info) {
		return "", errors.New("the export folder is no longer available")
	}
	return known.path, nil
}
