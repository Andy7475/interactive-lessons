---
title: UTF-8, UTF-16 and decoding errors
description: The UTF-8 bit layout, why it is compatible with ASCII, UTF-16 and surrogate pairs, decoding errors, mojibake, error handlers, files and the BOM.
---

```python setup
import unicodedata

def show_bits(ch, encoding="utf-8"):
    data = ch.encode(encoding)
    bits = " ".join(format(b, "08b") for b in data)
    print(f"{ch}  U+{ord(ch):04X}  {len(data)} byte(s): {bits}")
```

## The question

In the last lesson, UTF-8 used 1 byte for `a`, 2 bytes for `é`, 3 bytes for `中` and 4 bytes for `😀`. Here are the 10 bytes of `"aé中😀"`, as hex numbers:

```
61 C3 A9 E4 B8 AD F0 9F 98 80
```

There is no separator between the characters. How does a program that reads these bytes know where each character ends?

```choice
- Every character uses 4 bytes, and the short characters are padded with zeros
  : That is a different encoding, UTF-32. In UTF-8 the 10 bytes above hold 4 characters of different lengths.
+ The first bits of the first byte of each character give the number of bytes in that character
  : UTF-8 puts a length marker in the high bits of the first byte. The next step shows the patterns.
- A table at the start of the file lists where each character starts
  : UTF-8 text has no table or header. Every character contains its own length information.
- The program cannot know without the original text
  : UTF-8 is designed so that any program can decode it without more information.
```

---

## The UTF-8 bit patterns

UTF-8 writes the bits of the code point into one of four patterns. The `x` positions hold the bits of the code point.

| Code points | Bytes | Byte 1 | Byte 2 | Byte 3 | Byte 4 |
|---|---|---|---|---|---|
| `U+0000`–`U+007F` | 1 | `0xxxxxxx` | | | |
| `U+0080`–`U+07FF` | 2 | `110xxxxx` | `10xxxxxx` | | |
| `U+0800`–`U+FFFF` | 3 | `1110xxxx` | `10xxxxxx` | `10xxxxxx` | |
| `U+10000`–`U+10FFFF` | 4 | `11110xxx` | `10xxxxxx` | `10xxxxxx` | `10xxxxxx` |

- A byte that starts with `0` is a complete 1-byte character.
- A byte that starts with `110`, `1110` or `11110` is the first byte of a 2, 3 or 4 byte character. The number of `1` bits before the first `0` is the number of bytes.
- A byte that starts with `10` is a **continuation byte**: byte 2, 3 or 4 of a character.

The setup of this lesson defines `show_bits(ch)`, which prints the UTF-8 bytes of a character in binary.

```python example
for ch in "aé中😀":
    show_bits(ch)
```

Example: `é` is `U+00E9`, which is `11101001` in binary. It is above `U+007F`, so it uses the 2-byte pattern, which has 5 + 6 = 11 `x` positions. The 11-bit value is `00011101001`. The first 5 bits, `00011`, go into byte 1: `110 00011`. The last 6 bits, `101001`, go into byte 2: `10 101001`.

---

## Check: the euro sign

The euro sign `€` is `U+20AC`. How many bytes does it need in UTF-8?

```choice
- 1
  : One byte holds code points up to `U+007F` only.
- 2
  : Two bytes hold code points up to `U+07FF`. `U+20AC` is larger.
+ 3
  : `U+20AC` is between `U+0800` and `U+FFFF`, so it uses the 3-byte pattern. Run `show_bits("€")` in an example cell to check.
- 4
  : Four bytes are used only from `U+10000`.
```

---

## Byte count from a code point

This function should return the number of UTF-8 bytes for a code point, using the ranges in the table. The tests check every boundary between two ranges.

One comparison is wrong. Find and fix it.

```python exercise
def utf8_length(cp):
    if cp <= 0x7F:
        return 1
    elif cp < 0x7FF:
        return 2
    elif cp <= 0xFFFF:
        return 3
    else:
        return 4
```

