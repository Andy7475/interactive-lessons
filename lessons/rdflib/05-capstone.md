---
title: Capstone: a registry update
description: Write seven functions that load, query and change the university graph, using ideas from all four lessons, and check them against 19 tests.
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl
files: university.ttl
---

```python setup
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD

UNI = Namespace("http://example.org/uni#")

def fresh():
    return Graph().parse("university.ttl")

UPDATE = """
@prefix uni: <http://example.org/uni#> .

uni:iris a uni:Student ;
    uni:name "Iris Novak" ;
    uni:yearOfStudy "1" ;
    uni:enrolledIn uni:qm101 , uni:la101 .

uni:liam a uni:Student ;
    uni:name "Liam O'Neill" ;
    uni:yearOfStudy 2 ;
    uni:enrolledIn uni:stats201 .

uni:jo a uni:Professor ;
    uni:name "Jo Kim" ;
    uni:memberOf uni:physics ;
    uni:teaches uni:qm101 .

uni:qm101 uni:taughtBy uni:jo .

uni:history a uni:Department ;
    uni:name "History" .

uni:erin uni:enrolledIn uni:la101 .
"""

g = fresh()
```

## The task

The university registry sends changes to the graph as Turtle text. The text is in the variable `UPDATE`:

```python example
print(UPDATE)
```

Your task is to write seven functions. Each one takes the graph as its first argument:

| Function | What it does |
|---|---|
| `load_update(graph, text)` | adds the triples in the Turtle text, and returns the number of new triples |
| `names_of_class(graph, cls)` | returns the names of every instance of `cls` and of its subclasses |
| `students_per_department(graph)` | counts the students who take a course of each department |
| `course_names(graph, student_name)` | returns the names of a student's courses |
| `remove_person(graph, person)` | removes a person from the graph completely |
| `promote_all(graph)` | moves every student up one year |
| `department_graph(graph, dept)` | returns a new graph with the courses of one department |

The task uses ideas from all four lessons: parsing, literals and sets of triples (lesson 1), triple patterns and the class hierarchy (lesson 2), SPARQL (lesson 3), and changing a graph (lesson 4).

The update contains the triple `uni:erin uni:enrolledIn uni:la101`. `university.ttl` already contains this triple. How many triples does this line add to the graph?

```choice
- 1, because `parse` adds every triple in the text
  : `parse` reads every triple, but a graph is a set. Adding a triple that is already in the graph does not change the graph.
+ 0
  : A graph stores each triple once. So `load_update` must count the triples by comparing `len(graph)` before and after, not by counting the lines in the text.
- 2, because Erin is now enrolled twice
  : A graph cannot hold the same triple twice. Erin is enrolled in `uni:la101` once.
```

---

## How the checks work

Every code cell in this lesson runs this setup first:

```python
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD

UNI = Namespace("http://example.org/uni#")

def fresh():
    return Graph().parse("university.ttl")

g = fresh()
```

It also sets `UPDATE` to the text in the previous step. `fresh()` returns a new copy of the university graph. The checks call your functions on new copies, so a change that one check makes does not affect the next check.

The capstone is one exercise. When you press **Check**, the page runs all 19 checks and lists each one with ✓ or ✗. Each failed check says what your function returned and what was expected. **Show the checks** shows the test code.

The starter code has a first version of each function. Each version has a mistake of a kind that the lessons described.

The update stores Iris's year as `"1"`, with no datatype. What does `Literal("1").toPython() + 1` do?

```choice
- It returns `2`
  : A literal with no datatype is a string literal. `toPython()` returns the Python string `"1"`.
+ It raises `TypeError`
  : `toPython()` returns the string `"1"`, and Python cannot add a string and an integer. Convert the value with `int(...)` first. This is why `promote_all` must handle Iris.
- It returns `"11"`
  : `"1" + 1` does not join the values. Python raises `TypeError` for a string plus an integer.
```

---

## The requirements

The checks test these results. "Base graph" means `university.ttl`. "Updated graph" means the base graph after `load_update(graph, UPDATE)`.

