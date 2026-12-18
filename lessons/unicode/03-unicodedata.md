---
title: unicodedata: names, categories and normalization
description: Character names and categories, combining marks, the four normalization forms, removing accents, case folding, numeric characters and look-alike letters.
---

```python setup
import unicodedata
```

## The question

These two strings both print as `café`. The second one was copied from a file name on a Mac.

```python example
a = "caf\u00e9"
b = "cafe\u0301"
print(a, b)
print(a == b)
```

What does `len(b)` return?

```choice
- 4
  : Both strings print as 4 letters, but `b` has 5 code points: `c`, `a`, `f`, `e`, and `U+0301`.
+ 5
  : `b` is `e` followed by `U+0301`, a code point that adds an acute accent to the character before it. So `b` has 5 code points and `a` has 4. This is why `a == b` is `False`.
- 6
  : `\u0301` is one code point, written with 6 characters in the source code.
```

This lesson uses the module `unicodedata` from the standard library. It gives access to the Unicode Character Database: the name, category and other properties of every code point.

```python
import unicodedata
```

---

## Names

Every assigned character has an official name. `unicodedata.name(ch)` returns it, and `unicodedata.lookup(name)` returns the character for a name. Printing the names is the quickest way to see what a string really contains.

```python example
for ch in "cafe\u0301":
    print(f"U+{ord(ch):04X}", unicodedata.name(ch))

print(unicodedata.lookup("SNOWMAN"))
print("\N{SNOWMAN}")
```

Control characters such as `\n` and `\t` have no name. For them, `name(ch)` raises `ValueError`. `name(ch, default)` returns `default` instead.

```python example
print(unicodedata.name("\n", "<no name>"))
try:
    unicodedata.name("\n")
except ValueError as err:
    print("ValueError:", err)
```

---

## Describe each character

This function should return one line for each character: the code point in `U+` form, a space, and the name. Characters without a name should show `<no name>`.

It raises `ValueError` for `\n`. Fix it.

```python exercise
def describe(text):
    return [f"U+{ord(ch):04X} {unicodedata.name(ch)}" for ch in text]

for line in describe("Hi\n"):
    print(line)
```

```python tests
def test_letters():
    "letters show their names"
    got = describe("é")
    assert got == ["U+00E9 LATIN SMALL LETTER E WITH ACUTE"], f'describe("é") returned {got}.'

def test_control():
    "a new line shows <no name>"
    got = describe("a\n")
    want = ["U+0061 LATIN SMALL LETTER A", "U+000A <no name>"]
    assert got == want, f'describe("a\\n") returned {got}. Expected {want}.'
```

```hint
`unicodedata.name()` takes a second argument.
```

```hint
`unicodedata.name(ch, "<no name>")`
```

```python solution
def describe(text):
    return [f"U+{ord(ch):04X} {unicodedata.name(ch, '<no name>')}" for ch in text]

for line in describe("Hi\n"):
    print(line)
```

---

## Categories

Every code point has a **general category**: two letters. The first letter is the main group.

| Category | Meaning | Examples |
|---|---|---|
| `Lu`, `Ll`, `Lt` | Letter: upper case, lower case, title case | `A`, `a`, `ǅ` |
| `Lm`, `Lo` | Letter: modifier, other (no case) | `ʰ`, `中`, `א` |
| `Mn`, `Mc`, `Me` | Mark: combines with the character before it | `U+0301` |
| `Nd` | Number: decimal digit | `5`, `٣` |
| `Nl`, `No` | Number: letter, other | `Ⅻ`, `½`, `²` |
| `P*` | Punctuation | `,`, `!`, `«` |
| `S*` | Symbol: `Sm` maths, `Sc` currency, `So` other | `+`, `€`, `©` |
| `Z*` | Separator: `Zs` space | ` ` |
| `Cc`, `Cf` | Control, format (not printed) | `\n`, `U+200D` |
| `Cn` | Not assigned | |

`unicodedata.category(ch)` returns the category.

```python example
for ch in "aÉ中5٣½ ,!€\u0301\u200d\n":
    print(repr(ch), unicodedata.category(ch), unicodedata.name(ch, "<no name>"))
```

What is the category of `中`?

```choice
- `Ll`
  : `Ll` is a lower case letter. Chinese characters have no upper or lower case.
+ `Lo`
  : "Letter, other" is the category for letters without case: Chinese, Japanese, Hebrew, Arabic, Thai and many other scripts. Code that checks for letters with `category(ch) in ("Lu", "Ll")` misses all of them. Check `category(ch).startswith("L")` instead.
- `So`
  : `So` is "Symbol, other", for example `©` and most emoji. `中` is a letter of a writing system.
```

