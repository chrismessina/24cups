package app

import (
	"strings"
	"testing"
	"testing/fstest"
)

func TestCleanText(t *testing.T) {
	cases := []struct{ name, in, want string }{
		{"plain", "Bright, juicy 🍓", "Bright, juicy 🍓"},
		{"newlines and tabs kept", "a\n\tb", "a\n\tb"},
		{"crlf normalized", "a\r\nb\rc", "a\nb\nc"},
		{"line separators", "a\u2028b\u2029c", "a\nb\nc"},
		{"controls dropped", "a\x00b\x07c\x1bd\u0085e", "abcde"},
		{"bidi override dropped", "admin\u202egnp.exe", "admingnp.exe"},
		{"bidi isolates dropped", "\u2066x\u2069", "x"},
		{"zero-width space and bom dropped", "a\u200bb\ufeffc", "abc"},
		{"soft hyphen dropped", "co\u00adffee", "coffee"},
		{"tag characters dropped", "hi\U000E0041\U000E0042", "hi"},
		{"private use dropped", "a\ue000b", "ab"},
		{"invalid utf8 dropped", "a\xffb", "ab"},
		{"zwj emoji kept", "👨\u200d👩\u200d👧", "👨\u200d👩\u200d👧"},
		{"zwnj kept", "می\u200cخواهم", "می\u200cخواهم"},
		{"keycap kept", "1\ufe0f\u20e3", "1\ufe0f\u20e3"},
		{"vietnamese kept", "cà phê sữa đá", "cà phê sữa đá"},
		{"decomposed vietnamese kept", "e\u0302\u0301", "e\u0302\u0301"},
		{"devanagari kept", "कॉफ\u093cी", "कॉफ\u093cी"},
		{"zalgo capped", "z" + strings.Repeat("\u0336", 30) + "a", "z" + strings.Repeat("\u0336", maxCombiningRun) + "a"},
	}
	for _, c := range cases {
		if got := cleanText(c.in); got != c.want {
			t.Errorf("%s: cleanText(%q) = %q, want %q", c.name, c.in, got, c.want)
		}
	}
}

func TestTrimMaxCleansBeforeCounting(t *testing.T) {
	// Invisible padding mustn't count toward the limit or survive trimming.
	got, err := trimMax("name", "\u200b Kim \u202e", 3)
	if err != nil || got != "Kim" {
		t.Fatalf("trimMax = %q, %v", got, err)
	}
}

func TestBuildCSPHashesInlineScripts(t *testing.T) {
	web := fstest.MapFS{"index.html": {Data: []byte(`<head><script>alert(1)</script>` +
		`<script type="module" crossorigin src="/assets/x.js"></script></head>`)}}
	csp := buildCSP(web)
	// echo -n 'alert(1)' | openssl dgst -sha256 -binary | base64
	if !strings.Contains(csp, "'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='") {
		t.Errorf("inline script hash missing: %s", csp)
	}
	if strings.Count(csp, "sha256-") != 1 {
		t.Errorf("external script should not be hashed: %s", csp)
	}
	for _, d := range []string{"object-src 'none'", "frame-ancestors 'none'", "frame-src " + turnstileOrigin} {
		if !strings.Contains(csp, d) {
			t.Errorf("missing %q: %s", d, csp)
		}
	}
}