1. `load_update` returns 16 for `UPDATE`, and 0 when it loads the same text a second time.
2. `names_of_class` returns a set of Python strings. For `UNI.Staff` on the base graph, it returns the names of Ada, Ben, Carla and Dev. Ada is a `uni:Professor`, which is a subclass of `uni:Lecturer`, which is a subclass of `uni:Staff`.
3. `students_per_department` returns a dictionary from each department name to a Python `int`. Each student counts once for each department. A department with no students has 0. Base graph: `{"Physics": 3, "Mathematics": 2}`.
4. `course_names` returns a sorted list of course names. It works for every name, including `Liam O'Neill`, and returns `[]` for a name that is not in the graph. Pass the name with `initBindings`.
5. `remove_person` removes every triple that has the person as subject or as object, and returns the number of triples removed. For `uni:jo` in the updated graph, this is 5.
6. After `promote_all`, every student has exactly one `uni:yearOfStudy`, and each value is an integer literal one more than before.
7. `department_graph` returns an rdflib `Graph`. For each course that the department offers, it contains three triples: the course's `rdf:type`, its `uni:name` and its `uni:offeredBy`. Use a SPARQL `CONSTRUCT` query.

```python exercise
def load_update(graph, text):
    graph.parse(text)
    return len(graph)


def names_of_class(graph, cls):
    return {graph.value(x, UNI.name) for x in graph.subjects(RDF.type, cls)}


def students_per_department(graph):
    query = """
    SELECT ?dname (COUNT(?s) AS ?n) WHERE {
        ?d a uni:Department ; uni:name ?dname .
        ?c uni:offeredBy ?d .
        ?s uni:enrolledIn ?c .
    } GROUP BY ?dname
    """
    return {str(row.dname): row.n for row in graph.query(query, initNs={"uni": UNI})}


def course_names(graph, student_name):
    query = f"""
    SELECT ?cname WHERE {{
        ?s uni:name '{student_name}' ; uni:enrolledIn ?c .
        ?c uni:name ?cname .
    }}
    """
    return [str(row.cname) for row in graph.query(query, initNs={"uni": UNI})]


def remove_person(graph, person):
    before = len(graph)
    graph.remove((person, None, None))
    return before - len(graph)


def promote_all(graph):
    for s in graph.subjects(RDF.type, UNI.Student):
        year = graph.value(s, UNI.yearOfStudy)
        graph.add((s, UNI.yearOfStudy, Literal(year.toPython() + 1)))


def department_graph(graph, dept):
    query = """
    CONSTRUCT { ?c a uni:Course }
    WHERE { ?c a uni:Course ; uni:offeredBy ?d . }
    """
    return graph.query(query, initNs={"uni": UNI}, initBindings={"d": dept})


print(names_of_class(g, UNI.Staff))
print(students_per_department(g))
```

