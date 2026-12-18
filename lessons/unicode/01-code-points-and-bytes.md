---
title: Bits, bytes, ASCII and code points
description: How text is stored as numbers, ASCII, code pages, Unicode code points, and the difference between str and bytes.
---

```python setup
import unicodedata
```

## Text is stored as numbers

A computer stores numbers, not letters. To store text, each character is given a number. The function `ord()` returns the number for one character. `chr()` does the reverse: it returns the character for a number.

This code prints each character of `"Hi!"`, its number, and that number in binary (base 2). `format(n, "08b")` writes `n` in binary with 8 digits, adding zeros on the left.

```python example
for ch in "Hi!":
    print(ch, ord(ch), format(ord(ch), "08b"))

print(chr(72))
```

Each binary digit is a **bit**: 0 or 1. A group of 8 bits is a **byte**. Files, network messages and memory are all sequences of bytes.

How many different values can one byte hold?

```choice
- 255
  : The largest value is 255 (`11111111`), but the smallest is 0. From 0 to 255 there are 256 values.
+ 256
  : 8 bits give 2 × 2 × 2 × 2 × 2 × 2 × 2 × 2 = 2⁸ = 256 combinations, the numbers 0 to 255.
- 8
  : A byte has 8 bits. Each bit has 2 values, so the number of combinations is 2⁸, not 8.
- 128
  : 128 is 2⁷, the number of values in 7 bits. A byte has 8 bits.
```

---

## ASCII: 128 characters

ASCII is a table from 1963 that gives a number to 128 characters: the English letters, the digits, punctuation, the space, and 33 control codes. Control codes are not printed. For example, 10 is a new line and 9 is a tab.

| Numbers | Characters |
|---|---|
| 0–31, 127 | control codes, for example `\n` (10) and `\t` (9) |
| 32 | space |
| 48–57 | `0` to `9` |
| 65–90 | `A` to `Z` |
| 97–122 | `a` to `z` |

128 values need 7 bits, so every ASCII number is below 128 and its first bit in a byte is 0.

In the table, some calculations are simple. This code prints the codes of `A` and `a` in binary.

```python example
print("A", ord("A"), format(ord("A"), "08b"))
print("a", ord("a"), format(ord("a"), "08b"))
print("difference:", ord("a") - ord("A"))
```

The lower case letter is 32 more than the upper case letter. In binary, only one bit is different.

What does `ord("7") - ord("0")` return?

```choice
+ `7`
  : The digits `0` to `9` have the codes 48 to 57, in order. `"7"` is 55 and `"0"` is 48, so the difference is 7. Old code often converts a digit character to its value this way.
- `55`
  : 55 is `ord("7")`. The code also subtracts `ord("0")`, which is 48.
- `"7"`
  : `ord()` returns an integer, so the difference of two `ord()` results is an integer, not a string.
- An error, because you cannot subtract strings
  : The code does not subtract strings. It subtracts the two integers that `ord()` returns.
```

---

## Upper case with code arithmetic

This function should change the ASCII letters `a` to `z` to upper case, and leave every other character as it is. It subtracts 32 from every character, so it also changes spaces, digits and punctuation.

Fix it so that it subtracts 32 only from the characters `a` to `z`. You can compare characters directly: `"a" <= ch <= "z"` compares their codes.

```python exercise
def ascii_upper(text):
    result = ""
    for ch in text:
        result += chr(ord(ch) - 32)
    return result

print(ascii_upper("Hello, World 1"))
```

```python tests
def test_letters():
    "lower case letters change to upper case"
    got = ascii_upper("abcxyz")
    assert got == "ABCXYZ", f'ascii_upper("abcxyz") returned {got!r}. Expected "ABCXYZ".'

def test_other_characters():
    "other characters do not change"
    got = ascii_upper("Hello, World 1")
    assert got == "HELLO, WORLD 1", f'ascii_upper("Hello, World 1") returned {got!r}. Expected "HELLO, WORLD 1". Upper case letters, spaces, digits and punctuation must not change.'

def test_empty():
    "an empty string returns an empty string"
    assert ascii_upper("") == "", "ascii_upper('') must return ''."
```

```hint
Put an `if` inside the loop. Subtract 32 only when the character is a lower case ASCII letter.
```

```hint
`if "a" <= ch <= "z":` is true only for the 26 lower case letters. In the `else` branch, add `ch` without a change.
```

```python solution
def ascii_upper(text):
    result = ""
    for ch in text:
        if "a" <= ch <= "z":
            result += chr(ord(ch) - 32)
        else:
            result += ch
    return result

print(ascii_upper("Hello, World 1"))
```

---

## The values 128 to 255: code pages

ASCII uses only 128 of the 256 values in a byte. The values 128 to 255 were used for other characters. Different companies and countries assigned different characters to them. Each assignment is called a **code page** or a **character set**. Some examples:

