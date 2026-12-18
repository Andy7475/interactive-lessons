---
title: Regular expressions for text in any language
description: What the classes \w, \d and \s match in Unicode text, ranges that miss letters, combining marks, Unicode properties and scripts with the regex package, case-insensitive matching, languages without spaces, and right-to-left text.
packages: regex
---

```python setup
import re
import unicodedata
import regex
```

## The question

This code looks for words with a character class of the letters `a` to `z` and `A` to `Z`:

```python
import re
re.findall(r"[a-zA-Z]+", "Malmö är en stad")
```

What does it return?

```choice
- `['Malmö', 'är', 'en', 'stad']`
  : `[a-zA-Z]` contains only the 52 ASCII letters. `ö` and `ä` are not in the class.
+ `['Malm', 'r', 'en', 'stad']`
  : Each non-ASCII letter ends a match. The words are cut, and there is no error to tell you.
- `['en', 'stad']`
  : `findall` does not skip whole words. It returns every run of ASCII letters, including parts of words.
```

`[a-zA-Z]` is correct only when you know the text is English. For other text, use the classes in the next steps.

---

## `\w`, `\d` and `\s` are Unicode by default

In Python 3, a `re` pattern that is a `str` matches Unicode text by default:

| Class | Matches in `re` |
|---|---|
| `\w` | Any character for which `str.isalnum()` is `True`, plus `_`. That is letters and digits in all scripts. |
| `\d` | Any decimal digit (category `Nd`) in any script: `0`–`9`, `٠`–`٩`, `०`–`९`, and others. |
| `\s` | Whitespace, including the no-break space `U+00A0`, the em space `U+2003` and the ideographic space `U+3000`. |

```python example
import re
print(re.findall(r"\w+", "Malmö är en stad"))
print(re.findall(r"\w+", "Москва Αθήνα 東京"))
print(re.findall(r"\d+", "123 ١٢٣ १२३"))
print(re.findall(r"\s", "a\u00a0b\u2003c\u3000d"))
```

The flag `re.ASCII` (or `(?a)` in the pattern) limits `\w`, `\d`, `\s` and `\b` to ASCII. A `bytes` pattern is always ASCII-only.

---

## Order numbers with `\d`

A system receives order numbers in the form `ORD-` followed by 4 ASCII digits. The function below should find them. It uses `\d`, which also matches digits from other scripts, so it accepts `ORD-١٢٣٤`. The next system expects ASCII digits only.

Fix the pattern so that it matches only `0`–`9`.

```python exercise
def order_ids(text):
    return re.findall(r"ORD-\d{4}", text)

print(order_ids("ORD-1234, ORD-١٢٣٤, ORD-5678"))
```

```python tests
def test_ascii_digits():
    "finds ASCII order numbers"
    got = order_ids("ORD-1234 and ORD-5678")
    assert got == ["ORD-1234", "ORD-5678"], f"The result was {got}."

def test_other_digits():
    "ignores order numbers with Arabic-Indic digits"
    got = order_ids("ORD-1234, ORD-١٢٣٤")
    assert got == ["ORD-1234"], f"The result was {got}. ORD-١٢٣٤ must not match."
```

```hint
Write the digits you mean as a character class, or add a flag.
```

```hint
`r"ORD-[0-9]{4}"`, or keep `\d` and pass `re.ASCII` as the third argument.
```

```python solution
def order_ids(text):
    return re.findall(r"ORD-[0-9]{4}", text)

print(order_ids("ORD-1234, ORD-١٢٣٤, ORD-5678"))
```

---

## What `\w` does not match

`\w` in `re` matches letters, digits and `_`. Some characters that are part of words are not in `\w`:

- The apostrophe and the hyphen: `don't` and `Jean-Luc` are split.
- Combining marks (category `M*`). `str.isalnum()` is `False` for them. So in NFD text, `re` splits a word at each accent.

```python example
print(re.findall(r"\w+", "snake_case don't Jean-Luc 3rd"))

nfd = unicodedata.normalize("NFD", "naïve")
print(len("naïve"), len(nfd))
print(re.findall(r"\w+", "naïve"))
print(re.findall(r"\w+", nfd))
```