```python tests
cases = [(0x00, 1), (0x7F, 1), (0x80, 2), (0x7FF, 2), (0x800, 3), (0xFFFF, 3), (0x10000, 4), (0x10FFFF, 4)]

def test_boundaries():
    "the length is correct at both ends of every range"
    for cp, want in cases:
        got = utf8_length(cp)
        assert got == want, f"utf8_length({cp:#x}) returned {got}. Expected {want}."

def test_matches_python():
    "the length agrees with Python's encoder"
    for ch in "aé€中😀":
        want = len(ch.encode("utf-8"))
        got = utf8_length(ord(ch))
        assert got == want, f"For {ch!r} (U+{ord(ch):04X}) utf8_length returned {got}. Python's encoder uses {want} bytes."
```

```hint
Look at the last code point of each range in the table. Is it included by each comparison?
```

```hint
The 2-byte range ends at `U+07FF`, and `U+07FF` itself uses 2 bytes. `cp < 0x7FF` excludes it.
```

```python solution
def utf8_length(cp):
    if cp <= 0x7F:
        return 1
    elif cp <= 0x7FF:
        return 2
    elif cp <= 0xFFFF:
        return 3
    else:
        return 4
```

---

## Decode two bytes by hand

To get the code point back from two bytes, a decoder removes the marker bits and joins the `x` bits. Python has operators for bits:

| Operator | Meaning | Example |
|---|---|---|
| `a & b` | Keep only the bits that are 1 in both | `0b11000011 & 0b00011111` is `0b00011` |
| `a << n` | Move the bits `n` places to the left (multiply by 2ⁿ) | `0b11 << 6` is `0b11000000` |
| `a \| b` | Set the bits that are 1 in either | `0b11000000 \| 0b101001` is `0b11101001` |

`0x1F` is `00011111`. `0x3F` is `00111111`. `b1 & 0x1F` keeps the 5 `x` bits of byte 1. `b2 & 0x3F` keeps the 6 `x` bits of byte 2.

This function should decode a 2-byte UTF-8 character. It does not remove the marker bits from byte 2. Fix it.

```python exercise
def decode_two_bytes(b1, b2):
    return ((b1 & 0x1F) << 6) | b2

print(hex(decode_two_bytes(0xC3, 0xA9)))
```

```python tests
def test_e_acute():
    "C3 A9 decodes to U+00E9 (é)"
    got = decode_two_bytes(0xC3, 0xA9)
    assert got == 0xE9, f"decode_two_bytes(0xC3, 0xA9) returned {got:#x}. Expected 0xe9."

def test_all_two_byte_characters():
    "every 2-byte character decodes correctly"
    for cp in range(0x80, 0x800):
        b1, b2 = chr(cp).encode("utf-8")
        got = decode_two_bytes(b1, b2)
        assert got == cp, f"The bytes {b1:#x} {b2:#x} are U+{cp:04X}, but the function returned {got:#x}."
```

```hint
The marker of byte 2 is the `10` at the start. It must be removed before the bits are joined.
```

```hint
Replace `b2` with `(b2 & 0x3F)`.
```

```python solution
def decode_two_bytes(b1, b2):
    return ((b1 & 0x1F) << 6) | (b2 & 0x3F)

print(hex(decode_two_bytes(0xC3, 0xA9)))
```

---

## Why UTF-8 is compatible with ASCII

The UTF-8 patterns have three results that make UTF-8 safe to use with programs written for ASCII:

1. ASCII characters use one byte with the same value as in ASCII. A file that contains only ASCII is also a valid UTF-8 file, with the same bytes.
2. Every byte of a multi-byte character is 128 or more (its first bit is 1). So a byte below 128 in UTF-8 is always the ASCII character with that value. It is never part of another character.
3. A first byte (`11...`) and a continuation byte (`10...`) have different patterns. A program that starts reading in the middle of a character can skip continuation bytes to find the start of the next character.

```python example
data = "año,中文,😀\n".encode("utf-8")
print(data)
print(data.split(b","))
print([part.decode("utf-8") for part in data.split(b",")])
```

A program splits UTF-8 bytes on the comma byte `b","` without decoding them first. Why does this never split a character into two parts?