---

## Combining marks and normalization

A **combining mark** (category `M*`) is a code point that is drawn on, under, or after the character before it. `unicodedata.combining(ch)` returns a number above 0 for most combining marks, and 0 for other characters.

Unicode has many characters in two forms: one precomposed code point, and a base letter followed by combining marks. Both forms are equal in meaning. Unicode calls them **canonically equivalent**.

```mermaid
flowchart LR
    A["é<br/>U+00E9<br/>(composed)"] -- "NFD" --> B["e U+0065<br/>+ U+0301 COMBINING ACUTE ACCENT<br/>(decomposed)"]
    B -- "NFC" --> A
```

**Normalization** converts text to one chosen form, so that equivalent strings have the same code points.

- **NFC** composes: it uses precomposed characters where they exist.
- **NFD** decomposes: it splits characters into a base and combining marks.

`unicodedata.normalize(form, text)` converts. `unicodedata.is_normalized(form, text)` checks.

```python example
a = "caf\u00e9"
b = "cafe\u0301"
for form in ["NFC", "NFD"]:
    na = unicodedata.normalize(form, a)
    nb = unicodedata.normalize(form, b)
    print(form, na == nb, len(na), [f"U+{ord(c):04X}" for c in na])

print(unicodedata.is_normalized("NFC", b))
```

NFC also replaces some duplicate code points. For example, the Angstrom sign `Å` (`U+212B`) becomes the letter `Å` (`U+00C5`).

---

## Compare text after normalization

NFD text is common. The old Mac file system (HFS+) stored file names in NFD, so file names from Macs are often NFD. Text copied from some PDF files is also NFD. Most other sources produce NFC. If you compare or look up strings from two sources, normalize both first. Most systems store NFC.

This function should return `True` if two strings are canonically equivalent. Fix it.

```python exercise
def same_text(a, b):
    return a == b

print(same_text("Malm\u00f6", "Malmo\u0308"))
```

```python tests
def test_equal():
    "equal strings are the same"
    assert same_text("Stockholm", "Stockholm") is True, 'same_text("Stockholm", "Stockholm") must be True.'

def test_nfc_nfd():
    "an NFC and an NFD string are the same"
    got = same_text("Malm\u00f6", "Malmo\u0308")
    assert got is True, f'same_text("Malm\\u00f6", "Malmo\\u0308") returned {got}. Both are Malmö. Normalize both strings first.'

def test_case_matters():
    "different case is still different"
    got = same_text("Malmö", "MALMÖ")
    assert got is False, f'same_text("Malmö", "MALMÖ") returned {got}. This function compares normalized text only. It must not ignore case.'

def test_different():
    "different letters are different"
    got = same_text("Malmö", "Malmo")
    assert got is False, f'same_text("Malmö", "Malmo") returned {got}. ö and o are different letters.'
```

```hint
Normalize both strings to the same form before comparing them.
```

```hint
`unicodedata.normalize("NFC", a) == unicodedata.normalize("NFC", b)`
```

```python solution
def same_text(a, b):
    return unicodedata.normalize("NFC", a) == unicodedata.normalize("NFC", b)

print(same_text("Malm\u00f6", "Malmo\u0308"))
```

---

## Compatibility forms: NFKC and NFKD

Some characters exist only so that text from older code pages can be converted to Unicode and back. Examples are the ligature `ﬁ`, the superscript `²`, full-width letters such as `Ａ`, and circled numbers such as `①`. Unicode calls these **compatibility characters**.

- **NFKC** replaces compatibility characters with their plain equivalents, then composes.
- **NFKD** does the same, then decomposes.

```python example
text = "ﬁle x² Ａ ① ½"
print(unicodedata.normalize("NFC", text))
print(unicodedata.normalize("NFKC", text))
print([unicodedata.name(c) for c in unicodedata.normalize("NFKC", "½")])
```

The K forms lose information. `x²` becomes `x2`, which has a different meaning. `½` becomes `1⁄2` with a fraction slash (`U+2044`), not the `/` that you type.

Python itself uses NFKC for names in source code: `ﬁle = 1` creates a variable named `file`.

You store user comments in a database, and you want a search for `file` to also find `ﬁle`. What do you do?

