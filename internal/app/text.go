package app

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// maxCombiningRun caps consecutive combining marks after one base character.
// Real text needs few (Vietnamese two, Indic and Thai stacks three or four,
// keycap emoji two); "zalgo" text piles on dozens to spill over other lines.
const maxCombiningRun = 4

// cleanText removes characters that make user text display misleadingly:
// invalid UTF-8, control characters other than newline and tab, invisible
// format characters (bidi overrides and isolates, zero-width spaces, BOMs,
// soft hyphens, Unicode tag characters) and private-use characters. Zero-width
// joiners and non-joiners stay, since emoji sequences and some scripts need
// them. Runs of combining marks are capped at maxCombiningRun. Line endings
// are normalized to \n.
func cleanText(s string) string {
	s = strings.ToValidUTF8(s, "")
	var b strings.Builder
	b.Grow(len(s))
	marks := 0
	for i, r := range s {
		switch {
		case r == '\r':
			// \r\n becomes \n; a lone \r is a line break too.
			if next, _ := utf8.DecodeRuneInString(s[i+1:]); next != '\n' {
				b.WriteByte('\n')
			}
			marks = 0
			continue
		case r == '\u2028' || r == '\u2029':
			b.WriteByte('\n')
			marks = 0
			continue
		case r == '\n' || r == '\t' || r == '\u200c' || r == '\u200d':
		case unicode.Is(unicode.Cc, r), unicode.Is(unicode.Cf, r), unicode.Is(unicode.Co, r):
			continue
		case unicode.In(r, unicode.Mn, unicode.Me):
			if marks >= maxCombiningRun {
				continue
			}
			marks++
			b.WriteRune(r)
			continue
		}
		marks = 0
		b.WriteRune(r)
	}
	return b.String()
}