| Code page | Used for |
|---|---|
| `latin-1` (ISO-8859-1) | Western European languages |
| `cp1252` (Windows-1252) | Western European languages on Windows. Similar to Latin-1, with extra characters such as `€` and `’` in 128–159. |
| `cp1251` (Windows-1251) | Cyrillic: Russian, Bulgarian, Serbian |
| `cp437` | The original IBM PC: box-drawing characters and some accented letters |

All of these give the values 0 to 127 the same characters as ASCII. They are different only in 128 to 255.

`bytes([233])` is one byte with the value 233. `.decode(name)` converts bytes to text with the named code page. This code reads the same byte with four code pages.

```python example
data = bytes([233])
for name in ["latin-1", "cp1252", "cp1251", "cp437"]:
    print(name, data.decode(name))
```

A file has one byte with the value 233. Which character does the file contain?

```choice
- `é`, because 233 is the code for `é`
  : 233 is `é` in Latin-1 and cp1252. In cp1251 it is `й` and in cp437 it is `Θ`.
+ It is not possible to tell from the byte alone
  : A plain text file does not record which code page was used to write it. The program that reads the file must know, or guess, the code page.
- `é` in every code page, because all code pages agree with ASCII
  : The code pages agree with ASCII for 0 to 127 only. 233 is above 127.
```

---

## Unicode: one number for every character

Code pages have two problems. One byte can hold only 256 characters, which is not enough for Chinese or Japanese. A document also cannot mix two code pages, for example Swedish and Russian text.

**Unicode** is one table that gives a number to every character in every writing system. The number is called a **code point**. It is written as `U+` followed by at least 4 hexadecimal (base 16) digits. For example, `é` is `U+00E9`.

- The code points 0 to 127 are the same characters as ASCII.
- The code points 0 to 255 are the same characters as Latin-1.
- Code points go from `U+0000` to `U+10FFFF` (1,114,112 values). Unicode 16.0, the version in Python 3.14, assigns 154,998 characters. Most code points are not assigned yet.

In Python, `ord()` returns the Unicode code point of a character. `hex()` writes a number in base 16.

```python example
for ch in ["A", "é", "Ж", "中", "😀"]:
    print(ch, ord(ch), hex(ord(ch)))

print("Unicode version in this Python:", unicodedata.unidata_version)
```

What is the largest code point?

```choice
- `U+FFFF` (65,535)
  : This was the limit in Unicode 1.0 (1991), which used 16 bits for every character. Unicode 2.0 (1996) extended the range, because 65,536 values were not enough. Emoji such as `😀` (`U+1F600`) are above `U+FFFF`.
- `U+00FF` (255)
  : 255 is the largest value in one byte, and the end of Latin-1. Unicode code points are not limited to one byte.
+ `U+10FFFF` (1,114,111)
  : This limit comes from UTF-16, which you will see in the next lesson. UTF-16 cannot represent numbers above `U+10FFFF`, so Unicode does not use them.
- There is no limit
  : Unicode has a fixed range: `U+0000` to `U+10FFFF`.
```

---

## Writing code points in Python code

You can write any character in a Python string by its code point or its name. This is useful for characters that are hard to type or that look the same as other characters.

| Syntax | Meaning |
|---|---|
| `"\x41"` | Code point with exactly 2 hex digits (up to `U+00FF`) |
| `"\u00e9"` | Code point with exactly 4 hex digits (up to `U+FFFF`) |
| `"\U0001F600"` | Code point with exactly 8 hex digits (any code point) |
| `"\N{LATIN SMALL LETTER E WITH ACUTE}"` | The character with this Unicode name |
| `chr(0x1F600)` | The character for the number `0x1F600` |

```python example
print("\x41", "\u00e9", "\U0001F600", "\N{GREEK SMALL LETTER ALPHA}", chr(0x1F600))
print("\u00e9" == "é")
```

`😀` is `U+1F600`. A common mistake is to write it as `"\u1F600"`. What does `len("\u1F600")` return?

```choice
- 1
  : `\u` does not read as many digits as it finds. It always reads exactly 4.
+ 2
  : `\u` reads exactly 4 hex digits, so the string is `U+1F60` (`ὠ`, a Greek letter) followed by the character `0`. For code points above `U+FFFF`, use `\U` with 8 digits: `"\U0001F600"`.
- 6
  : The 6 characters in the source code are an escape sequence. The string that Python makes from them is shorter.
```

This code shows the two strings:

```python example
print("\u1F600", len("\u1F600"))
print("\U0001F600", len("\U0001F600"))
```

---

## Show a code point in U+ form

This function should return the code point of one character in the standard form: `U+`, then at least 4 upper case hex digits.