```python tests report
def _updated():
    graph = fresh()
    graph.parse(data=UPDATE, format="turtle")
    return graph

_ns = fresh().namespace_manager

def _show(triples):
    # Short form of triples, for example "uni:la101 uni:name 'Linear Algebra'".
    return "\n".join("  " + " ".join(term.n3(_ns) for term in t) for t in sorted(triples)) or "  (none)"

def _load(graph):
    try:
        return load_update(graph, UPDATE)
    except Exception as e:
        raise AssertionError(
            f"load_update raised {type(e).__name__}: {str(e)[:120]}\n"
            "graph.parse(text) reads text as a file path or URL. To parse a string, use graph.parse(data=text, format=\"turtle\")."
        )

def test_load_count():
    "1a. load_update returns 16 for UPDATE"
    graph = fresh()
    before = len(graph)
    got = _load(graph)
    assert len(graph) == before + 16, f"The graph has {len(graph) - before} more triples after load_update. Expected 16. Parse the text with graph.parse(data=text, format=\"turtle\")."
    assert got == 16, f"load_update returned {got!r}. Expected 16: the number of triples added, len(graph) after minus len(graph) before."

def test_load_twice():
    "1b. loading the same update a second time returns 0"
    graph = fresh()
    _load(graph)
    got = _load(graph)
    assert got == 0, f"The second load_update returned {got!r}. Expected 0, because every triple is already in the graph."

def test_names_type():
    "2a. names_of_class returns a set of Python strings"
    got = names_of_class(fresh(), UNI.Student)
    assert isinstance(got, set), f"names_of_class returned {type(got).__name__}. Expected a set."
    kinds = sorted({type(x).__name__ for x in got})
    assert kinds == ["str"], f"The set contains values of type {kinds}. Convert each name with str(...)."

def test_names_staff():
    "2b. names_of_class(UNI.Staff) includes the instances of subclasses"
    got = {str(x) for x in names_of_class(fresh(), UNI.Staff)}
    expected = {"Ada Byrne", "Ben Okafor", "Carla Ruiz", "Dev Patel"}
    assert got == expected, (
        f"names_of_class(UNI.Staff) returned {sorted(got)}. Expected {sorted(expected)}. "
        "No one has rdf:type uni:Staff directly. rdflib does not infer types: follow rdfs:subClassOf with "
        "graph.transitive_subjects(RDFS.subClassOf, cls)."
    )

def test_names_person_updated():
    "2c. names_of_class(UNI.Person) on the updated graph has 11 names"
    got = {str(x) for x in names_of_class(_updated(), UNI.Person)}
    assert len(got) == 11 and "Jo Kim" in got and "Iris Novak" in got, f"Got {len(got)} names: {sorted(got)}. Expected the 4 base staff, the 4 base students, Iris, Liam and Jo."

def test_dept_base():
    "3a. students_per_department on the base graph: Physics 3, Mathematics 2"
    got = students_per_department(fresh())
    got = {k: (v.toPython() if hasattr(v, "toPython") else v) for k, v in dict(got).items()}
    assert got == {"Physics": 3, "Mathematics": 2}, (
        f"Got {got}. Expected {{'Physics': 3, 'Mathematics': 2}}. Farid takes two Mathematics courses, "
        "so COUNT(?s) counts him twice. Use COUNT(DISTINCT ?s)."
    )

def test_dept_zero():
    "3b. a department with no students has 0"
    got = students_per_department(_updated())
    assert "History" in got, (
        f"The departments are {sorted(got)}. History has no courses, so the pattern for courses and students finds no row for it. "
        "Put that part of the query in OPTIONAL { ... }."
    )
    value = got["History"]
    value = value.toPython() if hasattr(value, "toPython") else value
    assert value == 0, f"History is {value!r}. Expected 0."

def test_dept_ints():
    "3c. the counts are Python ints, not rdflib literals"
    got = students_per_department(fresh())
    kinds = sorted({type(v).__name__ for v in got.values()})
    assert kinds == ["int"], f"The values have type {kinds}. Convert each count with .toPython()."

def test_courses_erin():
    "4a. course_names('Erin Walsh') is sorted"
    got = course_names(fresh(), "Erin Walsh")
    assert got == ["Linear Algebra", "Quantum Mechanics I"], f"Got {got!r}. Expected ['Linear Algebra', 'Quantum Mechanics I'], sorted."

def test_courses_quote():
    "4b. course_names works for a name with an apostrophe"
    got = course_names(_updated(), "Liam O'Neill")
    assert got == ["Statistics"], (
        f"Got {got!r}. Expected ['Statistics']. Putting the name into the query text breaks the query when the name "
        "contains a quote. Use ?name in the query and pass initBindings={\"name\": Literal(student_name)}."
    )

def test_courses_unknown():
    "4c. course_names for an unknown name is []"
    got = course_names(fresh(), "Nobody Here")
    assert got == [], f"Got {got!r}. Expected []."

def test_remove_count():
    "5a. remove_person(uni:jo) removes 5 triples"
    graph = _updated()
    got = remove_person(graph, UNI.jo)
    assert got == 5, (
        f"remove_person returned {got!r}. Expected 5: 4 triples with uni:jo as subject and "
        "1 triple (uni:qm101 uni:taughtBy uni:jo) with uni:jo as object."
    )

def test_remove_none_left():
    "5b. no triple mentions the person after remove_person"
    graph = _updated()
    remove_person(graph, UNI.jo)
    left = [t for t in graph if UNI.jo in t]
    assert not left, f"These triples still mention uni:jo:\n{_show(left)}\nAlso remove (None, None, person)."

def test_remove_others_kept():
    "5c. remove_person does not remove other triples"
    graph = _updated()
    before = len(graph)
    remove_person(graph, UNI.jo)
    assert before - len(graph) <= 5, f"{before - len(graph)} triples were removed. Expected 5."
    assert (UNI.qm101, UNI.name, Literal("Quantum Mechanics I")) in graph, "The name of uni:qm101 was removed."

def test_promote_one_value():
    "6a. after promote_all each student has exactly one year"
    graph = fresh()
    promote_all(graph)
    counts = {str(graph.value(s, UNI.name)): len(list(graph.objects(s, UNI.yearOfStudy))) for s in graph.subjects(RDF.type, UNI.Student)}
    bad = {k: v for k, v in counts.items() if v != 1}
    assert not bad, f"Number of years for each student: {counts}. g.add keeps the old value. Use g.set to replace it."

def test_promote_values():
    "6b. promote_all on the base graph: Erin 2, Farid 3, Gwen 3, Hugo 4"
    graph = fresh()
    promote_all(graph)
    got = {str(graph.value(s, UNI.name)): sorted(o.toPython() for o in graph.objects(s, UNI.yearOfStudy)) for s in graph.subjects(RDF.type, UNI.Student)}
    expected = {"Erin Walsh": [2], "Farid Haddad": [3], "Gwen Lee": [3], "Hugo Martin": [4]}
    assert got == expected, f"Years: {got}. Expected {expected}."

def test_promote_text_year():
    "6c. promote_all changes Iris's year \"1\" to the integer literal 2"
    graph = _updated()
    promote_all(graph)
    got = list(graph.objects(UNI.iris, UNI.yearOfStudy))
    assert got == [Literal(2)], (
        f"Iris's years are {[o.n3(_ns) for o in got]}. Expected [Literal(2)], with datatype xsd:integer. "
        "Her year is the string literal \"1\". Convert it with int(...) before you add 1."
    )

def test_dept_graph_type():
    "7a. department_graph returns a Graph"
    got = department_graph(fresh(), UNI.maths)
    assert isinstance(got, Graph), f"department_graph returned {type(got).__name__}. The result of a CONSTRUCT query has the new graph in its .graph attribute."

def test_dept_graph_triples():
    "7b. department_graph(uni:maths) has the 6 triples for 2 courses"
    got = department_graph(fresh(), UNI.maths)
    got = getattr(got, "graph", got)
    expected = set()
    for c, name in [(UNI.la101, "Linear Algebra"), (UNI.stats201, "Statistics")]:
        expected |= {(c, RDF.type, UNI.Course), (c, UNI.name, Literal(name)), (c, UNI.offeredBy, UNI.maths)}
    found = set(got)
    missing = expected - found
    extra = found - expected
    assert not missing and not extra, f"Missing triples:\n{_show(missing)}\nTriples that must not be there:\n{_show(extra)}"
```