```choice
+ The comma is 44, and every byte of a multi-byte character is 128 or more
  : Result 2 above. A value below 128 cannot appear inside a multi-byte character, so every `b","` byte is a real comma.
- Because UTF-8 does not allow commas in multi-byte characters by agreement
  : There is no agreement or rule about commas. It follows from the bit patterns: every byte in a multi-byte character starts with the bit 1.
- It can split a character, but only for emoji
  : Emoji use 4 bytes that are all 128 or more. None of them is 44.
```

This is not true for every encoding. In UTF-16 (later in this lesson) the character `Ⱜ` (`U+2C2C`) is the two bytes `2C 2C`, and `0x2C` is the ASCII comma.

---

## Bytes that are not valid UTF-8

Not every sequence of bytes is valid UTF-8. For example, `0xE9` starts with `1110`, so it must be followed by two continuation bytes. If it is not, `.decode("utf-8")` raises `UnicodeDecodeError`.

```python example
data = "café".encode("cp1252")
print(data)
try:
    data.decode("utf-8")
except UnicodeDecodeError as err:
    print("UnicodeDecodeError:", err)
```

The message gives the byte, its position, and the reason. This message is common when a program reads a file that was saved in cp1252 or Latin-1, as UTF-8. The fix is to decode with the encoding that the file was written with.

Because the patterns are strict, text in other encodings is rarely valid UTF-8 by chance. A successful UTF-8 decode is good evidence that the data is UTF-8.

---

## Mojibake: decoded with the wrong encoding

Latin-1 assigns a character to every value from 0 to 255. So `.decode("latin-1")` never raises an error, whatever the bytes are. cp1252 has a character for all but 5 values. If UTF-8 bytes are decoded with one of these encodings, there is no error, but the text is wrong. Each multi-byte character becomes 2 to 4 wrong characters. This wrong text is called **mojibake** (a Japanese word).

```python example
for text in ["café", "naïve", "it’s", "€5"]:
    wrong = text.encode("utf-8").decode("cp1252")
    print(text, "->", wrong)
```

A report shows the name `JosÃ©`. What happened?

```choice
- The name was stored with a typing error
  : `Ã©` is a regular pattern. It is the 2 UTF-8 bytes of `é` (`C3 A9`) shown as 2 cp1252 characters.
+ The UTF-8 bytes of `José` were decoded as cp1252 or Latin-1
  : `0xC3` is `Ã` and `0xA9` is `©` in both code pages. When you see `Ã` or `â€` followed by another character, suspect UTF-8 decoded as cp1252 or Latin-1.
- The cp1252 bytes of `José` were decoded as UTF-8
  : That direction usually raises `UnicodeDecodeError`, because cp1252 bytes are rarely valid UTF-8. It does not produce `Ã©`.
```

---

## Repair mojibake

If mojibake was made by decoding UTF-8 bytes as cp1252, and no bytes were lost, you can repair it. Encode the text with cp1252 to get the original bytes back, then decode those bytes as UTF-8.

This function should repair text that was decoded as cp1252 by mistake. The two steps are in the wrong direction. Fix it.

```python exercise
def fix_mojibake(text):
    return text.encode("utf-8").decode("cp1252")

print(fix_mojibake("cafÃ©"))
```

```python tests
def test_cafe():
    "cafÃ© becomes café"
    got = fix_mojibake("cafÃ©")
    assert got == "café", f'fix_mojibake("cafÃ©") returned {got!r}. Expected "café".'

def test_apostrophe():
    "itâ€™s becomes it’s"
    got = fix_mojibake("itâ€™s")
    assert got == "it’s", f'fix_mojibake("itâ€™s") returned {got!r}. Expected "it’s". The three characters â€™ are the three UTF-8 bytes of ’.'

def test_ascii():
    "plain ASCII text does not change"
    got = fix_mojibake("plain text")
    assert got == "plain text", f'fix_mojibake("plain text") returned {got!r}.'
```

```hint
The mojibake was made by `.encode("utf-8")` and then `.decode("cp1252")`. To reverse it, do the reverse steps in the reverse order.
```