You run `re.findall(r"\w+", text)` on French text that a Mac program saved in NFD. What do you see?

```choice
- The same words as for NFC text
  : In NFD, `ï` is `i` followed by `U+0308`. `U+0308` is not matched by `\w` in `re`.
+ Words with accents are split into parts, and the accents are missing
  : Each combining mark ends a match and is not part of any match. Normalize the text to NFC first. This fixes most Latin, Greek and Cyrillic text.
- A `re.error`, because the pattern cannot handle combining marks
  : There is no error. The output is wrong without any message.
```

---

## Scripts that need combining marks

NFC does not remove all combining marks. Many scripts have vowel signs and other marks that have no precomposed form. Examples are Hindi (Devanagari), Thai, Tamil and Arabic with vowel marks. `re` splits words in these scripts even after NFC.

The `regex` package (lesson 4) uses the Unicode definition of a word character. Its `\w` includes letters, marks, decimal digits and connector punctuation such as `_`.

```python example
for text in ["नमस्ते दुनिया", "สวัสดีครับ", "مَرْحَبًا بِكُم"]:
    print(re.findall(r"\w+", text))
    print(regex.findall(r"\w+", text))
    print()
```

---

## Count words

This function should count the words in text. A word is a run of `\w` characters.

It uses `re`, so it counts too many words in Hindi and in NFD text. Change it to use the `regex` package.

```python exercise
def count_words(text):
    return len(re.findall(r"\w+", text))

print(count_words("नमस्ते दुनिया"))
```

```python tests
def test_english():
    "English text"
    got = count_words("hello big world")
    assert got == 3, f"count_words('hello big world') returned {got}. Expected 3."

def test_hindi():
    "Hindi vowel signs stay in the word"
    got = count_words("नमस्ते दुनिया")
    assert got == 2, f"count_words('नमस्ते दुनिया') returned {got}. Expected 2."

def test_nfd():
    "combining accents stay in the word"
    got = count_words(unicodedata.normalize("NFD", "naïve café"))
    assert got == 2, f"For NFD 'naïve café' the result was {got}. Expected 2."
```

```hint
The `regex` package has the same `findall` function as `re`.
```

```hint
`len(regex.findall(r"\w+", text))`
```

```python solution
def count_words(text):
    return len(regex.findall(r"\w+", text))

print(count_words("नमस्ते दुनिया"))
```

---

## Unicode properties with `\p{...}`

`regex` can match characters by their Unicode properties. `\p{...}` matches a character that has the property. `\P{...}` matches a character that does not have it.

| Pattern | Matches |
|---|---|
| `\p{L}` | Any letter. `\p{Lu}` upper case, `\p{Ll}` lower case. |
| `\p{M}` | Any combining mark |
| `\p{N}`, `\p{Nd}` | Any number, any decimal digit |
| `\p{P}`, `\p{S}` | Punctuation, symbols |
| `\p{Latin}`, `\p{Greek}`, `\p{Cyrillic}`, `\p{Arabic}`, `\p{Hebrew}`, `\p{Devanagari}`, `\p{Thai}` | Characters of one script |
| `\p{Han}`, `\p{Hiragana}`, `\p{Katakana}`, `\p{Hangul}` | Chinese characters, the two Japanese syllable scripts, Korean |

`\p{Greek}` is short for `\p{Script=Greek}`. Characters used by many scripts, such as `0`–`9`, spaces and most punctuation, have the script `Common`.

```python example
text = "I love Москва, Αθήνα and 東京 (とうきょう)!"
print(regex.findall(r"\p{Lu}", text))
print(regex.findall(r"\p{Cyrillic}+", text))
print(regex.findall(r"\p{Greek}+", text))
print(regex.findall(r"\p{Han}+", text))
print(regex.findall(r"\p{Hiragana}+", text))
print(regex.findall(r"\p{P}", text))
```

---

## Letters from more than one script

In lesson 3, the word `pаypal` had a Cyrillic `а` among Latin letters. A word that mixes letters from Latin, Greek and Cyrillic is often an attempt to look like another word.

