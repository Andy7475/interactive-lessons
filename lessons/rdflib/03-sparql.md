---
title: Querying with SPARQL
description: SELECT queries and result rows, property paths, OPTIONAL, aggregates, passing values safely, ASK and CONSTRUCT.
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl
files: university.ttl
---

```python setup
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD
UNI = Namespace("http://example.org/uni#")
g = Graph().parse("university.ttl")
```

## SELECT queries

Every code cell in this lesson runs these lines first:

```python
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD
UNI = Namespace("http://example.org/uni#")
g = Graph().parse("university.ttl")
```

`g.query(text)` runs a SPARQL query and returns a result object. For a SELECT query, iterating over the result gives one row for each solution.

You can read a value from a row by variable name, as an attribute (`row.name`) or with square brackets (`row["name"]`). The values are rdflib terms, such as `Literal` and `URIRef`. A variable that has no value in a row gives `None`.

The prefixes bound in the graph are available in the query. `uni:` is bound from the file, so the `PREFIX` line is not necessary here. It is included so that the query also works in other SPARQL engines.

```python example
q = """
PREFIX uni: <http://example.org/uni#>

SELECT ?name ?year
WHERE {
    ?s a uni:Student ;
       uni:name ?name ;
       uni:yearOfStudy ?year .
}
ORDER BY ?year ?name
"""
results = g.query(q)
print("Variables:", results.vars)
for row in results:
    print(row.name, row["year"], type(row.year.toPython()))
```

---

## One row for each solution

These are the enrolments in the data:

| Student | Enrolled in |
|---|---|
| uni:erin | la101, qm101 |
| uni:farid | stats201, em201, la101 |
| uni:gwen | em201 |
| uni:hugo | (none) |

How many rows does this query return?

```python
SELECT ?s
WHERE { ?s a uni:Student ; uni:enrolledIn ?c }
```

```choice
- 4, one for each student
  : The pattern also contains `?c`. Each combination of `?s` and `?c` that matches is a separate solution, even though `?c` is not in the SELECT list.
- 3, one for each student with a course
  : This is the result with `SELECT DISTINCT ?s`. Without `DISTINCT`, a student appears once for each course.
+ 6
  : There is one solution for each enrolment: 2 for Erin, 3 for Farid and 1 for Gwen. Hugo has no `uni:enrolledIn` triple, so the pattern does not match him.
```

```python example
q = "SELECT ?s WHERE { ?s a uni:Student ; uni:enrolledIn ?c }"
print(len(list(g.query(q))), "rows")

q = "SELECT DISTINCT ?s WHERE { ?s a uni:Student ; uni:enrolledIn ?c }"
print(len(list(g.query(q))), "rows with DISTINCT")
```

---

## Exercise: complete a query

The query below returns the names of all courses. Change it so that it returns only the names of the courses offered by the physics department, `uni:physics`.

The test runs `g.query(query)` and checks the names.

```python exercise
query = """
SELECT ?name
WHERE {
    ?course a uni:Course ;
            uni:name ?name .
}
"""

for row in g.query(query):
    print(row.name)
```

```python tests
def test_physics():
    "the query returns the 2 physics courses"
    names = {str(r[0]) for r in g.query(query)}
    assert names == {"Quantum Mechanics I", "Electromagnetism"}, f"The query returned {sorted(names)}. Expected the two physics courses."
```

```hint
The property that connects a course to its department is `uni:offeredBy`. Add one more pattern for `?course`.
```

```python solution
query = """
SELECT ?name
WHERE {
    ?course a uni:Course ;
            uni:name ?name ;
            uni:offeredBy uni:physics .
}
"""

for row in g.query(query):
    print(row.name)
```

---

## The class hierarchy in a query

SPARQL in rdflib does not infer triples. The same rule from lesson 2 applies.

The data has 4 staff members: `uni:ada` (Professor), `uni:ben` and `uni:carla` (Lecturer), and `uni:dev` (Administrator). How many rows does this query return?

```python
SELECT ?name WHERE { ?s a uni:Staff ; uni:name ?name }
```

```choice
+ 0
  : No individual has the stated type `uni:Staff`. Each staff member has the type of a subclass of `uni:Staff`. rdflib does not infer `rdf:type uni:Staff` from the subclass triples.
- 4
  : This needs the inferred triples `(x, rdf:type, uni:Staff)`. rdflib does not create them.
- 1
  : No individual in the data has `rdf:type uni:Staff`.
```

A **property path** solves this. `rdf:type/rdfs:subClassOf*` means: follow `rdf:type` once, then follow `rdfs:subClassOf` zero or more times. It matches the stated type of an individual and every superclass of that type.

```python example
q = """
SELECT ?name ?type
WHERE {
    ?person rdf:type/rdfs:subClassOf* uni:Staff ;
            rdf:type ?type ;
            uni:name ?name .
}
ORDER BY ?name
"""
for row in g.query(q):
    print(row.name, g.qname(row.type))
```