```hint
Start with the first failed check in the list. Each message names the method or the SPARQL feature to use. The lesson that covers each one is in the table in the next step.
```

```hint
`load_update`: use `graph.parse(data=text, format="turtle")` and compare `len(graph)` before and after. `names_of_class`: loop over `graph.transitive_subjects(RDFS.subClassOf, cls)`, which includes `cls` itself. `remove_person`: also remove `(None, None, person)`.
```

```hint
`students_per_department`: `COUNT(DISTINCT ?s)`, and put the course and student patterns inside `OPTIONAL { }`. `course_names`: write `?s uni:name ?name` and pass `initBindings={"name": Literal(student_name)}`, then sort the result.
```

```hint
`promote_all`: loop over `list(graph.subjects(...))` and use `graph.set((s, UNI.yearOfStudy, Literal(int(year.toPython()) + 1)))`. `department_graph`: put three triple patterns in the `CONSTRUCT { }` template and return `graph.query(...).graph`.
```

```python solution
def load_update(graph, text):
    before = len(graph)
    graph.parse(data=text, format="turtle")
    return len(graph) - before


def names_of_class(graph, cls):
    names = set()
    for c in graph.transitive_subjects(RDFS.subClassOf, cls):
        for x in graph.subjects(RDF.type, c):
            names.add(str(graph.value(x, UNI.name)))
    return names


def students_per_department(graph):
    query = """
    SELECT ?dname (COUNT(DISTINCT ?s) AS ?n) WHERE {
        ?d a uni:Department ; uni:name ?dname .
        OPTIONAL {
            ?c uni:offeredBy ?d .
            ?s uni:enrolledIn ?c .
        }
    } GROUP BY ?dname
    """
    return {str(row.dname): row.n.toPython() for row in graph.query(query, initNs={"uni": UNI})}


def course_names(graph, student_name):
    query = """
    SELECT ?cname WHERE {
        ?s uni:name ?name ; uni:enrolledIn ?c .
        ?c uni:name ?cname .
    }
    """
    rows = graph.query(query, initNs={"uni": UNI}, initBindings={"name": Literal(student_name)})
    return sorted(str(row.cname) for row in rows)


def remove_person(graph, person):
    before = len(graph)
    graph.remove((person, None, None))
    graph.remove((None, None, person))
    return before - len(graph)


def promote_all(graph):
    for s in list(graph.subjects(RDF.type, UNI.Student)):
        year = graph.value(s, UNI.yearOfStudy)
        graph.set((s, UNI.yearOfStudy, Literal(int(year.toPython()) + 1)))


def department_graph(graph, dept):
    query = """
    CONSTRUCT {
        ?c a uni:Course ;
           uni:name ?name ;
           uni:offeredBy ?d .
    }
    WHERE { ?c a uni:Course ; uni:name ?name ; uni:offeredBy ?d . }
    """
    return graph.query(query, initNs={"uni": UNI}, initBindings={"d": dept}).graph


print(names_of_class(g, UNI.Staff))
print(students_per_department(g))
```

