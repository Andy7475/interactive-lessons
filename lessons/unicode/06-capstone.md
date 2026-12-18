---
title: Capstone: clean a sign-up import
description: Write eight functions that read, repair, compare, shorten and validate names from many languages, using ideas from all five lessons, and check them against 22 tests.
packages: regex
---

```python setup
import re
import unicodedata
import regex

EXPORT = "\ufeffZoë Clarke\r\nJosÃ© MÃ¼ller\r\nItâ€™s Me\r\n李小龍\r\n".encode("utf-8")
```

## The task

A web shop moves its customers from an old system to a new one. The old system exports the customer names as a file. Your task is to write eight functions that the import program uses:

| Function | What it does |
|---|---|
| `read_names(data)` | converts the bytes of the export file to a list of names |
| `fix_mojibake(text)` | repairs text that was decoded with the wrong encoding, and leaves other text unchanged |
| `same_name(a, b)` | compares two names, ignoring case and the form (composed or decomposed) of accents |
| `search_key(text)` | makes a key for search: no accents, no case, no compatibility characters |
| `shorten(text, limit)` | keeps at most `limit` characters as a user sees them |
| `lengths(text)` | counts the length of the text in four ways |
| `is_suspicious(name)` | finds names that mix look-alike scripts or contain direction override characters |
| `valid_name(name)` | accepts names in any language |

The task uses ideas from all five lessons: `str` and `bytes` (lesson 1), UTF-8, mojibake and the BOM (lesson 2), `unicodedata` and normalization (lesson 3), grapheme clusters (lesson 4) and regular expressions for any language (lesson 5).

This is the start of the export file, as bytes:

```python example
print(EXPORT[:40])
```

The file starts with the bytes `b'\xef\xbb\xbf'`. What does `EXPORT.decode("utf-8")` do with them?

```choice
- It removes them, because they are a BOM
  : The `utf-8` codec decodes the BOM as the character `U+FEFF`, and keeps it. The `utf-8-sig` codec removes it.
+ It decodes them as the character `U+FEFF` at the start of the first name
  : The first name becomes `"\ufeffZoë Clarke"`. It looks the same when printed, but it is not equal to `"Zoë Clarke"`. Decode with `"utf-8-sig"`.
- It raises `UnicodeDecodeError`
  : `EF BB BF` is valid UTF-8: it is the 3-byte form of `U+FEFF`.
```

---

## How the checks work

Every code cell in this lesson runs this setup first:

```python
import re
import unicodedata
import regex
```

It also sets `EXPORT` to the bytes of the export file. The file is UTF-8 with a BOM, and its lines end with `\r\n`.

The capstone is one exercise. When you press **Check**, the page runs all 22 checks and lists each one with ✓ or ✗. Each failed check says what your function returned and what was expected. **Show the checks** shows the test code.

The starter code has a first version of each function. Each version has a mistake of a kind that the lessons described.

Two of the names in the file are `JosÃ© MÃ¼ller` and `Itâ€™s Me`. They were encoded as UTF-8 and then decoded as cp1252 by a program in the old system. Which repair works for both, and does not change a correct name such as `Zoë Clarke`?

```choice
- `text.encode("latin-1").decode("utf-8")`
  : This repairs `JosÃ©`, but `€` is not in Latin-1, so `Itâ€™s` raises `UnicodeEncodeError`. The text was decoded as cp1252, so encode it as cp1252.
- `text.encode("cp1252").decode("utf-8")` for every name
  : This repairs both names, but `"Zoë".encode("cp1252")` gives `b'Zo\xeb'`, which is not valid UTF-8, so a correct name raises `UnicodeDecodeError`.
+ Try `text.encode("cp1252").decode("utf-8")`, and return the text unchanged if that raises `UnicodeError`
  : Mojibake from UTF-8 almost always encodes back to valid UTF-8 bytes. Correct text with accents almost never does. `UnicodeError` catches both `UnicodeEncodeError` and `UnicodeDecodeError`.
```

---

## The requirements