```hint
`text.encode("cp1252").decode("utf-8")`
```

```python solution
def fix_mojibake(text):
    return text.encode("cp1252").decode("utf-8")

print(fix_mojibake("cafÃ©"))
```

This repair fails when the wrong text was changed after the mistake, for example when it was decoded and encoded twice, or when one of the 5 values that cp1252 does not define was lost. The package `ftfy` ("fixes text for you") detects and repairs many mixed cases.

---

## Error handlers

`.encode()` and `.decode()` take a second argument, `errors`, that says what to do with a character or byte that does not fit.

| `errors=` | On decode | On encode |
|---|---|---|
| `"strict"` (default) | Raise `UnicodeDecodeError` | Raise `UnicodeEncodeError` |
| `"replace"` | Insert `�` (`U+FFFD`) | Insert `?` |
| `"ignore"` | Remove the byte | Remove the character |
| `"backslashreplace"` | Insert `\xe9` | Insert `\xe9` or `\u20ac` |
| `"surrogateescape"` | Store the byte as a special code point, so it can be encoded back to the same byte | Turn those code points back into bytes |

```python example
data = "José".encode("cp1252")
for handler in ["replace", "ignore", "backslashreplace"]:
    print(handler, repr(data.decode("utf-8", errors=handler)))

print(repr("Zoë costs €5".encode("ascii", errors="replace")))
```

You import a file of customer names. Some rows are not valid UTF-8. Which handler is the worst choice?

```choice
+ `errors="ignore"`
  : It removes bytes without a message. `José` becomes `Jos`, and nobody knows that data was lost. Use `"strict"` and fix the encoding, or use `"replace"` so that the `�` shows where data was lost.
- `errors="strict"`
  : The program stops, but the error says which byte failed, so you can find the correct encoding. No data is changed without a message.
- `errors="replace"`
  : Data is lost, but each lost byte is marked with `�`, which you can search for later.
```

---

## Files: always give the encoding

`open()` decodes and encodes for you when it opens a file in text mode (the default). The `encoding` argument sets the encoding.

If you leave it out, the default depends on the Python version. Before Python 3.15, the default is the encoding of the system locale. On Windows this is often cp1252, and on macOS and Linux it is usually UTF-8. From Python 3.15, the default is UTF-8 on every system (PEP 686). A script that leaves out `encoding` can therefore read the same file differently on two computers.

This code writes a file in cp1252, then reads it with two encodings.

```python example
with open("names.txt", "w", encoding="cp1252") as f:
    f.write("José\n")

with open("names.txt", encoding="cp1252") as f:
    print(repr(f.read()))

try:
    with open("names.txt", encoding="utf-8") as f:
        f.read()
except UnicodeDecodeError as err:
    print("UnicodeDecodeError:", err)
```

`open()` also takes `errors=`, with the same values as in the previous step. To read a file as bytes, with no decoding, open it in binary mode: `open(path, "rb")`.

A script reads a UTF-8 file with `open("names.txt")`. It works on your Mac. On a colleague's Windows computer with Python 3.12, it raises `UnicodeDecodeError`. Why?

```choice
- The file was damaged when it was copied to Windows
  : Copying a file does not change its bytes. The same bytes are decoded differently.
+ Without `encoding=`, Python 3.12 uses the locale encoding, which is UTF-8 on the Mac and often cp1252 on Windows
  : The fix is `open("names.txt", encoding="utf-8")`. Then the script reads the file the same way on every computer and every Python version.
- Windows cannot read UTF-8 files
  : Windows programs can read UTF-8. Python on Windows reads UTF-8 when you pass `encoding="utf-8"`.
```

---

## Scenario: the BOM in a CSV file

Some programs put a marker at the start of a UTF-8 file: the bytes `EF BB BF`. This is the **byte order mark** (BOM), the character `U+FEFF` encoded in UTF-8. Excel writes it when you save as "CSV UTF-8", and Windows Notepad wrote it before 2019.

The function below reads such a file and returns the names. The data is in `data`, as bytes. It raises `KeyError: 'name'`, even though the first line of the file reads `name,city`.