```choice
- Store the comments in NFKC
  : The stored text loses information. A comment about `x²` would then say `x2`.
+ Store the comments in NFC, and build a separate search key with NFKC
  : NFC keeps the meaning of the text. The search key is only used for matching, so its losses do not matter. Search engines and identifier checks use this approach.
- Store the comments in NFD
  : NFD does not replace compatibility characters, so `ﬁle` stays `ﬁle`.
```

---

## Remove accents

A common way to remove accents is: normalize to NFD, then remove every combining mark. This works for letters that decompose, such as `é`, `ü` and `å`. It does not change letters that are separate letters, not a base plus a mark, such as `ø`, `ł`, `æ` and `ß`. It also changes the meaning of words in some languages: in Swedish, `å`, `ä` and `ö` are separate letters of the alphabet.

This function should remove the accents. It normalizes to NFC, so there are no combining marks to remove. Fix it.

There is one more problem. NFD splits each Korean syllable into 2 or 3 letters (jamo). Jamo are not combining marks, so they are not removed, but the text stays decomposed. A test checks that Korean text is returned unchanged, in NFC.

```python exercise
def strip_accents(text):
    text = unicodedata.normalize("NFC", text)
    return "".join(ch for ch in text if not unicodedata.combining(ch))

print(strip_accents("Crème Brûlée"))
```

```python tests
def test_french():
    "accents are removed"
    got = strip_accents("Crème Brûlée")
    assert got == "Creme Brulee", f'strip_accents("Crème Brûlée") returned {got!r}. Expected "Creme Brulee".'

def test_nfd_input():
    "decomposed input also works"
    got = strip_accents("cafe\u0301")
    assert got == "cafe", f'strip_accents("cafe\\u0301") returned {got!r}. Expected "cafe".'

def test_letters_that_do_not_decompose():
    "Ø does not decompose, so it does not change"
    got = strip_accents("Øresund")
    assert got == "Øresund", f'strip_accents("Øresund") returned {got!r}. Expected "Øresund".'

def test_korean():
    "Korean text is returned unchanged, in NFC"
    got = strip_accents("한국")
    assert got == "한국", f'strip_accents("한국") returned {got!r} with {len(got)} code points. Expected "한국" with 2. Compose the result with NFC.'
```

```hint
Combining marks only exist after decomposition. Which form decomposes?
```

```hint
Normalize to NFD before the filter. Then normalize the joined result to NFC.
```

```python solution
def strip_accents(text):
    text = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in text if not unicodedata.combining(ch))
    return unicodedata.normalize("NFC", stripped)

print(strip_accents("Crème Brûlée"))
```

---

## Upper case, lower case and case folding

Changing case is not one code point for one code point in every language.

```python example
print("ß".upper(), len("ß".upper()))     # German sharp s
print("ﬁ".upper())                       # ligature
print("ΟΔΟΣ".lower())                    # Greek: final sigma is ς
print("İ".lower(), len("İ".lower()))     # Turkish dotted capital I
print("I".lower())                       # Turkish expects ı here
```

- `upper()` and `lower()` can change the length of a string.
- Greek has two lower case forms of sigma. Python's `lower()` uses `ς` at the end of a word.
- Python's string methods do not use the locale. In Turkish, `I` lower case is `ı` (dotless), but `"I".lower()` returns `i`. Correct Turkish case needs a locale-aware library, for example PyICU.

To compare text without case, use `str.casefold()`, not `lower()`. Case folding is a mapping that Unicode defines for comparison. It maps more characters, for example `ß` to `ss`.

```python example
print("Straße".lower(), "STRASSE".lower())
print("Straße".casefold(), "STRASSE".casefold())
```

---

## Compare without case

This function should return `True` if two strings are equal when case is ignored. It must also treat NFC and NFD text as equal.

It uses `lower()`, which does not match `ß` with `SS`, and it does not normalize. Fix it.

```python exercise
def caseless_equal(a, b):
    return a.lower() == b.lower()

print(caseless_equal("Straße", "STRASSE"))
```

```python tests
def test_simple():
    "case is ignored"
    assert caseless_equal("Stockholm", "STOCKHOLM") is True, 'caseless_equal("Stockholm", "STOCKHOLM") must be True.'

def test_sharp_s():
    "Straße equals STRASSE"
    got = caseless_equal("Straße", "STRASSE")
    assert got is True, f'caseless_equal("Straße", "STRASSE") returned {got}. lower() keeps ß. Which method maps ß to ss?'

def test_nfd():
    "NFD café equals CAFÉ"
    got = caseless_equal("cafe\u0301", "CAF\u00c9")
    assert got is True, f'caseless_equal("cafe\\u0301", "CAF\\u00c9") returned {got}. Normalize as well as fold the case.'

def test_different():
    "different words are different"
    assert caseless_equal("Straße", "STRASE") is False, 'caseless_equal("Straße", "STRASE") must be False.'
```