This function should return `True` if a word contains letters from more than one of the scripts Latin, Greek and Cyrillic. It returns `True` for any character that is not Latin, so it is wrong for a Russian word and for digits. Fix it: count how many of the three scripts appear in the word.

```python exercise
def is_mixed_script(word):
    return bool(regex.search(r"\P{Latin}", word))

print(is_mixed_script("pаypal"), is_mixed_script("Москва"))
```

```python tests
def test_homoglyph():
    "pаypal with a Cyrillic а is mixed"
    assert is_mixed_script("p\u0430ypal") is True, "is_mixed_script('pаypal') must be True: it has Latin and Cyrillic letters."

def test_latin():
    "paypal is not mixed"
    assert is_mixed_script("paypal") is False, "is_mixed_script('paypal') must be False."

def test_cyrillic():
    "a Russian word is not mixed"
    got = is_mixed_script("Москва")
    assert got is False, f"is_mixed_script('Москва') returned {got}. All its letters are Cyrillic."

def test_digits():
    "digits belong to no script"
    got = is_mixed_script("café2")
    assert got is False, f"is_mixed_script('café2') returned {got}. Digits have the script Common, so they must not count."

def test_greek_latin():
    "Greek and Latin is mixed"
    assert is_mixed_script("Ωmega") is True, "is_mixed_script('Ωmega') must be True."
```

```hint
For each of the names `"Latin"`, `"Greek"` and `"Cyrillic"`, check whether the word contains a character of that script.
```

```hint
`found = [s for s in ["Latin", "Greek", "Cyrillic"] if regex.search(rf"\p{{{s}}}", word)]`, then `return len(found) > 1`. In an f-string, `{{` and `}}` are literal braces.
```

```python solution
def is_mixed_script(word):
    found = [s for s in ["Latin", "Greek", "Cyrillic"] if regex.search(rf"\p{{{s}}}", word)]
    return len(found) > 1

print(is_mixed_script("pаypal"), is_mixed_script("Москва"))
```