1. `read_names(EXPORT)` returns `["Zoë Clarke", "JosÃ© MÃ¼ller", "Itâ€™s Me", "李小龍"]`: no BOM, no `\r`, no empty names. It also works for bytes with no BOM.
2. `fix_mojibake` repairs `JosÃ© MÃ¼ller` to `José Müller` and `Itâ€™s Me` to `It’s Me`. It returns `Zoë Clarke`, `Ελένη` and `李小龍` unchanged.
3. `same_name("Straße", "STRASSE")` is `True`. `same_name` is `True` for `"Ze\u0301"` (e with a combining accent) and `"zé"`. `same_name("Ana", "Anna")` is `False`.
4. `search_key` returns lower-case text with no accents, and replaces compatibility characters: `"Ｍüller"` (with a full-width M) gives `"muller"`, and `"ﬁona"` (with the ligature `ﬁ`) gives `"fiona"`.
5. `shorten` never splits a grapheme cluster. It returns the text unchanged if it is not longer than `limit`.
6. `lengths(text)` returns a dictionary with the keys `"code_points"`, `"utf8_bytes"`, `"utf16_units"` and `"graphemes"`.
7. `is_suspicious` is `True` for a name with letters from more than one of the scripts Latin, Cyrillic and Greek, and for a name that contains a bidirectional control character (`U+202A` to `U+202E`, `U+2066` to `U+2069`). It is `False` for normal names in one script.
8. `valid_name` accepts letters and combining marks from any script, with one space, hyphen or apostrophe between parts. It rejects digits, `_`, other symbols, empty text, and two separators in a row.

```python exercise
def read_names(data):
    return data.decode("utf-8").split("\n")


def fix_mojibake(text):
    return text.encode("latin-1").decode("utf-8")


def same_name(a, b):
    return a.lower() == b.lower()


def search_key(text):
    return text.lower()


def shorten(text, limit):
    return text[:limit]


def lengths(text):
    return {
        "code_points": len(text),
        "utf8_bytes": len(text),
        "utf16_units": len(text),
        "graphemes": len(text),
    }


def is_suspicious(name):
    return not name.isascii()


def valid_name(name):
    return re.fullmatch(r"\w+(?:[ '\-]\w+)*", name) is not None


names = read_names(EXPORT)
print(names)
```