The codec `"utf-8-sig"` decodes UTF-8 and removes a BOM at the start, if there is one. Fix the function.

```python exercise
import csv
import io

data = b"\xef\xbb\xbfname,city\nJos\xc3\xa9,Madrid\nAnna,Stockholm\n"

def read_names(data):
    text = data.decode("utf-8")
    reader = csv.DictReader(io.StringIO(text))
    print("columns:", [repr(c) for c in reader.fieldnames])
    return [row["name"] for row in reader]

print(read_names(data))
```

```python tests
def test_with_bom():
    "a file with a BOM gives the names"
    got = read_names(b"\xef\xbb\xbfname,city\nJos\xc3\xa9,Madrid\nAnna,Stockholm\n")
    assert got == ["José", "Anna"], f"The result was {got}. Expected ['José', 'Anna']."

def test_without_bom():
    "a file without a BOM also works"
    got = read_names(b"name,city\nZo\xc3\xab,Paris\n")
    assert got == ["Zoë"], f"For a file without a BOM the result was {got}. Expected ['Zoë']."
```

```hint
Look at the column names that the function prints. The first one has an extra character before `name`.
```

```hint
`data.decode("utf-8-sig")` removes `\ufeff` from the start, and works the same as `"utf-8"` when there is no BOM.
```

```python solution
import csv
import io

data = b"\xef\xbb\xbfname,city\nJos\xc3\xa9,Madrid\nAnna,Stockholm\n"

def read_names(data):
    text = data.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    print("columns:", [repr(c) for c in reader.fieldnames])
    return [row["name"] for row in reader]

print(read_names(data))
```

`U+FEFF` is not visible when printed, so the first column name looks like `name`. `repr()` shows it as `'\ufeffname'`. To read CSV files from Excel, use `open(path, encoding="utf-8-sig", newline="")`.

---

## UTF-16 and UTF-32

UTF-8 is one of three Unicode encodings:

| Encoding | Bytes per character | Used by |
|---|---|---|
| UTF-8 | 1 to 4 | Files, the web, Linux and macOS. About 98% of web pages. |
| UTF-16 | 2 or 4 | Windows APIs, Java, JavaScript, .NET, Excel files |
| UTF-32 | always 4 | Rarely used for storage |

UTF-16 stores each code point up to `U+FFFF` as one 2-byte **code unit**. A code point above `U+FFFF`, such as most emoji, uses two code units, called a **surrogate pair**. The code points `U+D800` to `U+DFFF` are reserved for surrogates and are not characters.

A 2-byte unit can be stored with the large byte first (big-endian, `utf-16-be`) or the small byte first (little-endian, `utf-16-le`). The codec `"utf-16"` writes a BOM (`FF FE` or `FE FF`) at the start so that a reader can tell the order. `bytes.hex(" ")` prints bytes as hex with a space between them.

```python example
for ch in ["A", "é", "中", "😀"]:
    print(ch, ch.encode("utf-16-be").hex(" "), "|", ch.encode("utf-16-le").hex(" "))

print("with BOM:", "A".encode("utf-16").hex(" "))
print("utf-32:  ", "A".encode("utf-32-be").hex(" "))
```

`😀` is `U+1F600`. In UTF-16 it is the surrogate pair `D83D DE00`.

---

## Check: lengths in Python and JavaScript

In Python, `len("😀")` is 1. In JavaScript, `"😀".length` is 2. Why?

```choice
- JavaScript counts bytes in UTF-8
  : `😀` is 4 bytes in UTF-8, not 2.
+ JavaScript counts UTF-16 code units, and `😀` is a surrogate pair of two units
  : Python `str` counts code points. JavaScript, Java and C# strings count UTF-16 code units. The two counts are different for every character above `U+FFFF`.
- Python is wrong, because an emoji is two characters
  : `😀` is one code point. Some emoji are several code points; lesson 4 covers those. This one is not.
```

When two systems check a length limit, for example a web form in JavaScript and an API in Python, they can disagree about text that contains emoji.

---

## Puzzle: guess the encoding of a file