---

## Exercise: count every person

Write a query that returns one row for each individual that is a `uni:Person`, directly or through a subclass. Select only the variable `?person`.

```python exercise
query = """
SELECT ?person
WHERE {
    ?person a uni:Person .
}
"""

print(len(list(g.query(query))), "people")
```

```python tests
def test_count():
    "the query returns the 8 people"
    rows = list(g.query(query))
    assert len(rows) == 8, f"The query returned {len(rows)} rows. There are 4 staff and 4 students."

def test_distinct():
    "each person appears once"
    people = [r[0] for r in g.query(query)]
    assert len(set(people)) == len(people), "Some people appear more than once."
```

```hint
Replace `a` with the property path `rdf:type/rdfs:subClassOf*`. (`a` is a short form of `rdf:type`.)
```

```python solution
query = """
SELECT ?person
WHERE {
    ?person rdf:type/rdfs:subClassOf* uni:Person .
}
"""

print(len(list(g.query(query))), "people")
```

---

## OPTIONAL

A pattern inside `OPTIONAL { ... }` adds values when it matches. When it does not match, the row is kept and the variables in the OPTIONAL pattern have no value. In rdflib the value is `None`.

```python example
q = """
SELECT ?name ?course
WHERE {
    ?s a uni:Student ; uni:name ?name .
    OPTIONAL { ?s uni:enrolledIn ?course }
}
ORDER BY ?name
"""
for row in g.query(q):
    print(row.name, row.course)
```

The query in the example has 6 enrolments to match, and 4 students. How many rows does it return?

```choice
- 4
  : OPTIONAL does not combine rows. A student with 3 courses still has 3 rows.
- 6
  : This is the number without OPTIONAL. With OPTIONAL, Hugo is kept, with no course.
+ 7
  : There are 6 rows for the enrolments, and 1 row for Hugo, where `?course` is `None`.
```

---

## Exercise: count with GROUP BY

rdflib supports SPARQL 1.1 aggregates: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `GROUP_CONCAT` and `SAMPLE`, with `GROUP BY` and `HAVING`. `COUNT(?x)` counts only the rows where `?x` has a value.

Write a query that returns each student's name as `?name` and their number of courses as `?n`. Hugo must be in the result, with 0.

The code after the query converts the result to a dictionary.

```python exercise
query = """
SELECT ?name (COUNT(?course) AS ?n)
WHERE {
    ?s a uni:Student ; uni:name ?name ; uni:enrolledIn ?course .
}
GROUP BY ?name
"""

counts = {str(row.name): row.n.toPython() for row in g.query(query)}
print(counts)
```

```python tests
def test_counts():
    "every student has the correct count"
    counts = {str(row.name): row.n.toPython() for row in g.query(query)}
    expected = {"Erin Walsh": 2, "Farid Haddad": 3, "Gwen Lee": 1, "Hugo Martin": 0}
    missing = set(expected) - set(counts)
    assert not missing, f"These students are missing: {sorted(missing)}."
    assert counts == expected, f"Got {counts}. Expected {expected}."
```

```hint
Hugo has no `uni:enrolledIn` triple, so the pattern does not match him. Which keyword keeps a row when part of the pattern does not match?
```

```python solution
query = """
SELECT ?name (COUNT(?course) AS ?n)
WHERE {
    ?s a uni:Student ; uni:name ?name .
    OPTIONAL { ?s uni:enrolledIn ?course }
}
GROUP BY ?name
"""

counts = {str(row.name): row.n.toPython() for row in g.query(query)}
print(counts)
```

---

## Passing values into a query

Do not insert a value into the query text with an f-string. The value can contain characters that change the meaning of the query, such as `>` or `"`.

Use `initBindings` instead. It is a dictionary from variable name to an rdflib term. rdflib gives the variable that value before it runs the query.

```python example
q = """
SELECT ?courseName WHERE {
    ?student uni:enrolledIn ?course .
    ?course uni:name ?courseName .
}
ORDER BY ?courseName
"""
for who in [UNI.erin, UNI.farid]:
    rows = g.query(q, initBindings={"student": who})
    print(g.qname(who), [str(r.courseName) for r in rows])
```

---

## Exercise: use initBindings

Finish the function `teachers_of(graph, course)`. It returns the set of names (Python strings) of the people who teach `course`. Use the query `q` and pass `course` with `initBindings`.

```python exercise
def teachers_of(graph, course):
    q = """
    SELECT ?name WHERE {
        ?person uni:teaches ?course ;
                uni:name ?name .
    }
    """
    rows = graph.query(q)
    return {str(r.name) for r in rows}

print(teachers_of(g, UNI.la101))
```