```python tests report
_BOM_EXPORT = "\ufeffZoë Clarke\r\nJosÃ© MÃ¼ller\r\nItâ€™s Me\r\n李小龍\r\n".encode("utf-8")
_FAMILY = "\U0001F468\u200d\U0001F469\u200d\U0001F467"
_SWEDEN = "\U0001F1F8\U0001F1EA"
_THUMB = "\U0001F44D\U0001F3FD"

def _call(fn, *args):
    try:
        return fn(*args)
    except Exception as e:
        args_text = ", ".join(repr(a) for a in args)
        raise AssertionError(f"{fn.__name__}({args_text}) raised {type(e).__name__}: {e}")

def test_read_bom():
    "1a. read_names removes the BOM, \\r and empty names"
    got = _call(read_names, _BOM_EXPORT)
    expected = ["Zoë Clarke", "JosÃ© MÃ¼ller", "Itâ€™s Me", "李小龍"]
    assert got == expected, (
        f"read_names(EXPORT) returned {got!r}. Expected {expected!r}.\n"
        "Decode with \"utf-8-sig\" to remove the BOM (U+FEFF). splitlines() splits on \\r\\n and \\n, "
        "and you need to leave out the empty last line."
    )

def test_read_no_bom():
    "1b. read_names works for bytes with no BOM"
    got = _call(read_names, "Ann\nBjörn\n".encode("utf-8"))
    assert got == ["Ann", "Björn"], f"Got {got!r}. Expected ['Ann', 'Björn']."

def test_mojibake_repairs():
    "2a. fix_mojibake repairs text decoded as cp1252"
    for bad, good in [("JosÃ© MÃ¼ller", "José Müller"), ("Itâ€™s Me", "It’s Me")]:
        got = _call(fix_mojibake, bad)
        assert got == good, f"fix_mojibake({bad!r}) returned {got!r}. Expected {good!r}. The text was decoded as cp1252, so encode it as cp1252."

def test_mojibake_keeps():
    "2b. fix_mojibake leaves correct text unchanged"
    for text in ["Zoë Clarke", "Ελένη", "李小龍", "plain"]:
        got = _call(fix_mojibake, text)
        assert got == text, f"fix_mojibake({text!r}) returned {got!r}. Expected the text unchanged. Return the text when the repair raises UnicodeError."

def test_same_sharp_s():
    "3a. same_name('Straße', 'STRASSE') is True"
    got = _call(same_name, "Straße", "STRASSE")
    assert got is True, f"Got {got!r}. 'Straße'.lower() keeps ß. 'Straße'.casefold() gives 'strasse'. Use casefold()."

def test_same_forms():
    "3b. same_name is True for composed and decomposed é"
    got = _call(same_name, "Ze\u0301", "zé")
    assert got is True, (
        f"Got {got!r}. 'Ze\\u0301' has 3 code points and 'zé' has 2. Normalize both names to NFC before you compare them."
    )

def test_same_different():
    "3c. same_name('Ana', 'Anna') is False"
    got = _call(same_name, "Ana", "Anna")
    assert got is False, f"Got {got!r}. Expected False."

def test_key_accents():
    "4a. search_key removes accents: 'Ångström' gives 'angstrom'"
    got = _call(search_key, "Ångström")
    assert got == "angstrom", (
        f"Got {got!r}. Expected 'angstrom'. Decompose with NFKD, then remove the characters whose category is 'Mn' (combining marks)."
    )

def test_key_compat():
    "4b. search_key replaces compatibility characters"
    for text, expected in [("Ｍüller", "muller"), ("ﬁona", "fiona")]:
        got = _call(search_key, text)
        assert got == expected, (
            f"search_key({text!r}) returned {got!r}. Expected {expected!r}. NFD does not change 'Ｍ' or 'ﬁ'. NFKD replaces them."
        )

def test_key_case():
    "4c. search_key ignores case, including ß"
    got = _call(search_key, "STRASSE") == _call(search_key, "Straße")
    assert got, f"search_key('STRASSE') is {search_key('STRASSE')!r} and search_key('Straße') is {search_key('Straße')!r}. Use casefold()."

def test_shorten_combining():
    "5a. shorten keeps combining accents with their letters"
    got = _call(shorten, "Ze\u0301bra", 2)
    assert got == "Ze\u0301", f"shorten('Ze\\u0301bra', 2) returned {got!r}. Expected 'Zé' (3 code points). text[:2] cuts the accent from the e."

def test_shorten_emoji():
    "5b. shorten does not split a family emoji or a flag"
    got = _call(shorten, "Hi " + _FAMILY + "!", 4)
    assert got == "Hi " + _FAMILY, f"shorten('Hi 👨‍👩‍👧!', 4) returned {got!r}. Expected 'Hi 👨‍👩‍👧'. Split the text into grapheme clusters with regex.findall(r'\\X', text)."
    got = _call(shorten, _SWEDEN * 3, 2)
    assert got == _SWEDEN * 2, f"shorten of three flags to 2 returned {got!r}. Expected two whole flags."

def test_shorten_short():
    "5c. shorten returns short text unchanged"
    got = _call(shorten, "abc", 10)
    assert got == "abc", f"Got {got!r}. Expected 'abc'."

def test_lengths_thumb():
    "6a. lengths of '👍🏽é': 3 code points, 10 UTF-8 bytes, 5 UTF-16 units, 2 graphemes"
    got = _call(lengths, _THUMB + "é")
    expected = {"code_points": 3, "utf8_bytes": 10, "utf16_units": 5, "graphemes": 2}
    assert got == expected, (
        f"Got {got}. Expected {expected}.\n"
        "UTF-8 bytes: len(text.encode('utf-8')). UTF-16 units: len(text.encode('utf-16-le')) // 2 "
        "(the 'le' form has no BOM). Graphemes: len(regex.findall(r'\\X', text))."
    )

def test_lengths_family():
    "6b. lengths of the family emoji: 5, 18, 8, 1"
    got = _call(lengths, _FAMILY)
    expected = {"code_points": 5, "utf8_bytes": 18, "utf16_units": 8, "graphemes": 1}
    assert got == expected, f"Got {got}. Expected {expected}. If utf16_units is 9, the count includes the 2-byte BOM of the 'utf-16' codec."

def test_suspicious_mixed():
    "7a. is_suspicious finds a Latin name with a Cyrillic а"
    name = "P\u0430ypal"
    got = _call(is_suspicious, name)
    assert got is True, (
        f"is_suspicious('P\\u0430ypal') returned {got!r}. The second letter is CYRILLIC SMALL LETTER A. "
        "Check for letters with regex.search(r'\\p{Latin}', name), and the same for Cyrillic and Greek."
    )

def test_suspicious_bidi():
    "7b. is_suspicious finds a right-to-left override character"
    name = "invoice\u202egnp.exe"
    got = _call(is_suspicious, name)
    assert got is True, f"is_suspicious('invoice\\u202egnp.exe') returned {got!r}. U+202E is RIGHT-TO-LEFT OVERRIDE. It makes the name display as 'invoiceexe.png'."

def test_suspicious_normal():
    "7c. is_suspicious is False for names in one script"
    for name in ["Zoë Clarke", "Ελένη", "Иван", "李小龍", "Paypal"]:
        got = _call(is_suspicious, name)
        assert got is False, f"is_suspicious({name!r}) returned {got!r}. Expected False. A name with non-ASCII letters from one script is normal."

def test_valid_accepts():
    "8a. valid_name accepts names in many languages"
    for name in ["Zoë", "O'Brien", "Jean-Luc", "Ann Lee", "李小龍", "Nguye\u0302\u0303n", "हिन्दी"]:
        got = _call(valid_name, name)
        assert got is True, (
            f"valid_name({name!r}) returned {got!r}. Expected True. re's \\w does not match combining marks such as the "
            "vowel signs in Hindi or a decomposed accent. Use regex with [\\p{L}\\p{M}], or normalize to NFC first."
        )

def test_valid_rejects_symbols():
    "8b. valid_name rejects digits, _ and symbols"
    for name in ["R2D2", "Ann_Lee", "<b>", "١٢٣"]:
        got = _call(valid_name, name)
        assert got is False, f"valid_name({name!r}) returned {got!r}. Expected False. \\w also matches digits from every script and '_'."

def test_valid_rejects_shape():
    "8c. valid_name rejects empty text and two separators in a row"
    for name in ["", "Ann  Lee", "-Ann", "Ann-"]:
        got = _call(valid_name, name)
        assert got is False, f"valid_name({name!r}) returned {got!r}. Expected False."

def test_returns_bool():
    "8d. valid_name returns True or False"
    got = _call(valid_name, "Zoë")
    assert isinstance(got, bool), f"valid_name returned {type(got).__name__}. Expected bool. Compare the match with None."
```