This function should guess the encoding of some bytes. It must check in this order:

1. Bytes that start with the UTF-8 BOM `b"\xef\xbb\xbf"`: return `"utf-8-sig"`.
2. Bytes that start with a UTF-16 BOM, `b"\xff\xfe"` or `b"\xfe\xff"`: return `"utf-16"`.
3. Bytes that decode as UTF-8 without an error: return `"utf-8"`.
4. Anything else: return `"cp1252"`.

The starter checks in the wrong order, so a file with a UTF-8 BOM gets the answer `"utf-8"`. Fix the order. `data.startswith(prefix)` checks the first bytes.

```python exercise
def guess_encoding(data):
    try:
        data.decode("utf-8")
        return "utf-8"
    except UnicodeDecodeError:
        pass
    if data.startswith(b"\xef\xbb\xbf"):
        return "utf-8-sig"
    if data.startswith(b"\xff\xfe") or data.startswith(b"\xfe\xff"):
        return "utf-16"
    return "cp1252"
```

```python tests
def test_utf8_bom():
    "bytes with a UTF-8 BOM give utf-8-sig"
    data = "\ufeffname".encode("utf-8")
    got = guess_encoding(data)
    assert got == "utf-8-sig", f"For {data!r} the result was {got!r}. Expected 'utf-8-sig'. A BOM is valid UTF-8, so the BOM check must come first."

def test_utf16():
    "bytes with a UTF-16 BOM give utf-16"
    data = "hi".encode("utf-16")
    got = guess_encoding(data)
    assert got == "utf-16", f"For {data!r} the result was {got!r}. Expected 'utf-16'."

def test_utf8():
    "UTF-8 bytes without a BOM give utf-8"
    data = "café".encode("utf-8")
    got = guess_encoding(data)
    assert got == "utf-8", f"For {data!r} the result was {got!r}. Expected 'utf-8'."

def test_cp1252():
    "cp1252 bytes give cp1252"
    data = "café".encode("cp1252")
    got = guess_encoding(data)
    assert got == "cp1252", f"For {data!r} the result was {got!r}. Expected 'cp1252'."

def test_empty():
    "empty bytes give utf-8"
    got = guess_encoding(b"")
    assert got == "utf-8", f"For b'' the result was {got!r}. Expected 'utf-8'."
```

```hint
The BOM `EF BB BF` is valid UTF-8 (it is the character `U+FEFF`). Which check returns first for these bytes?
```

```hint
Move the two `startswith` checks above the `try` block.
```

```python solution
def guess_encoding(data):
    if data.startswith(b"\xef\xbb\xbf"):
        return "utf-8-sig"
    if data.startswith(b"\xff\xfe") or data.startswith(b"\xfe\xff"):
        return "utf-16"
    try:
        data.decode("utf-8")
        return "utf-8"
    except UnicodeDecodeError:
        pass
    return "cp1252"
```

The last rule is a guess. Bytes that are not UTF-8 can be cp1252, Latin-1, cp1251 or another code page. Packages such as `charset-normalizer` guess from letter frequencies, but no method is certain. The best fix is to ask the sender which encoding they used.

---

## Recap

- UTF-8 uses 1 to 4 bytes per code point. The first bits of the first byte give the length. Continuation bytes start with `10`.
- ASCII text is valid UTF-8 with the same bytes. Bytes below 128 in UTF-8 are always ASCII characters, so you can split UTF-8 bytes on ASCII separators.
- Bytes that do not follow the patterns raise `UnicodeDecodeError`, which usually means the data is in another encoding.
- Decoding UTF-8 bytes as cp1252 or Latin-1 gives mojibake (`Ã©`) without an error. `text.encode("cp1252").decode("utf-8")` can repair it.
- `errors=` chooses what happens to characters or bytes that do not fit. `"ignore"` loses data without a message.
- Give `encoding=` to `open()`. Use `"utf-8-sig"` for files that may start with a BOM.
- UTF-16 uses 2-byte code units, and two units (a surrogate pair) for code points above `U+FFFF`. JavaScript and Java count UTF-16 units; Python counts code points.
