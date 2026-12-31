---
name: "swedish-deck"
description: "Turn a Swedish word, concept or conversation into a step-by-step lesson or practice deck JSON for the Swedish Trainer. Use when the user says \"make a deck\", \"make a lesson\", \"turn this into questions\", \"give me practice on this\", or asks for drills on a Swedish verb, noun or concept."
---

# Swedish deck builder

Produce a single `.json` file that loads into **Swedish Trainer** (a self-contained HTML app; the user drags deck files onto it or publishes them beside it). The app has no LLM, so every explanation, alternative answer and hint has to be in the JSON.

The trainer is at https://andy7475.github.io/interactive-lessons/swedish/ and the guide for teachers is at https://andy7475.github.io/interactive-lessons/swedish/teacher-guide.html.

**Learner profile (change this line for your student): B1 speaking, A2 to B1 reading and writing. Weakest at written accuracy and less common structures.**

If the user describes a different student in the conversation, use that description. The profile decides the vocabulary, the sentence length and the grammar.

The method: the student understands rather than memorises. One small step at a time. Give reasons for rules. Teach with example sentences, not grammar tables.

The student learns a new word from many examples in different contexts, followed by a lot of writing. **The default output is a lesson**: examples first, then English sentences to translate, from simple to complex. Make a plain mixed deck, without `lesson`, only when the user asks for revision or quick questions on something the student already knows. A plain deck uses all eight question types and has 15 to 25 questions.

Match the level.
- **A1 to A2:** one clause in most sentences, common words, 4 to 6 questions in each step.
- **B1:** short sentences at the start of a step, then two clauses, a fronted time phrase or a modal verb.
- **B2:** most sentences have a subordinate clause (*eftersom, när, innan, att, som*). The last step has sentences like those in a message or a news summary.

Write explanations in plain words and short sentences. Do not use metaphors. Do not invent a reason for a rule. If no reason is known, state the rule only.

## Process

1. Work out what the lesson is *about*: usually the word or concept just discussed. One concept per lesson. For a long vocabulary list, group the words and make several lessons.
2. Divide it into 4 to 7 steps, with one new idea in each. For a verb: the present, then a contrast with a similar verb, then the past, then other forms, then longer sentences. For a noun: the indefinite and definite singular, then the plurals, then with adjectives, then longer sentences. The last step mixes everything.
3. For each step write the examples, the question about them, the practice questions and, in about half the steps, a free writing task. See "The lesson block".
4. Write `notes` last, as a short summary with example sentences. It is shown with mixed practice, not at the start of the lesson.
5. Check it (see the rules below), then give the user the file as `<topic>.json`, using only a-z, 0-9 and `-` in the name.
6. Tell the user to open it on the Edit tab and read the Swedish before a student uses it. Name any sentence or explanation you are less sure of.

## The lesson block

`lesson` is a top-level field beside `deck`, `notes` and `items`. The questions stay in `items`. Each step lists their ids.

```json
"lesson": { "steps": [ {
  "id": "s1",
  "title": "ställer",
  "body": "Read these sentences. Look at the object in each one, and at its position afterwards.",
  "examples": [ { "sv": "Jag ställer flaskan på bordet.", "en": "I put the bottle on the table." } ],
  "notice": { "question": "What do these objects have in common?", "answer": "Each one is upright on its own base." },
  "practice": ["s1a", "s1b"],
  "write": { "prompt": "Write two sentences about...", "checklist": ["Is the verb second?"], "model": "..." }
} ] }
```

The app shows the examples and the `notice` question, then the practice questions in the order given, then the writing task. Missed questions come once more at the end of the step. `write` is optional.

