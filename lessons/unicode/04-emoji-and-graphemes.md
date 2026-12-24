---
title: Emoji and grapheme clusters
description: Emoji sequences (skin tones, variation selectors, ZWJ, flags), grapheme clusters with the regex package, safe slicing and reversing, and the different ways to count length.
packages: regex
font-toggle: flags
---

```python setup
import unicodedata
import regex

def show(text):
    print(repr(text), "len", len(text))
    for ch in text:
        print(f"   U+{ord(ch):04X}", unicodedata.name(ch, "<no name>"))
```

## The question

What does `len("👍🏽")` return? The string is one thumbs-up emoji with a medium skin tone.

```choice
- 1
  : It is shown as one emoji, but Python's `len()` counts code points, and this emoji has more than one.
+ 2
  : It is two code points: `👍` (`U+1F44D`) and a skin tone modifier (`U+1F3FD`). The font draws the two as one picture.
- 4
  : 4 is the number of UTF-16 code units (each of the two code points is above `U+FFFF`). `len()` counts code points.
- 8
  : 8 is the number of UTF-8 bytes. `len()` of a `str` counts code points.
```

---

## Inside some emoji

The setup of this lesson defines `show(text)`, which prints the length and the name of each code point.

```python example
show("👍🏽")
show("❤️")
show("🇸🇪")
show("👨‍👩‍👧")
show("1️⃣")
```

Many emoji are a **sequence** of code points that a font draws as one picture:

| Part | Code points | Effect |
|---|---|---|
| Skin tone modifier | `U+1F3FB`–`U+1F3FF` | Changes the skin colour of the emoji before it. |
| Variation selector 16 | `U+FE0F` | Asks for the colour emoji form of the character before it. `U+FE0E` asks for the plain text form. `❤` without it can show as a black text heart. |
| Zero width joiner (ZWJ) | `U+200D` | Joins two emoji into one picture, if the font has a picture for the pair. |
| Regional indicators | `U+1F1E6`–`U+1F1FF` | 26 symbols for `A` to `Z`. Two of them form a flag, by the two-letter country code. On Windows, Chrome and Edge show the two letters instead of the flag. The button **Flags: system font** next to each example switches the page to a web font that has flag pictures. A later step explains both. |
| Keycap | `U+20E3` | Draws a key around the character before it, such as `1`. |

The family emoji is five code points:

```mermaid
flowchart LR
    M["👨 MAN<br/>U+1F468"] --> Z1["ZWJ<br/>U+200D"] --> W["👩 WOMAN<br/>U+1F469"] --> Z2["ZWJ<br/>U+200D"] --> G["👧 GIRL<br/>U+1F467"]
```

---

## Check: when the font has no picture

A phone shows `👨‍👩‍👧` as one family picture. A program with an older font receives the same five code points. What does it show?

```choice
+ The three people next to each other: `👨👩👧`
  : A ZWJ has no picture of its own. If the font has no picture for the whole sequence, the program shows each emoji in the sequence. The text is unchanged.
- One empty box, because the sequence is invalid
  : The sequence is valid. Each part is an emoji that older fonts have, so the program can show the parts.
- An error when the program reads the text
  : The text is valid Unicode. Only the drawing depends on the font.
```

This is also why the same message can look different on two phones. The code points are the same. The fonts are different.

---

## Flags on Windows

On Windows, `🇸🇪` usually shows as two letters, `S` and `E`, in Chrome, Edge and most other programs. The text is correct: the two code points are the regional indicators for `S` and `E`. Copy the same text to a phone or a Mac, and it shows the Swedish flag.

The cause is the font. Windows draws emoji with its own font, Segoe UI Emoji. That font has a picture for each single regional indicator (a letter in a box), but no pictures for the pairs that make country flags. Firefox includes its own emoji font, Twemoji Mozilla, which has the flags, so Firefox on Windows shows flags.

### How a browser chooses a font for each character

The CSS property `font-family` is a list of fonts. For each character, the browser uses the first font in the list that has a picture (a **glyph**) for that character. If no font in the list has one, the browser tries the fonts installed on the system.

So a web page can show flags on Windows if it gives the browser a font that has flag glyphs, and lists that font before any font that draws the letters.

