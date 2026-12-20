package downloadfile

import (
	"bytes"
	"regexp"
	"strconv"
)

var (
	managedPDFHeader     = regexp.MustCompile(`^%PDF-(1\.[0-7]|2\.0)[\r\n]`)
	managedPDFXRefObject = regexp.MustCompile(`^[0-9]+[ \r\n\t\f]+[0-9]+[ \r\n\t\f]+obj[ \r\n\t\f<]`)
)

// validManagedPDF checks the framing of a bounded PDF download without
// decoding or executing any PDF object. It is not a general PDF parser or
// sanitizer. Studio never renders the file, and exports preserve its bytes.
func validManagedPDF(data []byte) bool {
	if !managedPDFHeader.Match(data) {
		return false
	}
	body := bytes.TrimRight(data, " \r\n\t\f")
	const eof = "%%EOF"
	if !bytes.HasSuffix(body, []byte(eof)) {
		return false
	}
	trailer := bytes.TrimRight(body[:len(body)-len(eof)], " \r\n\t\f")
	const prefix = "startxref"
	i := bytes.LastIndex(trailer, []byte(prefix))
	if i < 9 || len(trailer)-i > 64 || (trailer[i-1] != '\r' && trailer[i-1] != '\n') {
		return false
	}
	raw := bytes.TrimSpace(trailer[i+len(prefix):])
	offset, err := strconv.Atoi(string(raw))
	if err != nil || offset < 9 || offset >= i || strconv.Itoa(offset) != string(raw) {
		return false
	}
	xref := body[offset:i]
	if len(xref) > 4 && bytes.HasPrefix(xref, []byte("xref")) && bytes.ContainsAny(xref[4:5], " \r\n\t\f") {
		return true
	}
	// Modern PDFs may store cross-references in an indirect stream object.
	// Check only the object header, never decompress or inspect its stream.
	return managedPDFXRefObject.Match(xref)
}