```hint
Start with the first failed check. Each message names the codec, the function or the pattern that the check needs. The lesson for each one is in the table in the next step.
```

```hint
`read_names`: `data.decode("utf-8-sig").splitlines()`, and leave out empty lines. `fix_mojibake`: put `text.encode("cp1252").decode("utf-8")` in `try`, and return `text` in `except UnicodeError`. `same_name`: `unicodedata.normalize("NFC", a).casefold()`, and the same for `b`.
```

```hint
`search_key`: `unicodedata.normalize("NFKD", text)`, keep the characters whose `unicodedata.category(ch)` is not `"Mn"`, then `casefold()`. `shorten`: `"".join(regex.findall(r"\X", text)[:limit])`.
```

```hint
`is_suspicious`: count how many of `"Latin"`, `"Cyrillic"` and `"Greek"` match `regex.search(rf"\p{{{script}}}", name)`, and check each character against the set of bidirectional control characters. `valid_name`: `regex.fullmatch(r"[\p{L}\p{M}]+(?:[ '\-][\p{L}\p{M}]+)*", name) is not None`.
```

```python solution
BIDI_CONTROLS = set("\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069")


def read_names(data):
    lines = data.decode("utf-8-sig").splitlines()
    return [line for line in lines if line]


def fix_mojibake(text):
    try:
        return text.encode("cp1252").decode("utf-8")
    except UnicodeError:
        return text


def same_name(a, b):
    return unicodedata.normalize("NFC", a).casefold() == unicodedata.normalize("NFC", b).casefold()


def search_key(text):
    decomposed = unicodedata.normalize("NFKD", text)
    no_marks = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return no_marks.casefold()


def shorten(text, limit):
    return "".join(regex.findall(r"\X", text)[:limit])


def lengths(text):
    return {
        "code_points": len(text),
        "utf8_bytes": len(text.encode("utf-8")),
        "utf16_units": len(text.encode("utf-16-le")) // 2,
        "graphemes": len(regex.findall(r"\X", text)),
    }


def is_suspicious(name):
    if any(ch in BIDI_CONTROLS for ch in name):
        return True
    scripts = [s for s in ("Latin", "Cyrillic", "Greek") if regex.search(rf"\p{{{s}}}", name)]
    return len(scripts) > 1


def valid_name(name):
    return regex.fullmatch(r"[\p{L}\p{M}]+(?:[ '\-][\p{L}\p{M}]+)*", name) is not None


names = read_names(EXPORT)
print(names)
```