```hint
Replace `lower()` with `casefold()`. Then normalize the result.
```

```hint
Define `key(s)` as `unicodedata.normalize("NFC", s.casefold())` and compare `key(a) == key(b)`.
```

```python solution
def caseless_equal(a, b):
    def key(s):
        return unicodedata.normalize("NFC", s.casefold())
    return key(a) == key(b)

print(caseless_equal("Straße", "STRASSE"))
```

---

## Digits and numbers

Many scripts have their own digits. Python has three string methods to test for digits, and they accept different characters:

```python example
print("char  decimal digit  numeric  value")
for ch in ["5", "٣", "५", "²", "½", "Ⅻ", "五"]:
    print(f"{ch:4}  {ch.isdecimal()!s:7}  {ch.isdigit()!s:5}  {ch.isnumeric()!s:7}  {unicodedata.numeric(ch)}")
```

- `isdecimal()`: decimal digits (category `Nd`) in any script, such as `٣` (Arabic-Indic) and `५` (Devanagari).
- `isdigit()`: decimal digits, plus digits such as `²`.
- `isnumeric()`: all of the above, plus fractions, Roman numerals and Chinese numerals.
- `unicodedata.numeric(ch)` returns the value as a float. `unicodedata.decimal(ch)` and `unicodedata.digit(ch)` return an integer, or raise `ValueError`.

`int()` accepts decimal digits from any script:

```python example
print(int("٣٤"))
try:
    int("²")
except ValueError as err:
    print("ValueError:", err)
```

---

## Scenario: a crash in form validation

A web form asks for a quantity. The code is:

```python
if quantity.isdigit():
    order(int(quantity))
else:
    show_error("Enter a number")
```

The error log shows `ValueError: invalid literal for int() with base 10: '²'`. What is the best fix?

```choice
- Replace `isdigit()` with `isnumeric()`
  : `isnumeric()` accepts more characters, such as `½` and `五`, and `int()` rejects them too.
+ Accept only what you mean: `quantity.isascii() and quantity.isdecimal()`, or call `int()` inside `try`/`except ValueError`
  : `isdigit()` accepts `²`, but `int()` does not. `isascii() and isdecimal()` accepts only `0`–`9`. If you also want to accept digits from other scripts, use `isdecimal()` alone, or `try` the conversion.
- Remove all characters that are not digits before calling `int()`
  : This changes the input without telling the user. `2²` would become `22`.
```

---

## Letters that look the same

Some letters in different scripts look the same, but they are different code points. For example, Latin `a` (`U+0061`) and Cyrillic `а` (`U+0430`). Attackers use this in web addresses and user names, so that `pаypal` looks like `paypal`. These are called **homoglyphs** or **confusables**.

The names show the difference:

```python example
for ch in "pаypal":
    print(ch, unicodedata.name(ch))
print("pаypal" == "paypal")
```

`unicodedata` has no function that returns the script of a character. The name usually starts with the script, so it can be used as a simple check. Lesson 5 shows a better method with the `regex` package.

---

## Find letters that are not Latin

This function should return a list of the letters in `text` whose name does not start with `"LATIN"`. Only letters count: characters whose category starts with `"L"`.

It checks the name of every character, so it also returns spaces, digits and punctuation. Fix it.

```python exercise
def non_latin_letters(text):
    found = []
    for ch in text:
        if not unicodedata.name(ch, "").startswith("LATIN"):
            found.append(ch)
    return found

print(non_latin_letters("pаypal.com 1"))
```

```python tests
def test_cyrillic_a():
    "finds the Cyrillic а in pаypal"
    got = non_latin_letters("pаypal")
    assert got == ["\u0430"], f"The result was {got}. Expected one Cyrillic а."

def test_ignores_other_characters():
    "digits, spaces and punctuation are ignored"
    got = non_latin_letters("pаypal.com 1")
    assert got == ["\u0430"], f"The result was {[unicodedata.name(c, repr(c)) for c in got]}. Only letters count."

def test_greek_and_latin():
    "finds Greek letters and keeps their order"
    got = non_latin_letters("Ωmega β")
    assert got == ["Ω", "β"], f"The result was {got}. Expected ['Ω', 'β']."

def test_all_latin():
    "Latin letters with accents are Latin"
    got = non_latin_letters("Crème brûlée")
    assert got == [], f"The result was {got}. Expected []. The names of è and û start with LATIN."
```