| Character | Expected |
|---|---|
| `"A"` | `"U+0041"` |
| `"é"` | `"U+00E9"` |
| `"😀"` | `"U+1F600"` |

The starter uses `hex()`, which returns `"0xe9"`. Change it to use a format specification. `format(n, "04X")` writes `n` in upper case hex (`X`), with at least 4 digits, adding zeros on the left (`04`). An f-string can do the same: `f"{n:04X}"`.

```python exercise
def code_point_label(ch):
    return "U+" + hex(ord(ch))

print(code_point_label("é"))
```

```python tests
def test_ascii():
    "A is U+0041"
    got = code_point_label("A")
    assert got == "U+0041", f'code_point_label("A") returned {got!r}. Expected "U+0041": no "0x", upper case, 4 digits.'

def test_latin():
    "é is U+00E9"
    got = code_point_label("é")
    assert got == "U+00E9", f'code_point_label("é") returned {got!r}. Expected "U+00E9". Check that the letters are upper case.'

def test_emoji():
    "😀 is U+1F600, with 5 digits"
    got = code_point_label("😀")
    assert got == "U+1F600", f'code_point_label("😀") returned {got!r}. Expected "U+1F600". "04" sets the minimum number of digits, not the exact number.'
```

```hint
Replace `hex(ord(ch))` with a call to `format()` or an f-string.
```

```hint
`format(ord(ch), "04X")` returns `"00E9"` for `é`.
```

```python solution
def code_point_label(ch):
    return f"U+{ord(ch):04X}"

print(code_point_label("é"))
```

---

## `str` and `bytes`

Python has two types for this data:

- `str` is a sequence of Unicode code points. `len()` counts code points.
- `bytes` is a sequence of integers from 0 to 255. `len()` counts bytes.

To store text in a file or send it over a network, a program converts the `str` to `bytes`. The rules for this conversion are called an **encoding**.

- `text.encode("utf-8")` converts `str` to `bytes` with the encoding UTF-8.
- `data.decode("utf-8")` converts `bytes` to `str`.

```python example
text = "café"
data = text.encode("utf-8")

print(len(text), text)
print(len(data), data)
print(list(data))
print(data.decode("utf-8"))
```

When Python prints `bytes`, it shows each byte from 32 to 126 as its ASCII character, and every other byte as `\x` and 2 hex digits. So `b'caf\xc3\xa9'` is 5 bytes: `c`, `a`, `f`, then `0xC3` and `0xA9`. The character `é` needs 2 bytes in UTF-8. The next lesson explains why.

What does `b"abc"[0]` return?

```choice
- `b"a"`
  : Indexing `bytes` returns one integer, not a `bytes` object of length 1. A slice, `b"abc"[0:1]`, returns `b"a"`.
- `"a"`
  : `bytes` contains integers, not characters. Python shows them as ASCII characters only when it prints the whole `bytes` object.
+ `97`
  : Indexing `bytes` returns the integer value of that byte. 97 is the ASCII code for `a`.
```

---

## `str` and `bytes` do not mix

Python 3 never converts between `str` and `bytes` automatically. You must call `.encode()` or `.decode()`.

```python example
text = "café"
data = text.encode("utf-8")

print(text == data)
print(text == data.decode("utf-8"))

try:
    print("name: " + data)
except TypeError as err:
    print("TypeError:", err)
```

`str(data)` does not decode. It returns the text that Python shows when it prints the bytes object, including the `b` and the quotes:

```python example
data = "José".encode("utf-8")
print(str(data))
print(data.decode("utf-8"))
```

---

## Not every encoding can store every character

An encoding such as ASCII or Latin-1 has fewer than 256 characters. If the text has a character that is not in the encoding, `.encode()` raises `UnicodeEncodeError`. UTF-8 can encode every code point.

```python example
for name in ["ascii", "latin-1", "cp1251", "utf-8"]:
    try:
        print(name, "Жé".encode(name))
    except UnicodeEncodeError as err:
        print(name, "UnicodeEncodeError:", err)
```

There are two different errors. Their names say which direction failed:

| Error | Raised by | Cause |
|---|---|---|
| `UnicodeEncodeError` | `str.encode()` | The text has a character that the encoding does not have. |
| `UnicodeDecodeError` | `bytes.decode()` | The bytes are not valid in the encoding. |

---

## Which encodings fit?

This function should return the names in `candidates` that can encode `text` without an error, in the same order as `candidates`.

It catches the wrong exception, so the first failing encoding stops the program. Fix it.

```python exercise
def encodings_that_fit(text, candidates):
    fits = []
    for name in candidates:
        try:
            text.encode(name)
            fits.append(name)
        except UnicodeDecodeError:
            pass
    return fits

print(encodings_that_fit("café", ["ascii", "latin-1", "utf-8"]))
```