---

## Which lesson each check came from

| Check | Idea | Lesson |
|---|---|---|
| 1a, 1b | `parse(data=..., format=...)`, a graph is a set of triples | 1 |
| 2a, 6c | literals and Python values, `str(...)`, `toPython()`, datatypes | 1, 2 |
| 2b, 2c | rdflib does not infer types, `transitive_subjects` | 2 |
| 3a, 3b, 3c | `COUNT(DISTINCT ...)`, `OPTIONAL`, `GROUP BY` | 3 |
| 4a, 4b, 4c | `initBindings` passes values safely | 3 |
| 7a, 7b | `CONSTRUCT` and `.graph` | 3 |
| 5a, 5b, 5c | remove a resource as subject and as object | 4 |
| 6a, 6b | `set` replaces a value, `list(...)` before changing the graph in a loop | 4 |

A colleague runs `students_per_department` on the full university graph. Every department has a count, but the total of all the counts is larger than the number of students. Nothing is wrong with the function. Why?

```choice
- `COUNT(DISTINCT ?s)` does not remove duplicates across groups
  : That is true, and it is the reason the counts are correct: `DISTINCT` works inside each group. It is not an error.
+ A student who takes courses from two departments is counted once in each department
  : Each group counts its own students. Farid takes courses from Physics and Mathematics, so he is in both counts. To count all students once, run a separate query without `GROUP BY`.
- `OPTIONAL` adds a student to departments that have no students
  : A department with no match in the `OPTIONAL` part has no `?s` value. `COUNT` does not count unbound values, so its count is 0.
```

---

## Recap

You wrote seven functions that load, query and change an RDF graph. The ideas from the course that the checks tested:

- A graph is a set. `len(graph)` before and after a change gives the number of triples added or removed.
- rdflib returns only the triples that are stored. Follow `rdfs:subClassOf` yourself.
- `COUNT(DISTINCT ...)` counts each value once in a group. `OPTIONAL` keeps rows with no match.
- Pass values into a query with `initBindings`, not by building the query text.
- `CONSTRUCT` returns a result whose `.graph` is a new graph.
- Remove a resource with two patterns: as subject and as object.
- `set` replaces a value. Convert a string literal with `int(...)` before arithmetic.

This is the end of the rdflib course.