---

## Which lesson each check came from

| Check | Idea | Lesson |
|---|---|---|
| 1a, 1b | decode bytes to `str` when they come in | 1, 2 |
| 1a | the BOM and `utf-8-sig` | 2 |
| 2a, 2b | mojibake, cp1252 against Latin-1, `UnicodeError` | 2 |
| 6a, 6b | UTF-8 byte counts, UTF-16 units and surrogate pairs | 2 |
| 3a, 3b, 3c, 4a, 4b, 4c | NFC, NFKD, combining marks, `casefold()` | 3 |
| 7a | letters from different scripts that look the same | 3, 5 |
| 5a, 5b, 5c, 6a, 6b | grapheme clusters with `\X`, safe shortening, four lengths | 4 |
| 7b | right-to-left override characters | 5 |
| 8a, 8b, 8c, 8d | `\w` and combining marks, `\p{L}` and `\p{M}` | 5 |

After the import, the new system rejects 3% of names with the error "name is longer than 40 characters". Your `lengths` function says that every one of these names has 40 graphemes or fewer. What do you check first?

```choice
- The fonts in the new system
  : A font decides how text is drawn. It does not change how a length limit counts characters.
+ Which length the new system counts: code points, UTF-16 units or UTF-8 bytes
  : A limit of 40 can mean 40 of any of these units. Names with accents count more UTF-8 bytes than graphemes, and emoji count more UTF-16 units. Find the unit that the new system uses, and use the same unit everywhere.
- Whether the names are normalized to NFKC
  : NFC or NFKC can change the number of code points in decomposed text, but the first question is which unit the limit counts.
```

---

## Recap

You wrote eight functions that read, repair, compare, shorten and validate names from many languages. The ideas from the course that the checks tested:

- Decode bytes when they come in. Use `utf-8-sig` for files that can start with a BOM.
- Mojibake from UTF-8 decoded as cp1252 can be repaired with `encode("cp1252").decode("utf-8")`. Correct text raises `UnicodeError`, so keep it unchanged.
- Normalize to NFC and use `casefold()` to compare text. Use NFKD and remove combining marks for a search key.
- Work with grapheme clusters (`\X`) to shorten text. Length can be code points, UTF-8 bytes, UTF-16 units or graphemes.
- Letters from different scripts can look the same. Check names for mixed scripts and for direction override characters.
- `\w` misses combining marks and matches digits and `_`. Use `\p{L}` and `\p{M}` from the `regex` package for names.

This is the end of the Unicode course.