Real checks for look-alike text use the Unicode confusables data (Unicode Technical Standard #39), which also covers letters within one script.

---

## Ranges in other alphabets

A range such as `[а-я]` includes every code point between the two ends. The code points of an alphabet are not always in alphabet order. In Russian, `ё` is `U+0451`, which is outside the range `а` (`U+0430`) to `я` (`U+044F`).

```python example
for ch in "аяёЁ":
    print(ch, f"U+{ord(ch):04X}")
print(re.findall(r"[а-яА-Я]+", "ёлка Ёж Москва"))
```

This function should find Russian words. Fix the pattern so that it includes `ё` and `Ё`. You can add them to the class, or use `\p{Cyrillic}` with `regex`.

```python exercise
def russian_words(text):
    return re.findall(r"[а-яА-Я]+", text)

print(russian_words("ёлка Ёж Москва"))
```

```python tests
def test_yo():
    "ё and Ё are part of the words"
    got = russian_words("ёлка Ёж Москва")
    assert got == ["ёлка", "Ёж", "Москва"], f"The result was {got}. Expected ['ёлка', 'Ёж', 'Москва']."

def test_no_latin():
    "Latin words are not Russian words"
    got = russian_words("Moscow Москва")
    assert got == ["Москва"], f"The result was {got}. Expected ['Москва']."
```

```hint
`ё` and `Ё` are outside both ranges. Add them to the class.
```

```hint
`r"[а-яА-ЯёЁ]+"`, or `regex.findall(r"\p{Cyrillic}+", text)`.
```

```python solution
def russian_words(text):
    return re.findall(r"[а-яА-ЯёЁ]+", text)

print(russian_words("ёлка Ёж Москва"))
```

The same problem exists in other alphabets. For example, `[a-zåäö]` is correct for Swedish, but a range for Polish must list `ą`, `ć`, `ę`, `ł`, `ń`, `ó`, `ś`, `ź` and `ż` one by one.

---

## Case and normalization in matching

Two settings make matching fail for text that a person reads as the same:

1. `re.IGNORECASE` uses simple case folding: one character to one character. It does not match `ß` with `SS`, or `ﬁ` with `FI`. In `regex`, the flag `regex.FULLCASE` (or `(?f)`), together with `regex.IGNORECASE`, uses full case folding.
2. A pattern in NFC does not match text in NFD, and the reverse. Normalize the pattern and the text to the same form.

```python example
print(re.search("straße", "STRASSE", re.IGNORECASE))
print(regex.search("straße", "STRASSE", regex.IGNORECASE | regex.FULLCASE))

text = unicodedata.normalize("NFD", "Un café, s'il vous plaît")
print(re.search("café", text))
print(re.search("café", unicodedata.normalize("NFC", text)))
```

A user searches for `Straße` in a list of German street names, and a street written `STRASSE` is not found. The code uses `re.search(query, name, re.IGNORECASE)`. What is the smallest correct fix?

```choice
- Call `.lower()` on the query and the name before the search
  : `"STRASSE".lower()` is `"strasse"` and `"Straße".lower()` is `"straße"`. They are still different.
+ Use `regex.search(query, name, regex.IGNORECASE | regex.FULLCASE)`, or `casefold()` both strings first
  : Both apply full case folding, which maps `ß` to `ss`. Normalize both strings to NFC as well, so that accents match.
- Replace `ß` with `ss` in the query
  : This fixes one character. Full case folding also covers `ﬁ`, `ẞ` (capital sharp s) and many others.
```

---

## Find a word in text

This function should return `True` if `word` appears in `text`, ignoring case, with full case folding, and ignoring the difference between NFC and NFD.

The starter has three problems: it uses simple case folding, it does not normalize, and it uses `word` as a pattern. A `.` in the word is a pattern character that matches any character. `regex.escape(word)` returns a pattern that matches `word` literally.

```python exercise
def contains_word(word, text):
    return re.search(word, text, re.IGNORECASE) is not None

print(contains_word("straße", "Hauptstrasse 5"))
```

```python tests
def test_simple_case():
    "upper and lower case match"
    assert contains_word("Malmö", "I live in MALMÖ") is True, "contains_word('Malmö', 'I live in MALMÖ') must be True."

def test_full_case():
    "straße matches STRASSE"
    got = contains_word("straße", "HAUPTSTRASSE 5")
    assert got is True, f"contains_word('straße', 'HAUPTSTRASSE 5') returned {got}. Use full case folding."

def test_nfd():
    "NFC word matches NFD text"
    got = contains_word("café", unicodedata.normalize("NFD", "Un café"))
    assert got is True, f"contains_word('café', NFD 'Un café') returned {got}. Normalize the word and the text."

def test_literal_dot():
    "a dot in the word matches only a dot"
    got = contains_word("v1.2", "release v132")
    assert got is False, f"contains_word('v1.2', 'release v132') returned {got}. The . matched the 3. Escape the word."
```

```hint
Normalize both `word` and `text` to NFC. Then search with `regex`, using `regex.escape(word)` as the pattern.
```

```hint
`regex.search(regex.escape(nfc_word), nfc_text, regex.IGNORECASE | regex.FULLCASE) is not None`
```

```python solution
def contains_word(word, text):
    nfc_word = unicodedata.normalize("NFC", word)
    nfc_text = unicodedata.normalize("NFC", text)
    return regex.search(regex.escape(nfc_word), nfc_text, regex.IGNORECASE | regex.FULLCASE) is not None

print(contains_word("straße", "Hauptstrasse 5"))
```

---

## Languages without spaces

Chinese, Japanese and Thai do not put spaces between words. A run of `\w` characters is then a whole phrase or sentence, not a word.

```python example
print(regex.findall(r"\w+", "我喜欢学习中文。"))
print(regex.findall(r"\w+", "สวัสดีครับ ผมชื่อแอนดี้"))
print(len(regex.findall(r"\p{Han}", "我喜欢学习中文。")), "Chinese characters")
```

You count words in product reviews with `len(regex.findall(r"\w+", review))`. Japanese reviews get a count of 1 to 3 words each. What do you do?

```choice
- Use `\b` word boundaries instead
  : `\b` is defined from `\w`, so it finds the same boundaries: only at spaces and punctuation.
- Split the text on spaces
  : There are no spaces between Japanese words, so this gives the same result.
+ Use a word segmentation library for the language, or report characters instead of words
  : Finding word boundaries in these languages needs a dictionary. Examples are `jieba` for Chinese, `fugashi` or `SudachiPy` for Japanese, `pythainlp` for Thai, and ICU (`PyICU`) for many languages. Character counts are often used instead of word counts for these languages.
```

---

## Invisible characters and spaces

Text from web pages and word processors often contains spaces that are not `U+0020`, and characters that are not visible.

- `str.split()` with no argument splits on all Unicode whitespace. `str.split(" ")` splits on the ordinary space `U+0020` only.
- The zero width space (`U+200B`) is category `Cf`, not whitespace. `\s` and `strip()` do not remove it.

```python example
name = "Anna\u00a0Svensson\u200b"
print(name.split(" "))
print(name.split())
print(repr(name.strip()))
print(repr(regex.sub(r"\p{Cf}", "", name)))
```

A name from a web page is `"Anna\u00a0Svensson"`: the two words are separated by a no-break space. What does `name.split(" ")` return?

```choice
+ `['Anna\xa0Svensson']`
  : `split(" ")` splits only at `U+0020`. The no-break space is a different code point, so there is nothing to split. `name.split()` returns `['Anna', 'Svensson']`.
- `['Anna', 'Svensson']`
  : This is the result of `name.split()` with no argument. `split(" ")` looks for `U+0020` only.
- `['Anna', '', 'Svensson']`
  : An empty string appears only when two separators are next to each other. There is no `U+0020` in the name.
```

Be careful when you remove all `\p{Cf}` characters. The ZWJ in emoji sequences, and the joiner characters that Persian and some Indian scripts need, are also `Cf`.

---

## Right-to-left text

Hebrew and Arabic are read from right to left. They are stored in **logical order**: the order in which they are read and typed. The display program reorders the characters for the screen with the Unicode Bidirectional Algorithm. A regular expression works on the stored order, so the first character that you read is the first code point.

```python example
word = "שלום"
print([unicodedata.name(c) for c in word])
print(regex.findall(r"\p{Hebrew}+", "Shalom is שלום in Hebrew"))
```

Some invisible characters change the display order, for example the right-to-left override `U+202E`. They can make a file name look different from what it is:

```python example
name = "invoice\u202egpj.exe"
print(name)
print(name.endswith(".exe"))
print(regex.findall(r"[\u202a-\u202e\u2066-\u2069]", name))
```

Many programs show this name as `invoiceexe.jpg`, but the stored name ends with `.exe`. The same characters in source code can make code look different from what runs (the "Trojan Source" attack, CVE-2021-42574). Check user input and file names for `U+202A`–`U+202E` and `U+2066`–`U+2069`.

An upload form accepts only images. It checks `name.lower().endswith((".jpg", ".png"))`. The stored name of an upload is `"photo\u202egpj.exe"`, and the browser shows it as `photoexe.jpg`. What does the check return?

```choice
+ `False`, so the file is rejected
  : String methods work on the stored code points, not on the display. The stored name ends with `.exe`. The risk is a person who trusts the displayed name, for example someone who opens the file from a list of uploads.
- `True`, because the name ends with `.jpg`
  : The name is only shown as ending with `.jpg`. String methods do not see the display order.
- An error, because the name contains a control character
  : `U+202E` is a valid code point (category `Cf`). Python string methods accept it.
```

---

## Scenario: a name field rejects customers

A sign-up form validates names with this pattern:

```python
re.fullmatch(r"[A-Za-z' -]+", name)
```

Support receives complaints from customers called `José`, `Zoë`, `Nguyễn` and `李`. What do you change?

```choice
- Add the missing letters to the class: `[A-Za-zéëễ' -]+`
  : This fixes three names, but not the next customer, and not `李`. There are tens of thousands of letters.
- Use `[\w' -]+`
  : This accepts the letters, but also digits and `_`. With `re`, it also rejects NFD names, because combining marks are not `\w`.
+ Normalize to NFC and use `regex.fullmatch(r"[\p{L}\p{M}' .-]+", name)`, or remove the check
  : `\p{L}` and `\p{M}` accept letters and marks in every script. Many teams decide that a name needs no pattern check at all, only a length limit, because names contain characters that no pattern predicts.
- Convert names to ASCII with `strip_accents` before the check
  : This changes the customer's name, and it does not help `李` or `ø`.
```

---

## Puzzle: a tokenizer for any language

A search index needs a list of tokens from text. This function should:

1. Normalize the text to NFC, then `casefold()` it.
2. Return the words as a list. A word is one or more letters, marks or decimal digits (`[\p{L}\p{M}\p{Nd}]+`), and may continue with an apostrophe (`'` or `’`) followed by more letters and marks, as in `don't` and `l’été`.

The starter uses `re`, `lower()` and `\w+`. Fix it. In `regex`, `(?:...)` is a group that is not captured, so `findall` returns the whole match.

```python exercise
def tokenize(text):
    return re.findall(r"\w+", text.lower())

print(tokenize("Don't stop, l’été NAÏVE!"))
```

```python tests
def test_apostrophes():
    "apostrophes inside words are kept"
    got = tokenize("Don't stop, l’été NAÏVE!")
    want = ["don't", "stop", "l’été", "naïve"]
    assert got == want, f"The result was {got}. Expected {want}."

def test_nfd_and_case():
    "NFD text and ß are handled"
    got = tokenize(unicodedata.normalize("NFD", "Café STRAẞE"))
    want = ["café", "strasse"]
    assert got == want, f"The result was {got}. Expected {want}. Normalize to NFC and use casefold()."

def test_hindi_and_russian():
    "Hindi marks and Russian ё stay in words"
    got = tokenize("नमस्ते, Ёлка!")
    want = ["नमस्ते", "ёлка"]
    assert got == want, f"The result was {got}. Expected {want}."

def test_underscore():
    "_ is not part of a word"
    got = tokenize("snake_case")
    want = ["snake", "case"]
    assert got == want, f"The result was {got}. Expected {want}. \\w includes _, but the word pattern does not."
```

```hint
First `text = unicodedata.normalize("NFC", text).casefold()`. Then use `regex.findall` with a pattern made from the description.
```

```hint
`regex.findall(r"[\p{L}\p{M}\p{Nd}]+(?:['’][\p{L}\p{M}]+)*", text)`
```

```python solution
def tokenize(text):
    text = unicodedata.normalize("NFC", text).casefold()
    return regex.findall(r"[\p{L}\p{M}\p{Nd}]+(?:['’][\p{L}\p{M}]+)*", text)

print(tokenize("Don't stop, l’été NAÏVE!"))
```

---

## Recap

- `[a-zA-Z]` matches only ASCII letters. It cuts words in most languages without an error.
- In `re`, `\w`, `\d` and `\s` match Unicode characters. Use `[0-9]` or `re.ASCII` when you mean ASCII digits.
- `re`'s `\w` does not match combining marks. Normalize to NFC, and use the `regex` package for scripts with vowel signs, such as Hindi and Thai.
- `regex` matches Unicode properties: `\p{L}`, `\p{M}`, `\p{Nd}`, and scripts such as `\p{Cyrillic}` and `\p{Han}`.
- Ranges such as `[а-я]` follow code point order, not alphabet order, and can miss letters such as `ё`.
- For case-insensitive matching, use full case folding (`regex.FULLCASE` or `casefold()`) and normalize both sides. Use `regex.escape()` to match text literally.
- Chinese, Japanese and Thai need a word segmentation library. A regular expression cannot find their word boundaries.
- `split()` without an argument splits on all Unicode spaces. The zero width space is not whitespace.
- Right-to-left text is stored in reading order. Check input for bidirectional override characters.

The last lesson is a capstone challenge that uses ideas from the whole course.