- **Examples:** 4 to 6 in each step, in clearly different situations, with different subjects and nouns.
- **Notice:** ask what the examples have in common or what changed. Do not state the rule in `body`. Put the rule, and the reason if one is known, in `answer`.
- **Practice:** 7 to 10 questions in each step, about 45 in the lesson at B1 and above. At least 80% are `translate` from English to Swedish. Use `mc` and `correct` mainly in contrast steps.
- **Order in a step:** first a sentence that differs from an example by one word. Then a new subject or object, then a plural or *inte*, then a question, then a fronted time phrase, then two joined clauses.
- **Words:** use only words from the examples of this step or an earlier step, words the student knows at this level, or words given in the hint. The practice tests the new idea, not unknown vocabulary.
- **Unclear English:** where the English does not show the tense ("I put"), add `(present)` or `(past)`.
- **Writing:** ask for 3 to 5 sentences about the student's own life. The app cannot correct them, so the checklist names what to look for.

## File shape

```json
{
  "deck": { "id": "kebab-case-stable-id", "title": "…", "description": "…", "level": "B1", "tags": ["grammar"] },
  "notes": [ { "title": "…", "body": "prose with \n line breaks and example sentences" } ],
  "lesson": { "steps": [ … ] },
  "items": [ … ]
}
```

`deck.id` is the stats key: reuse it exactly when extending an existing deck, change it for a new one.

## Every question has the same core

```json
{
  "id": "unique-within-the-deck",
  "type": "flashcard | mc | translate | cloze | build | columns | correct | inflect",
  "question": "what the student is shown",
  "answer": { "correct": ["the right answer"], "other_options": ["decoys"] },
  "alt_answers": ["other wordings that should also pass"],
  "question_lang": "sv",
  "answer_lang": "sv",
  "hint": "shown only on request, before answering",
  "explanation": "the why: shown after they answer",
  "examples": [ { "sv": "…", "en": "…" } ],
  "tags": ["word-order"]
}
```

**`answer` is always an object.** `correct` holds the pieces of the right answer *in order*: one piece for most types, one per gap for `cloze`, one per tile for `build`, one per column for `columns`. `other_options` holds decoys, and whatever the student picks from is simply `correct` + `other_options`, shuffled. Nothing may appear in both lists. Keep `alt_answers` distinct: alternatives are *also right*, options are *also offered*.

Only `id`, `type`, `question` and `answer` are required. `question_lang` / `answer_lang` are `sv` or `en` and default sensibly per type (`flashcard` sv to en; `translate`, `build`, `columns` and `inflect` en to sv; the rest sv to sv): set them explicitly for the other direction. Swedish text gets a speak button and a `lang` attribute automatically based on those two fields, so getting them right is what makes audio and dictionary lookups work.

## What each type adds

**`flashcard`**: nothing. `question` is the front, `correct[0]` the back. Self-graded.

**`mc`**: one entry in `correct`, the wrong choices in `other_options`. Optional `option_notes`, an object keyed by option text, shown only if the student picks that option. Optional `translation` (English gloss). Put `___` in the question where the blank goes. Decoys must be plausible errors the student would make.

**`translate`**: nothing extra; direction comes from the two `_lang` fields. **Be generous with `alt_answers` for sv to en**: English has many equally right renderings, and a false "wrong" is worse than a false "right". Include contractions, and both `idag`/`i dag` style variants for en to sv.

**`cloze`**: the question holds `___` for each gap; `correct` has one entry per gap, in order. Two acceptable words for one gap: `"gick|for"`. Adding `other_options` turns the gaps into click-to-fill from a word bank: easier, for recognition; leave it out and the student types, which is harder and better for spelling. Optional `translation`.

```json
{ "id": "c1", "type": "cloze",
  "question": "Igår ___ jag till affären, ___ den var stängd.",
  "answer": { "correct": ["gick", "men"], "other_options": ["går", "och"] },
  "translation": "Yesterday I went to the shop, but it was closed." }
```

**`build`**: `question` is the English sentence; `correct` is one tile per entry, in the order they should end up. A tile may be more than one word (`"hann inte"` stays one tile). `other_options` are extra tiles that don't belong. Other valid orders go in `alt_answers`. The best drill for word order: use it whenever order is the point.

