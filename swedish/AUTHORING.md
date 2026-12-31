# Writing a Swedish lesson

This folder is separate from the coding lessons. Those use Markdown files and the format in the main `AUTHORING.md`. A Swedish lesson is one JSON file, called a deck.

| File | What it is |
|---|---|
| `index.html` | The Swedish Trainer. One file, with no server. |
| `lesson-template.json` | The starting point for a new lesson. Edit this file to change the template. |
| `sample-deck.json` | A short lesson with one question of each type, for teachers to download. |
| `teacher-guide.html` | The guide for teachers. Update it when the trainer changes. |
| `claude-skill/swedish-deck/SKILL.md` | The Claude skill for teachers. The site workflow makes `swedish-deck-skill.zip` from it. |
| `decks/*.json` | The published lessons. |
| `decks/catalog.json` | The list of lessons shown on the page. |

## Make a lesson without writing JSON

1. Open the trainer and go to the **Edit** tab.
2. Press **New lesson from template**, or choose an existing lesson from the list.
3. Change the text. The panel at the top says what must be fixed.
4. Press **Load into practice** to try it, and **Download .json** to save it.

A student can drop the downloaded file on the page. It does not have to be published.

## Publish a lesson

1. Put the file in `decks/`. Use only `a-z`, `0-9` and `-` in the file name.
2. Add an entry to `decks/catalog.json` with `file`, `id`, `title`, `description` and `level`. The `id` and `title` must be the same as in the deck.
3. Run `node tools/check-swedish.mjs`.
4. Push to `main`.

The direct link for students is `https://andy7475.github.io/interactive-lessons/swedish/?deck=<file name>`.

Do not change the `id` of a published deck or of its questions. Students' progress is stored under those ids.

## How a lesson works

Each step has three parts:

1. **Read.** The student reads the example sentences, then answers a question about what they have in common. The answer is shown when the student asks for it.
2. **Practise.** The questions of the step, in the order given. The questions the student missed come once more at the end of the step.
3. **Write** (optional). The student writes sentences of their own and compares them with a checklist and an example answer. The page cannot correct free writing. The student can copy the text and send it to a teacher or to Claude.

Every lesson has these buttons. A lesson file does not need anything for them.

- **Previous** goes back one question, or from the first question to the examples.
- **Skip** goes on without an answer. The step stays incomplete, and the lesson page offers the skipped questions later.
- **I know this** goes on and marks the question, or the whole step, as complete. It is not counted as a right answer in the score. It can be undone for a step on the lesson page.
- Skipping the writing task does not make a step incomplete.

## File structure

```json
{
  "deck": { "id": "lesson-dricka", "title": "Lesson: dricka", "description": "...", "level": "B1", "tags": ["lesson"] },
  "notes": [ { "title": "Summary", "body": "..." } ],
  "lesson": { "steps": [ {
    "id": "s1",
    "title": "dricker",
    "body": "What to look at in the examples.",
    "examples": [ { "sv": "Jag dricker kaffe.", "en": "I drink coffee." } ],
    "notice": { "question": "What do the examples have in common?", "answer": "..." },
    "practice": ["q1", "q2"],
    "write": { "prompt": "...", "checklist": ["..."], "model": "..." }
  } ] },
  "items": [ {
    "id": "q1", "type": "translate",
    "question": "She drinks coffee.",
    "answer": { "correct": ["Hon dricker kaffe."] },
    "alt_answers": [], "hint": "...", "explanation": "..."
  } ]
}
```

- `lesson` is optional. A deck without it is practised in mixed order.
- `practice` lists question ids from `items`. The same questions can also be practised in mixed order after the lesson.
- Question types: `translate`, `mc`, `cloze`, `build`, `columns`, `correct`, `inflect`, `flashcard`.
- The page ignores capital letters and punctuation when it checks an answer. List other correct wordings in `alt_answers`.

## Word order columns

A `columns` question shows the columns of a Swedish sentence. The student puts each part in its column. Each part of the answer names its column.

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

`decks/bisats-columns.json` uses all of these.

## Credit

If the sentences come from another author, name the author in `deck.credit`. The text is shown on the lesson page.

## Guidelines

- One new idea in each step.
- 4 to 6 examples in each step, in different situations.
- 6 to 10 questions in each step. Most of them are English sentences to translate into Swedish.
- The first question is close to an example. Later questions change the subject, add *inte*, ask a question, or join two clauses.
- Use only words that are in the examples of this step or an earlier one, or give the word in the hint.
- English "put" is the same in the present and the past. Where the English is unclear, add `(present)` or `(past)`.
- Write out the reason in `explanation`.