```python tests
def test_la101():
    "teachers_of(g, UNI.la101) is {'Ada Byrne'}"
    got = teachers_of(g, UNI.la101)
    assert got == {"Ada Byrne"}, f"Got {got!r}. Expected {{'Ada Byrne'}}."

def test_em201():
    "teachers_of(g, UNI.em201) is {'Carla Ruiz'}"
    got = teachers_of(g, UNI.em201)
    assert got == {"Carla Ruiz"}, f"Got {got!r}. Expected {{'Carla Ruiz'}}."

def test_no_teacher():
    "a course with no teacher gives an empty set"
    got = teachers_of(g, UNI.nonexistent)
    assert got == set(), f"Got {got!r}. Expected an empty set."
```

```hint
The variable in the query is `?course`. In `initBindings`, write the name without the `?`: `{"course": course}`.
```

```python solution
def teachers_of(graph, course):
    q = """
    SELECT ?name WHERE {
        ?person uni:teaches ?course ;
                uni:name ?name .
    }
    """
    rows = graph.query(q, initBindings={"course": course})
    return {str(r.name) for r in rows}

print(teachers_of(g, UNI.la101))
```

---

## ASK and CONSTRUCT

For an ASK query, `bool(result)` is the answer.

For a CONSTRUCT query, `result.graph` is a new `Graph` that contains the constructed triples. You can use this to extract part of a graph, or to translate it to another vocabulary.

```python example
ask = g.query("ASK { ?s uni:enrolledIn uni:qm101 ; uni:yearOfStudy 3 }")
print("Is a third-year student enrolled in QM101?", bool(ask))

result = g.query("""
PREFIX foaf: <http://xmlns.com/foaf/0.1/>
CONSTRUCT { ?p a foaf:Person ; foaf:name ?n }
WHERE     { ?p rdf:type/rdfs:subClassOf* uni:Person ; uni:name ?n }
""")
people = result.graph
print(len(people), "triples")
```

The ontology says that `uni:taughtBy` is the inverse of `uni:teaches`, but the data has no `uni:taughtBy` triples. There are 4 `uni:teaches` triples. You run a CONSTRUCT query that creates one `uni:taughtBy` triple for each `uni:teaches` triple. How many triples does `len(g)` count after the query?

```choice
- 4 more than before
  : CONSTRUCT does not change `g`. It returns a new graph.
+ The same number as before
  : CONSTRUCT puts the triples in a new graph, `result.graph`. To add them to `g`, use `g += result.graph`, or use SPARQL Update (lesson 4).
- 4
  : `g` keeps all its triples. CONSTRUCT does not remove anything.
```

---

## Exercise: CONSTRUCT the inverse triples

Write the CONSTRUCT query. For each triple `(lecturer, uni:teaches, course)`, it must create the triple `(course, uni:taughtBy, lecturer)`. Then add the result to `g`.

```python exercise
query = """
CONSTRUCT { }
WHERE     { }
"""

taught = g.query(query).graph
print(len(taught), "triples constructed")
# Add the constructed triples to g here
```

```python tests
def test_constructed():
    "the query constructs the 4 taughtBy triples"
    fresh = Graph().parse("university.ttl")
    t = fresh.query(query).graph
    assert len(t) == 4, f"The query constructs {len(t)} triples. Expected 4."
    assert (UNI.la101, UNI.taughtBy, UNI.ada) in t, "The triple (uni:la101, uni:taughtBy, uni:ada) is missing."

def test_added():
    "g contains the taughtBy triples"
    n = len(list(g.triples((None, UNI.taughtBy, None))))
    assert n == 4, f"g contains {n} uni:taughtBy triples. Expected 4. Use g += taught."
```

```hint
The CONSTRUCT part is a template: `{ ?course uni:taughtBy ?lecturer }`. The WHERE part finds the values: `{ ?lecturer uni:teaches ?course }`.
```

```hint
`g += taught` adds every triple from `taught` to `g`.
```

```python solution
query = """
CONSTRUCT { ?course uni:taughtBy ?lecturer }
WHERE     { ?lecturer uni:teaches ?course }
"""

taught = g.query(query).graph
print(len(taught), "triples constructed")
g += taught
```

---

## Summary

| Task | Code |
|---|---|
| Run a query | `for row in g.query(text): ...` |
| Read a value from a row | `row.name` or `row["name"]` (`None` if not bound) |
| Variable names | `result.vars` |
| Use the class hierarchy | `?x rdf:type/rdfs:subClassOf* uni:Person` |
| Keep rows without a match | `OPTIONAL { ... }` |
| Pass a value safely | `g.query(text, initBindings={"var": term})` |
| ASK | `bool(g.query("ASK { ... }"))` |
| CONSTRUCT | `g.query("CONSTRUCT { ... } WHERE { ... }").graph` |

The next lesson shows how to change a graph.