```json
{ "id": "b1", "type": "build",
  "question": "Yesterday I went to the shop.",
  "answer": { "correct": ["Igår","gick","jag","till","affären"], "other_options": ["jag gick"] },
  "alt_answers": ["Jag gick till affären igår"] }
```

**`columns`**: the student puts each part of the sentence in its column. Use it for the word order of a huvudsats with a bisats. Each entry in `correct` names its column.

```json
{ "id": "k1", "type": "columns",
  "question": "I will be sad if you do not come tomorrow.",
  "answer": { "correct": ["H Fundament: jag", "H Verb 1: blir", "H Objekt: ledsen",
    "B Bisatsord: om|ifall", "B Subjekt: du", "B Satsadverbial: inte", "B Verb 1: kommer", "B Tid: imorgon|i morgon"] } }
```

H is the huvudsats (main clause) and B is the bisats (subordinate clause). The columns are:

- H: `Fundament`, `Verb 1`, `Subjekt`, `Satsadverbial`, `Verb 2`, `Objekt`, `Plats`, `Tid`
- B: `Bisatsord`, `Subjekt`, `Satsadverbial`, `Verb 1`, `Verb 2`, `Objekt`, `Plats`, `Tid`

- Write the parts in the order of the sentence, in lower case except for names. The page adds the capital letter and the full stop.
- Use each column once in a clause. Put adjectives and other adverbs in `Objekt`.
- Separate two right wordings with a bar: `om|ifall`.
- If the bisats is first, leave out `H Fundament`. The whole bisats is the fundament.
- If the fundament is not the subject, name what it is, so that it gets the right colour: `H Fundament (Tid): idag`.
- `"mode": "write"` makes the student type in the columns. Without it the student places tiles.
- `"start"` holds the parts of a sentence that ends with a bisats. The student rewrites it with the bisats first. `answer.correct` then has only H parts, and `H Fundament` is the whole bisats: `"H Fundament: om du inte kommer imorgon"`.
- `"parts"` is the same list on a `translate` question or on an example. The sentence is then shown in colour. The parts must make the same sentence as the answer or the `sv` text.

Use the same sentence several times in a lesson: first `columns` with tiles, then `"mode": "write"`, then `translate` with `parts`. If the sentences come from another author, name the author in `deck.credit`.

**`correct`**: `question` is the faulty sentence, `correct[0]` the fixed one. Make them identical for a decoy with nothing wrong; include roughly one in four, or the student stops reading and just hunts for something to change.

**`inflect`**: nothing extra. The instruction *is* the question, written as a sentence: `"Change \"att gå\" to the simple past."`, `"Put \"en bil\" into the definite plural."` `correct[0]` is the resulting form. Same fields as a flashcard, kept as its own type because it drills production of a form rather than recall of a meaning. Defaults en to sv, since the instruction is in English.

## Rules for good decks

- No vocabulary without a context sentence: that's what `examples` is for.
- The reason goes in `explanation`, arriving after the attempt, never in the question.
- The app ignores capital letters and punctuation when it checks an answer. Use `alt_answers` for other wordings, such as `igår` and `i går`, `de` and `dom`, or another word order.
- No en dashes or em dashes in any text.
- Difficulty rises through the deck. The first question should be one the student will get right.
- Check your own Swedish. Every correct answer must be something a Swede would actually say.
- Before saving: every id in a step's `practice` exists in `items`, and every item is in one step; unique ids; `___` count equals the cloze `correct` length; nothing appearing in both `correct` and `other_options`; `mc` has at least one decoy; `build` has one tile per entry.

## If asked about the app itself

The trainer is one web page with two tabs.

**Practise** has the published lessons, a place to drop deck files, step-by-step lessons and mixed practice. After a wrong answer it colours the words straight away. The student edits the text and presses Check again to update the colours. The answer is shown only on request. Progress is saved in the student's browser.

**Edit** has the lesson steps, a table of all questions, live checks for errors, a preview of one question, **New lesson from template**, and **Download .json**.

A teacher can send the downloaded file to students. It does not have to be published.
