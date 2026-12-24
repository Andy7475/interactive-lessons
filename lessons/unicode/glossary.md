# Glossary

## ASCII
A table from 1963 that gives a number from 0 to 127 to the English letters, the digits, common punctuation and some control codes. Most later encodings use the same numbers for these characters.

## bidirectional control character
Also: right-to-left override, direction override character, bidirectional override character
An invisible character that changes the order in which text is displayed. It does not change the order in which the text is stored.

## bit
Also: binary digit
One binary digit: 0 or 1.

## BOM
Also: byte order mark
Byte order mark. The character `U+FEFF`, written at the start of a file. In UTF-16 it shows which byte of each pair comes first. In UTF-8 it only marks the file as UTF-8.

## byte
A group of 8 bits. Files, network messages and memory are sequences of bytes. One character of text can need one byte or several bytes.

## case folding
Also: `casefold()`, `str.casefold()`
A change of text to a form for comparison without case. It is similar to lower case, but it changes more characters. For example, `ß` becomes `ss`.

## code page
Also: character set
A table that gives a character to each value of one byte. Different code pages give different characters to the values 128 to 255. Examples are Latin-1 and cp1251.

## code point
The number that Unicode gives to one character. It is written as `U+` and hexadecimal digits. For example, the code point of `é` is `U+00E9`.

## code unit
Also: UTF-16 unit
The fixed-size number that an encoding is built from. A code unit is 1 byte in UTF-8 and 2 bytes in UTF-16. One code point can need more than one code unit.

## combining mark
Also: combining accent
A code point that is drawn together with the character before it. An example is `U+0301`, which adds an acute accent.

## compatibility character
A character that Unicode includes so that text from older code pages can be converted to Unicode and back. It has a plain equivalent. For example, the plain equivalent of the ligature `ﬁ` is the two letters `fi`.

## continuation byte
In UTF-8, any byte of a character after its first byte. Its first two bits are `10`.

## cp1252
Also: `cp1252`, Windows-1252
The code page that Windows uses for Western European languages. It is similar to Latin-1, but has more printable characters, such as `€`.

## decode
Also: `.decode()`, decoded, decoding
To convert bytes to text. The program must use the same encoding that was used to write the bytes.

## encode
Also: `.encode()`, encoded
To convert text to bytes, using the rules of an encoding.

## encoding
Also: codec
The rules for converting text to bytes, and bytes back to text. Examples are UTF-8, UTF-16 and Latin-1. In Python, the code that applies the rules is called a codec.

## general category
A two-letter code that Unicode gives to every code point to say what type of character it is. For example, `Lu` is an upper case letter and `Nd` is a decimal digit.

## glyph
The picture that a font has for a character, or for a sequence of characters.

## grapheme cluster
Also: grapheme
One or more code points that a reader sees as one character. For example, `e` followed by a combining accent is one grapheme cluster.

## hexadecimal
Also: hex, base 16
Numbers written in base 16, with the digits `0` to `9` and `A` to `F`. Two hexadecimal digits can write any value of one byte. Python writes `0x` before a hexadecimal number.

## homoglyph
Also: confusable, look-alike letter
A character that looks the same as another character, or almost the same, but has a different code point. For example, Latin `a` and Cyrillic `а`.

## Latin-1
Also: `latin-1`, ISO-8859-1
A code page for Western European languages. Its 256 characters have the same numbers as the first 256 code points of Unicode.

## locale
The language and region settings of a computer or program. On some systems, the default encoding for files depends on the locale.

## mojibake
Wrong text that appears when bytes are decoded with a different encoding from the one that was used to write them. For example, `é` appears as `Ã©`.

## NFC
A normalization form. It uses one code point for a letter with an accent, where Unicode has one.

## NFD
A normalization form. It splits a letter with an accent into the base letter and a combining mark, where Unicode defines that split.

## NFKC and NFKD
Only: NFKC, NFKD
Normalization forms that also replace compatibility characters with their plain equivalents. NFKC then composes letters and accents, as NFC does. NFKD splits them, as NFD does.

## normalization
Also: normalize
The conversion of text to one chosen form, so that texts that Unicode defines as equivalent have the same code points.

## precomposed
One code point for a letter together with its accent, such as `é` (`U+00E9`). The other way to write it is the letter followed by a combining mark.

## regional indicator
One of 26 code points that represent the letters `A` to `Z` in flags. Two of them together form the flag for a two-letter country code.

## script
Only: script of a character, scripts, one script, any script, some scripts, Many scripts, every script, name usually starts with the script
A set of letters and signs used to write one or more languages. Examples are Latin, Cyrillic and Arabic. In this course the word also has its other meaning: a short program.

## surrogate pair
Also: surrogate
Two UTF-16 code units that together store one code point above `U+FFFF`. The code points `U+D800` to `U+DFFF` are reserved for this use.

## Unicode
A standard that gives a number, a name and other properties to the characters of the world's writing systems.

## Unicode property
Also: Unicode properties
A fact that Unicode records about a character, such as its general category or its script. The `regex` package can match characters by property.

## UTF-16
An encoding that uses 2 or 4 bytes for each code point. Windows, Java and JavaScript use it for text in memory.

## UTF-32
An encoding that uses 4 bytes for every code point.

## UTF-8
Also: `utf-8`
An encoding that uses 1 to 4 bytes for each code point. It is the most common encoding for files and web pages.

## variation selector
An invisible code point that selects how the character before it is drawn. For example, `U+FE0F` asks for the colour emoji form.

## zero width joiner
Also: ZWJ
The invisible code point `U+200D`. Between two emoji, it asks the font to draw them as one picture. Some scripts also use it to join letters.