```python tests
names = ["ascii", "latin-1", "cp1251", "utf-8"]

def test_ascii_text():
    "plain ASCII text fits every encoding"
    got = encodings_that_fit("abc", names)
    assert got == names, f'For "abc" the result was {got}. Expected {names}.'

def test_accent():
    "café fits latin-1 and utf-8 only"
    got = encodings_that_fit("café", names)
    assert got == ["latin-1", "utf-8"], f'For "café" the result was {got}. Expected ["latin-1", "utf-8"]: ASCII and cp1251 have no é.'

def test_mixed_scripts():
    "Cyrillic and é together fit utf-8 only"
    got = encodings_that_fit("Жé", names)
    assert got == ["utf-8"], f'For "Жé" the result was {got}. Expected ["utf-8"].'
```

```hint
Look at the table in the previous step. Which error does `.encode()` raise?
```

```hint
Change `UnicodeDecodeError` to `UnicodeEncodeError`.
```

```python solution
def encodings_that_fit(text, candidates):
    fits = []
    for name in candidates:
        try:
            text.encode(name)
            fits.append(name)
        except UnicodeEncodeError:
            pass
    return fits

print(encodings_that_fit("café", ["ascii", "latin-1", "utf-8"]))
```

---

## Scenario: `b'...'` in a report

A colleague's script reads customer names from a network service and writes them to a CSV report. Some rows in the report look like this:

```
b'Jos\xc3\xa9',Madrid
b'Anna',Stockholm
```

The script contains these lines:

```python
name = response_body          # bytes from the network
row = f"{name},{city}"
```

What is the correct fix?

```choice
- Remove the `b'` and `'` from each row with `.replace()` before the row is written
  : This removes the quotes but leaves `\xc3\xa9` as 8 text characters instead of `é`. The real problem is that the name is still `bytes`.
- Change `name` to `str(name)`
  : `str()` on a `bytes` object returns the same text that the f-string already produces: `"b'Jos\\xc3\\xa9'"`. It does not decode.
+ Decode the bytes when they arrive: `name = response_body.decode("utf-8")`, using the encoding that the service states
  : The script must convert bytes to `str` at the point where data comes in, and convert `str` to bytes at the point where data goes out. Between those two points, all text is `str`. Some people call this pattern the "Unicode sandwich".
- Encode the name again with `name.encode("utf-8")`
  : `name` is already `bytes`, and `bytes` has no `.encode()` method. Encoding goes from `str` to `bytes`.
```

---

## Puzzle: bytes per character

This function should return a dictionary that maps each character in `text` to the number of bytes that the character needs in UTF-8.

It uses `len(ch)`, which counts code points, so every value is 1. Fix it.

```python exercise
def utf8_sizes(text):
    return {ch: len(ch) for ch in text}

print(utf8_sizes("aé中😀"))
```

```python tests
def test_sizes():
    "a, é, 中 and 😀 need 1, 2, 3 and 4 bytes"
    got = utf8_sizes("aé中😀")
    want = {"a": 1, "é": 2, "中": 3, "😀": 4}
    assert got == want, f"utf8_sizes('aé中😀') returned {got}. Expected {want}."

def test_empty():
    "empty text gives an empty dictionary"
    assert utf8_sizes("") == {}, "utf8_sizes('') must return {}."
```

```hint
The number of bytes is the length of the encoded character, not of the character.
```

```hint
`len(ch.encode("utf-8"))`
```

```python solution
def utf8_sizes(text):
    return {ch: len(ch.encode("utf-8")) for ch in text}

print(utf8_sizes("aé中😀"))
```

In UTF-8, ASCII characters need 1 byte and other characters need 2, 3 or 4 bytes. The next lesson shows how UTF-8 decides this, and how a program that reads the bytes finds where each character ends.

---

## Recap

- A byte is 8 bits and holds a value from 0 to 255.
- ASCII gives 128 characters the numbers 0 to 127. Lower case letters are 32 more than upper case letters.
- Code pages such as Latin-1, cp1252 and cp1251 give different characters to the values 128 to 255. The byte alone does not say which code page was used.
- Unicode gives every character one code point, from `U+0000` to `U+10FFFF`. Code points 0 to 127 are ASCII.
- `ord()` and `chr()` convert between a character and its code point. `"\u00e9"`, `"\U0001F600"` and `"\N{...}"` write code points in Python code.
- `str` holds code points. `bytes` holds integers from 0 to 255. `.encode()` converts `str` to `bytes`, and `.decode()` converts `bytes` to `str`. `str(data)` does not decode.
- `.encode()` raises `UnicodeEncodeError` when the encoding does not have a character. `.decode()` raises `UnicodeDecodeError` when the bytes are not valid.
- Decode data when it comes in, work with `str`, and encode data when it goes out.