```hint
Add a second condition: the category must start with `"L"`.
```

```hint
`if unicodedata.category(ch).startswith("L") and not unicodedata.name(ch, "").startswith("LATIN"):`
```

```python solution
def non_latin_letters(text):
    found = []
    for ch in text:
        if unicodedata.category(ch).startswith("L") and not unicodedata.name(ch, "").startswith("LATIN"):
            found.append(ch)
    return found

print(non_latin_letters("pаypal.com 1"))
```

---

## Other properties

`unicodedata` has a few more functions:

| Function | Returns |
|---|---|
| `decomposition(ch)` | The code points that the character decomposes to, as hex. `<compat>` and similar tags mark compatibility decompositions. |
| `east_asian_width(ch)` | `"W"` (wide) or `"F"` (full-width) for characters that take two columns in a terminal, such as Chinese characters and many emoji. `"Na"`, `"H"`, `"N"` or `"A"` for others. |
| `bidirectional(ch)` | The direction class: `"L"` (left to right), `"R"` (Hebrew), `"AL"` (Arabic letters), `"EN"` (digits), and others. |
| `mirrored(ch)` | `1` if the character is drawn mirrored in right-to-left text, such as `(`. |
| `unidata_version` | The Unicode version of this Python. Newer Python versions add new characters and emoji. |

```python example
for ch in ["é", "ﬁ", "中", "Ａ", "a", "א", "ع", "("]:
    print(ch, repr(unicodedata.decomposition(ch)), unicodedata.east_asian_width(ch),
          unicodedata.bidirectional(ch), unicodedata.mirrored(ch))
print(unicodedata.unidata_version)
```

---

## Puzzle: a search key

A search box should find a product whatever the case, accents, and compatibility characters in the query or the product name. This function should return a search key with these steps, in this order:

1. NFKC normalization, which replaces compatibility characters.
2. `casefold()`.
3. NFD normalization, then remove the combining marks.
4. NFC normalization of the result.

The starter does the first two steps only. Add the other two.

```python exercise
def search_key(text):
    text = unicodedata.normalize("NFKC", text)
    text = text.casefold()
    return text

print(search_key("Ｃａｆé"))
```

```python tests
def test_same_key():
    "all spellings of café give the key cafe"
    for text in ["café", "CAFÉ", "cafe\u0301", "Ｃａｆé", "Cafe"]:
        got = search_key(text)
        assert got == "cafe", f"search_key({text!r}) returned {got!r}. Expected 'cafe'."

def test_ligature_and_sharp_s():
    "ﬁ and ß are expanded"
    got = search_key("Straße ﬁlter")
    assert got == "strasse filter", f"search_key('Straße ﬁlter') returned {got!r}. Expected 'strasse filter'."

def test_korean():
    "Korean text stays composed"
    got = search_key("한국")
    assert got == "한국", f"search_key('한국') returned {got!r} ({len(got)} code points). Expected '한국' (2 code points)."
```

```hint
You wrote steps 3 and 4 in the "Remove accents" exercise.
```

```hint
Add `text = unicodedata.normalize("NFD", text)`, then remove characters where `unicodedata.combining(ch)` is not 0, then return `unicodedata.normalize("NFC", ...)` of the result.
```

```python solution
def search_key(text):
    text = unicodedata.normalize("NFKC", text)
    text = text.casefold()
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return unicodedata.normalize("NFC", text)

print(search_key("Ｃａｆé"))
```

---

## Recap

- `unicodedata.name()` and `lookup()` convert between characters and their names. Use `name(ch, default)` for characters without a name.
- `unicodedata.category()` returns the general category. Letters are `L*`. Letters without case, such as Chinese, are `Lo`.
- The same text can have composed (NFC) and decomposed (NFD) forms. Normalize to NFC before you compare or store text.
- NFKC and NFKD also replace compatibility characters such as `ﬁ` and `²`. They lose information, so use them for search keys, not for storage.
- NFD and removing combining marks removes accents from letters that decompose. It does not change `ø` or `ß`, and it can change the meaning of words.
- `upper()` and `lower()` can change the length. Use `casefold()` to compare without case. Python string methods ignore the locale.
- `isdecimal()`, `isdigit()` and `isnumeric()` accept different characters. `int()` accepts decimal digits from every script, but not `²`.
- Letters from different scripts can look the same. Their names and code points are different.
