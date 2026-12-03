package app

import (
	"crypto/sha256"
	"encoding/base64"
	"io/fs"
	"regexp"
	"strings"
)

// turnstileOrigin serves the sign-up challenge script and its iframe.
const turnstileOrigin = "https://challenges.cloudflare.com"

// scriptTag matches <script> elements, capturing attributes and body.
var scriptTag = regexp.MustCompile(`(?is)<script(\s[^>]*)?>(.*?)</script>`)

// buildCSP returns the Content-Security-Policy for the app. Inline scripts in
// the built index.html (the pre-paint theme snippet) are allowed by hash,
// computed here so the policy can't drift from the build.
//
// style-src allows 'unsafe-inline' because the Turnstile widget sets style
// attributes; inline styles can't run script, so the XSS protection comes
// from script-src.
func buildCSP(web fs.FS) string {
	scripts := []string{"'self'", turnstileOrigin}
	if web != nil {
		if b, err := fs.ReadFile(web, "index.html"); err == nil {
			for _, m := range scriptTag.FindAllSubmatch(b, -1) {
				if strings.Contains(strings.ToLower(string(m[1])), "src=") {
					continue
				}
				sum := sha256.Sum256(m[2])
				scripts = append(scripts, "'sha256-"+base64.StdEncoding.EncodeToString(sum[:])+"'")
			}
		}
	}
	return strings.Join([]string{
		"default-src 'self'",
		"script-src " + strings.Join(scripts, " "),
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data:",
		"font-src 'self'",
		"connect-src 'self'",
		"frame-src " + turnstileOrigin,
		"object-src 'none'",
		"base-uri 'none'",
		"form-action 'self'",
		"frame-ancestors 'none'",
	}, "; ")
}