### The fix in CSS

```css
@font-face {
  font-family: "Twemoji Country Flags";
  src: url("fonts/TwemojiCountryFlags.woff2") format("woff2");
  unicode-range: U+1F1E6-1F1FF, U+1F3F4, U+E0062-E007F;
  font-display: swap;
}

body {
  font-family: "Twemoji Country Flags", system-ui, sans-serif;
}
```

- `@font-face` defines a web font: a font file that the browser downloads from the site.
- `unicode-range` lists the code points that the font is used for: the regional indicators, the black flag `U+1F3F4`, and the tag characters for the England, Scotland and Wales flags. The browser downloads the file only when the page contains one of these code points, and uses the next font in the list for every other character.
- `font-display: swap` shows the text in the next font while the file downloads, then changes to the web font.
- The `body` rule puts the flag font first. Other characters are not in its `unicode-range`, so they use `system-ui`.

The npm package `country-flag-emoji-polyfill` contains this font (77 kB, with flag pictures from Twitter's Twemoji set) and a short script. The script draws a flag on a hidden canvas to test whether the system can draw flags. It adds the `@font-face` rule only if the system cannot, so Mac and phone users do not download the file.

### Try it on this page

This page has the `@font-face` rule above. The button next to each example in this lesson adds the class `flag-font` to the page's `<body>`, or removes it. This CSS rule then puts the flag font first in the list:

```css
body.flag-font {
  font-family: "Twemoji Country Flags", system-ui, sans-serif;
}
```

The button shows **Flags: system font** when the class is off, and **Flags: web font (on)** when it is on. Run this code, then press the button and look at the output again. On Windows in Chrome or Edge, the letters change to flags. On a Mac or a phone, the flags change from the system's design to the Twemoji design.

```python example
print("🇸🇪 🇳🇴 🇬🇧 🇯🇵 🇧🇷")
print("\U0001F3F4\U000E0067\U000E0062\U000E0073\U000E0063\U000E0074\U000E007F")  # the flag of Scotland (tag sequence)
```

### Other choices

| Approach | Result |
|---|---|
| A flag-only web font, as above | Flags look the same everywhere. Other emoji keep the system's design. Small download. |
| A full colour emoji web font, such as Noto Color Emoji | All emoji look the same on every system. Larger download, although `unicode-range` splits it into parts. |
| Images instead of emoji, for example SVG flag files in a country picker | Full control of size and design. The flag is no longer text, so give each image an `alt` text, such as "Sweden". |

Whichever you choose, test the page on Windows. The text is the same on every system, so a test on a Mac does not show this problem.

A page has this CSS, and the `@font-face` rule from above:

```css
body {
  font-family: "Segoe UI", "Segoe UI Emoji", "Twemoji Country Flags", sans-serif;
}
```

On Windows, flags still show as letters. Why?

```choice
- The font file is not downloaded, because `unicode-range` blocks it
  : `unicode-range` causes a download when the page contains one of the listed code points. The flag code points are in the list.
+ Segoe UI Emoji comes first in the list and has a glyph for each regional indicator, so the browser uses it
  : The browser takes the first font that has a glyph for the character. Segoe UI Emoji has letter glyphs for the regional indicators, so the flag font is never reached. Move `"Twemoji Country Flags"` to the start of the list.
- Windows browsers cannot show colour web fonts
  : Chrome, Edge and Firefox on Windows show colour fonts. The order of the list is the problem.
```

---

## Build a flag

A flag is two regional indicator symbols. The symbol for the letter `A` is `U+1F1E6`, for `B` is `U+1F1E7`, and so on to `Z`. So the symbol for a letter `c` is `chr(0x1F1E6 + ord(c) - ord("A"))`.

This function should return the flag for a two-letter country code. It works for `"SE"` but not for `"jp"`: the formula expects upper case letters. Fix it.

```python exercise
def flag(country_code):
    return "".join(chr(0x1F1E6 + ord(c) - ord("A")) for c in country_code)

print(flag("SE"), flag("jp"))
```

```python tests
def test_sweden():
    "SE gives the Swedish flag"
    got = flag("SE")
    assert got == "\U0001F1F8\U0001F1EA", f'flag("SE") returned {got!r}. Expected 🇸🇪.'

def test_lower_case():
    "jp gives the Japanese flag"
    got = flag("jp")
    assert got == "\U0001F1EF\U0001F1F5", f'flag("jp") returned {[hex(ord(c)) for c in got]}. Expected 🇯🇵 (0x1f1ef, 0x1f1f5). Change the code to upper case first.'
```

```hint
Lower case `j` is 32 more than `J`, so the formula gives a code point 32 too high.
```

```hint
Loop over `country_code.upper()`.
```

```python solution
def flag(country_code):
    return "".join(chr(0x1F1E6 + ord(c) - ord("A")) for c in country_code.upper())

print(flag("SE"), flag("jp"))
```

England, Scotland and Wales have flags too. They use a different method: a black flag followed by invisible **tag characters** that spell `gbeng`, `gbsct` or `gbwls`. This prints the code points of the flag of Scotland:

```python example
show("\U0001F3F4\U000E0067\U000E0062\U000E0073\U000E0063\U000E0074\U000E007F")
```

---

## Grapheme clusters

A user reads `👍🏽`, `🇸🇪`, `👨‍👩‍👧` and `é` (written as `e` + `U+0301`) as one character each. Unicode calls this unit a **grapheme cluster**. The rules that group code points into grapheme clusters are in Unicode Standard Annex #29. The same rules join the parts of a Korean syllable written as jamo, and some letter combinations in Hindi and other Indian scripts.

Python's `str` has no grapheme function. The third-party package `regex` (installed with `pip install regex`) has one. `regex` works like the standard `re` module and adds more features. In `regex`, the pattern `\X` matches one grapheme cluster.

```python example
import regex

for text in ["👍🏽", "🇸🇪🇳🇴", "👨‍👩‍👧", "cafe\u0301", "नमस्ते"]:
    clusters = regex.findall(r"\X", text)
    print(text, "code points:", len(text), "graphemes:", len(clusters), clusters)
```

`नमस्ते` (the Hindi greeting "namaste") is 6 code points and 3 grapheme clusters. The last cluster, `स्ते`, is 4 code points. The grapheme rules change with new Unicode versions, so `\X` in a newer version of `regex` can give a different result for some scripts.

How many grapheme clusters does `"🇸🇪🇳🇴"` have? (Sweden and Norway.)

```choice
- 1
  : Flags are not joined to each other. Regional indicators are grouped in pairs, from the start of the text.
+ 2
  : The four regional indicators are grouped as two pairs: `🇸🇪` and `🇳🇴`.
- 4
  : 4 is the number of code points. Each pair of regional indicators is one cluster.
```

---

## Slicing and reversing break clusters

Indexes and slices of a `str` count code points. A slice can cut a grapheme cluster into parts.

```python example
print("👍🏽"[:1])              # the thumb loses its skin tone
print("🇸🇪🇳🇴"[1:3])           # E + N: not a flag, shown as two letters
print("🇸🇪"[::-1])             # S E reversed is E S: the flag of Spain
print(repr("cafe\u0301"[::-1]))  # the accent is now first
show("cafe\u0301"[::-1])       # the code points, in order
```

The text still contains valid code points, so there is no error. The output is wrong.

The last two lines need a closer look. After the reverse, the combining accent `U+0301` is the first code point, and the `e` comes after it. The accent is drawn on the character before it. In the output of `repr()`, the character before it is the opening quote `'`, so the accent is drawn over the quote. Depending on the font, it can look as if it is over the `e` next to the quote. `show()` lists the code points, which shows the true order: the accent, then `e`, `f`, `a`, `c`.

---

## Shorten text safely

This function should return `text` unchanged if it has at most `n` grapheme clusters. Otherwise it should return the first `n` grapheme clusters, followed by `…`.

The starter uses `len()` and a slice, so it counts code points. Fix it with `regex.findall(r"\X", text)`.

```python exercise
def truncate(text, n):
    if len(text) <= n:
        return text
    return text[:n] + "…"

print(truncate("👍🏽👍🏽👍🏽", 2))
```

```python tests
def test_emoji():
    "keeps whole emoji"
    got = truncate("👍🏽👍🏽👍🏽", 2)
    assert got == "👍🏽👍🏽…", f'truncate("👍🏽👍🏽👍🏽", 2) returned {got!r}. Expected "👍🏽👍🏽…".'

def test_no_cut_needed():
    "text that fits is unchanged"
    got = truncate("Hi 🇸🇪", 4)
    assert got == "Hi 🇸🇪", f'truncate("Hi 🇸🇪", 4) returned {got!r}. The text is 4 grapheme clusters, so it fits.'

def test_combining_mark():
    "an accent stays with its letter"
    got = truncate("cafe\u0301 au lait", 4)
    assert got == "cafe\u0301…", f'truncate("cafe\\u0301 au lait", 4) returned {got!r}. Expected "cafe\\u0301…".'

def test_plain():
    "plain text is cut after n characters"
    got = truncate("abcdef", 3)
    assert got == "abc…", f'truncate("abcdef", 3) returned {got!r}. Expected "abc…".'
```

```hint
Make a list of clusters first: `clusters = regex.findall(r"\X", text)`. Use it for the length and the slice.
```

```hint
`if len(clusters) <= n: return text`, then `return "".join(clusters[:n]) + "…"`.
```

```python solution
def truncate(text, n):
    clusters = regex.findall(r"\X", text)
    if len(clusters) <= n:
        return text
    return "".join(clusters[:n]) + "…"

print(truncate("👍🏽👍🏽👍🏽", 2))
```

---

## Reverse text safely

This function should reverse the order of the grapheme clusters, and keep each cluster unchanged. Fix it.

```python exercise
def reverse_text(text):
    return text[::-1]

print(reverse_text("🇸🇪🇬🇧"))
```

```python tests
def test_flags():
    "flags stay the same flags"
    got = reverse_text("🇸🇪🇬🇧")
    assert got == "🇬🇧🇸🇪", f'reverse_text("🇸🇪🇬🇧") returned {got!r}. Expected "🇬🇧🇸🇪".'

def test_accent():
    "an accent stays after its letter"
    got = reverse_text("cafe\u0301")
    assert got == "e\u0301fac", f'reverse_text("cafe\\u0301") returned {got!r}. Expected "e\\u0301fac".'

def test_plain():
    "plain text is reversed"
    assert reverse_text("abc") == "cba", "reverse_text('abc') must return 'cba'."
```

```hint
Split the text into grapheme clusters, reverse the list, and join it.
```

```hint
`"".join(reversed(regex.findall(r"\X", text)))`
```

```python solution
def reverse_text(text):
    return "".join(reversed(regex.findall(r"\X", text)))

print(reverse_text("🇸🇪🇬🇧"))
```

---

## Four ways to count length

The "length" of a text depends on what is counted, and different systems count different things:

| Count | In Python | Used by |
|---|---|---|
| Code points | `len(text)` | Python, PostgreSQL `char_length` |
| UTF-16 code units | `len(text.encode("utf-16-le")) // 2` | JavaScript `.length`, Java, C#, Excel |
| UTF-8 bytes | `len(text.encode("utf-8"))` | File sizes, network limits, many file systems (255 bytes for a file name) |
| Grapheme clusters | `len(regex.findall(r"\X", text))` | What a person counts |

This function should return all four counts. The UTF-16 count is wrong: the codec `"utf-16"` adds a 2-byte BOM. Fix it.

```python exercise
def lengths(text):
    return {
        "code_points": len(text),
        "utf16_units": len(text.encode("utf-16")) // 2,
        "utf8_bytes": len(text.encode("utf-8")),
        "graphemes": len(regex.findall(r"\X", text)),
    }

print(lengths("👨‍👩‍👧"))
```

```python tests
def test_ascii():
    "for ASCII text all four counts are the same"
    got = lengths("abc")
    want = {"code_points": 3, "utf16_units": 3, "utf8_bytes": 3, "graphemes": 3}
    assert got == want, f'lengths("abc") returned {got}. Expected {want}.'

def test_family():
    "the family emoji"
    got = lengths("👨‍👩‍👧")
    want = {"code_points": 5, "utf16_units": 8, "utf8_bytes": 18, "graphemes": 1}
    assert got == want, f'lengths("👨‍👩‍👧") returned {got}. Expected {want}.'

def test_empty():
    "empty text has length 0 in every count"
    got = lengths("")
    want = {"code_points": 0, "utf16_units": 0, "utf8_bytes": 0, "graphemes": 0}
    assert got == want, f'lengths("") returned {got}. Expected {want}.'
```

```hint
Use a UTF-16 codec that states the byte order. Those codecs do not write a BOM.
```

```hint
`len(text.encode("utf-16-le")) // 2`
```

```python solution
def lengths(text):
    return {
        "code_points": len(text),
        "utf16_units": len(text.encode("utf-16-le")) // 2,
        "utf8_bytes": len(text.encode("utf-8")),
        "graphemes": len(regex.findall(r"\X", text)),
    }

print(lengths("👨‍👩‍👧"))
```

---

## Scenario: a length limit that two systems disagree on

A comment form allows 280 characters. The web page checks the limit in JavaScript with `comment.length <= 280`. The API checks it again in Python with `len(comment) <= 280`, and the database column is `VARCHAR(280)` in PostgreSQL.

Users report two problems. Comments with many emoji are rejected by the web page, although they are shorter than 280 characters on screen. Some comments with many flags pass the web page, but the counter on the page shows a number that users do not agree with.

What do you do?

```choice
- Count UTF-8 bytes everywhere, because bytes are what is stored
  : PostgreSQL `VARCHAR(n)` counts characters (code points), not bytes. Users also cannot predict a byte count.
+ Choose one definition of a character for the rule, and count it the same way in every place
  : The web page counts UTF-16 units, so each emoji counts as 2 or more. Python and PostgreSQL count code points. For a limit that users see, grapheme clusters match what they count. In JavaScript `Intl.Segmenter` counts them, and in Python `regex` with `\X`. Keep the storage limit high enough for the largest number of code points that the rule allows.
- Remove the check from the web page and keep the Python check
  : The two checks would then agree, but the user gets no feedback until the API rejects the comment, and a flag still counts as 2.
- Strip emoji from comments
  : This changes what users wrote, and it does not fix the counts for other text, such as accents in NFD.
```

---

## Which characters are emoji?

There is no single category for emoji. Most emoji are `So`, skin tone modifiers are `Sk`, and the variation selector is `Mn`. Unicode defines extra properties for emoji, and `regex` can match them with `\p{...}`:

| Pattern | Matches |
|---|---|
| `\p{Extended_Pictographic}` | Pictures and symbols that are or may become emoji, including `©` and `™` |
| `\p{Emoji_Presentation}` | Characters that show as colour emoji by default |
| `\p{Regional_Indicator}` | The 26 flag letters |
| `\p{Emoji}` | All emoji characters, including `0`–`9`, `#` and `*`, because they can start a keycap sequence |

```python example
text = "© 1 # 👍 ❤ 🇸"
for name in ["Extended_Pictographic", "Emoji_Presentation", "Regional_Indicator", "Emoji"]:
    print(name, regex.findall(rf"\p{{{name}}}", text))
```

---

## Remove emoji

This function should remove every emoji from text, including its skin tone, variation selector and ZWJ parts. It removes code points with the category `So`, which leaves the other parts of each sequence.

Fix it so that it works on grapheme clusters. `regex.sub(pattern, function, text)` calls `function` with each match and replaces the match with the value that the function returns. Remove a cluster if it contains `\p{Extended_Pictographic}` or `\p{Regional_Indicator}`.

```python exercise
def remove_emoji(text):
    return "".join(ch for ch in text if unicodedata.category(ch) != "So")

print(repr(remove_emoji("Nice 👍🏽!")))
```

```python tests
def test_skin_tone():
    "removes an emoji with a skin tone"
    got = remove_emoji("Nice 👍🏽!")
    assert got == "Nice !", f'remove_emoji("Nice 👍🏽!") returned {got!r}. Expected "Nice !".'

def test_zwj():
    "removes a ZWJ sequence"
    got = remove_emoji("Hi 👨‍👩‍👧")
    assert got == "Hi ", f'remove_emoji("Hi 👨‍👩‍👧") returned {got!r}. Expected "Hi ".'

def test_heart():
    "removes the variation selector"
    got = remove_emoji("Tack ❤️")
    assert got == "Tack ", f'remove_emoji("Tack ❤️") returned {got!r}. Expected "Tack ".'

def test_flag_and_accents():
    "removes a flag and keeps accents"
    got = remove_emoji("🇸🇪 Malmö")
    assert got == " Malmö", f'remove_emoji("🇸🇪 Malmö") returned {got!r}. Expected " Malmö".'
```

```hint
Use `regex.sub(r"\X", keep_or_remove, text)`. Inside `keep_or_remove(match)`, `match.group()` is the cluster.
```

```hint
Return `""` if `regex.search(r"\p{Extended_Pictographic}|\p{Regional_Indicator}", cluster)` finds something. Otherwise return the cluster.
```

```python solution
def remove_emoji(text):
    def keep_or_remove(match):
        cluster = match.group()
        if regex.search(r"\p{Extended_Pictographic}|\p{Regional_Indicator}", cluster):
            return ""
        return cluster
    return regex.sub(r"\X", keep_or_remove, text)

print(repr(remove_emoji("Nice 👍🏽!")))
```

This also removes `©` and `™`, which are `Extended_Pictographic`. Decide whether that is what you want.

---

## Puzzle: count reactions

A chat app stores reactions as one string, separated by spaces. A thumbs-up with any skin tone counts as a thumbs-up, and `❤️` counts the same as `❤`.

This function should return a dictionary from each base emoji to its count. For each grapheme cluster that is not whitespace, remove the skin tone modifiers (`U+1F3FB` to `U+1F3FF`) and `U+FE0F`, then count the result.

The starter counts code points, so it counts the modifiers and the variation selector as separate reactions. Fix it.

```python exercise
def count_reactions(text):
    counts = {}
    for ch in text:
        if not ch.isspace():
            counts[ch] = counts.get(ch, 0) + 1
    return counts

print(count_reactions("👍🏽 👍 👍🏿 ❤️ ❤"))
```

```python tests
def test_skin_tones_and_hearts():
    "skin tones and variation selectors are merged"
    got = count_reactions("👍🏽 👍 👍🏿 ❤️ ❤")
    want = {"👍": 3, "❤": 2}
    assert got == want, f"The result was {got}. Expected {want}."

def test_family_is_one_reaction():
    "a ZWJ sequence is one reaction"
    got = count_reactions("👨‍👩‍👧 👨‍👩‍👧")
    want = {"👨‍👩‍👧": 2}
    assert got == want, f"The result was {got}. Expected {want}."

def test_empty():
    "no reactions gives an empty dictionary"
    assert count_reactions("") == {}, "count_reactions('') must return {}."
```

```hint
Loop over `regex.findall(r"\X", text)` instead of over `text`.
```

```hint
For each cluster, build `base = "".join(ch for ch in cluster if not ("\U0001F3FB" <= ch <= "\U0001F3FF" or ch == "\uFE0F"))`, then count `base`.
```

```python solution
def count_reactions(text):
    counts = {}
    for cluster in regex.findall(r"\X", text):
        if cluster.isspace():
            continue
        base = "".join(ch for ch in cluster if not ("\U0001F3FB" <= ch <= "\U0001F3FF" or ch == "\uFE0F"))
        counts[base] = counts.get(base, 0) + 1
    return counts

print(count_reactions("👍🏽 👍 👍🏿 ❤️ ❤"))
```

---

## Recap

- Many emoji are sequences of code points: skin tone modifiers, variation selector 16 (`U+FE0F`), ZWJ (`U+200D`) joins, regional indicator pairs for flags, and keycaps.
- The font decides how a sequence is drawn. Without a picture for a ZWJ sequence, the parts are shown next to each other.
- A grapheme cluster is what a user reads as one character. `regex.findall(r"\X", text)` splits text into grapheme clusters.
- Slicing and reversing a `str` work on code points and can break clusters. Use grapheme clusters to shorten or reverse text.
- Length can mean code points (Python), UTF-16 units (JavaScript), UTF-8 bytes, or grapheme clusters. Use one definition for a rule, everywhere.
- `regex` matches emoji properties such as `\p{Extended_Pictographic}` and `\p{Regional_Indicator}`. Work on whole clusters to remove or count emoji.
