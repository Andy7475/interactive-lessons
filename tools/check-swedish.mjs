// Checks the Swedish decks with the validation code from swedish/index.html,
// and checks that decks/catalog.json lists every deck with the right details.
// Run: node tools/check-swedish.mjs
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const dir = new URL("../swedish/", import.meta.url);
const read = f => readFileSync(new URL(f, dir), "utf8");
const page = read("index.html");
const cut = (from, to) => {
  const a = page.indexOf(from), b = page.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`swedish/index.html: cannot find "${from}"`);
  return page.slice(a, b);
};
const sandbox = {};
vm.runInNewContext(
  cut("function norm(s)", "function lev(") +
  cut("const TYPES =", "/* VALIDATION END */") +
  "\nthis.validateDeck = validateDeck;", sandbox);

const problems = [];
const check = (file) => {
  let deck;
  try { deck = JSON.parse(read(file)); }
  catch (e) { problems.push(`${file}: ${e.message}`); return null; }
  for (const e of sandbox.validateDeck(deck)) problems.push(`${file}: ${e}`);
  return deck;
};

check("lesson-template.json");
check("sample-deck.json");
const catalog = JSON.parse(read("decks/catalog.json")).decks;
const files = readdirSync(new URL("decks/", dir)).filter(f => f.endsWith(".json") && f !== "catalog.json");
const ids = new Map();
for (const f of files) {
  if (!/^[a-z0-9][a-z0-9-]*\.json$/.test(f)) problems.push(`decks/${f}: use only a-z, 0-9 and - in the file name`);
  const deck = check("decks/" + f)?.deck;
  if (!deck) continue;
  if (ids.has(deck.id)) problems.push(`decks/${f}: has the same deck id as ${ids.get(deck.id)}`);
  ids.set(deck.id, f);
  const entry = catalog.find(c => c.file === f);
  if (!entry) { problems.push(`decks/catalog.json: ${f} is not listed`); continue; }
  for (const k of ["id", "title"]) if (entry[k] !== deck[k]) problems.push(`decks/catalog.json: the ${k} of ${f} must be "${deck[k]}"`);
}
for (const c of catalog) if (!files.includes(c.file)) problems.push(`decks/catalog.json: there is no file ${c.file}`);

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log(`${files.length} Swedish deck(s), the template and the sample are valid.`);
