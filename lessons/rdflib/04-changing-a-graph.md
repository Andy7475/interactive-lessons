---
title: Changing a graph
description: add, remove and set, removing a resource, OWL restrictions and lists, SPARQL Update, and comparing graphs.
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl
files: university.ttl
---

```python setup
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD
from rdflib.collection import Collection
UNI = Namespace("http://example.org/uni#")
g = Graph().parse("university.ttl")
```

## add, remove and set

Every code cell in this lesson runs these lines first. Each cell starts with a fresh copy of the graph, so a change in one cell does not affect the next cell.

```python
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD
from rdflib.collection import Collection
UNI = Namespace("http://example.org/uni#")
g = Graph().parse("university.ttl")
```

There are three methods to change triples:

- `g.add((s, p, o))` adds one triple.
- `g.remove((s, p, o))` removes every triple that matches the pattern. `None` matches any term. For example, `g.remove((UNI.erin, None, None))` removes every triple that has `uni:erin` as subject.
- `g.set((s, p, o))` removes every triple that matches `(s, p, None)`, then adds `(s, p, o)`. Use it for a property that has one value.

```python example
before = len(g)
g.add((UNI.iris, RDF.type, UNI.Student))
g.add((UNI.iris, UNI.name, Literal("Iris Novak")))
g.add((UNI.iris, UNI.yearOfStudy, Literal(1)))
print(len(g) - before, "triples added")

g.set((UNI.iris, UNI.yearOfStudy, Literal(2)))
print("year of study after set:", [y.toPython() for y in g.objects(UNI.iris, UNI.yearOfStudy)])

g.remove((UNI.iris, None, None))
print(len(g) - before, "after remove")
```

---

## add or set?

`uni:erin` has `uni:yearOfStudy 1`. You run this code:

```python
g.add((UNI.erin, UNI.yearOfStudy, Literal(2)))
print(len(list(g.objects(UNI.erin, UNI.yearOfStudy))))
```

What does it print?

```choice
- 1, because the new value replaces the old value
  : `add` never removes triples. To replace a value, use `set`.
+ 2
  : `add` adds the triple with 2 and keeps the triple with 1. Erin now has two years of study. `g.set(...)` gives one value.
- 1, because `uni:yearOfStudy` is a functional property
  : rdflib does not use OWL axioms when it changes a graph. Also, the ontology does not declare `uni:yearOfStudy` as functional.
```

---

## Exercise: move a student up a year

Finish the function `move_up(graph, student)`. It increases the `uni:yearOfStudy` of `student` by 1. After the change, the student must have exactly one year of study.

```python exercise
def move_up(graph, student):
    year = graph.value(student, UNI.yearOfStudy).toPython()
    graph.add((student, UNI.yearOfStudy, Literal(year + 1)))

move_up(g, UNI.erin)
print(list(g.objects(UNI.erin, UNI.yearOfStudy)))
```

```python tests
def test_erin():
    "Erin moves from year 1 to year 2, with one value"
    t = Graph().parse("university.ttl")
    move_up(t, UNI.erin)
    years = [y.toPython() for y in t.objects(UNI.erin, UNI.yearOfStudy)]
    assert years == [2], f"Erin's years of study are {years}. Expected [2]."

def test_twice():
    "two calls move Hugo from year 3 to year 5"
    t = Graph().parse("university.ttl")
    move_up(t, UNI.hugo)
    move_up(t, UNI.hugo)
    years = [y.toPython() for y in t.objects(UNI.hugo, UNI.yearOfStudy)]
    assert years == [5], f"Hugo's years of study are {years}. Expected [5]."
```

```hint
Change one word. Which method removes the old values of the property before it adds the new triple?
```

```python solution
def move_up(graph, student):
    year = graph.value(student, UNI.yearOfStudy).toPython()
    graph.set((student, UNI.yearOfStudy, Literal(year + 1)))

move_up(g, UNI.erin)
print(list(g.objects(UNI.erin, UNI.yearOfStudy)))
```

---

## Removing a resource

`uni:la101` is the subject of 4 triples and the object of 3 triples:

```mermaid
flowchart LR
    erin((uni:erin)) -- uni:enrolledIn --> la((uni:la101))
    farid((uni:farid)) -- uni:enrolledIn --> la
    ada((uni:ada)) -- uni:teaches --> la
    la -- rdf:type --> course((uni:Course))
    la -- uni:name --> name["'Linear Algebra'"]
    la -- uni:credits --> cr["15"]
    la -- uni:offeredBy --> maths((uni:maths))
```

You run `g.remove((UNI.la101, None, None))`. Is the triple `(UNI.erin, UNI.enrolledIn, UNI.la101)` still in the graph?

```choice
+ Yes
  : The pattern `(UNI.la101, None, None)` matches only triples with `uni:la101` as subject. The 3 triples with `uni:la101` as object stay in the graph.
- No
  : `remove` matches the pattern position by position. `uni:la101` is in the subject position of the pattern, so only the 4 triples with `uni:la101` as subject are removed.
```

---

## Exercise: remove a resource completely

Finish the function `delete_resource(graph, node)`. It removes every triple that has `node` as subject or as object.

```python exercise
def delete_resource(graph, node):
    graph.remove((node, None, None))

delete_resource(g, UNI.la101)
print((None, None, UNI.la101) in g, (UNI.la101, None, None) in g)
```

```python tests
def test_subject():
    "no triple has the node as subject"
    t = Graph().parse("university.ttl")
    delete_resource(t, UNI.la101)
    assert (UNI.la101, None, None) not in t, "Some triples still have uni:la101 as subject."

def test_object():
    "no triple has the node as object"
    t = Graph().parse("university.ttl")
    delete_resource(t, UNI.la101)
    assert (None, None, UNI.la101) not in t, "Some triples still have uni:la101 as object."

def test_count():
    "exactly 7 triples are removed"
    t = Graph().parse("university.ttl")
    n = len(t)
    delete_resource(t, UNI.la101)
    assert n - len(t) == 7, f"{n - len(t)} triples were removed. Expected 7."
```

```hint
Add a second `remove` call with `node` in the object position.
```

```python solution
def delete_resource(graph, node):
    graph.remove((node, None, None))
    graph.remove((None, None, node))

delete_resource(g, UNI.la101)
print((None, None, UNI.la101) in g, (UNI.la101, None, None) in g)
```

---

## Changing a graph inside a loop

Methods such as `g.subjects()` return generators. A generator reads matching triples from the graph while the loop runs. The rdflib documentation does not say what happens if you add or remove triples during the loop. The result can depend on the store that holds the graph.

Convert the generator to a list first. Then the loop uses a fixed list of matches.

```python example
for s in list(g.subjects(RDF.type, UNI.Student)):
    g.add((s, RDF.type, UNI.Member))

print(len(list(g.subjects(RDF.type, UNI.Member))), "individuals have type uni:Member")
```

---

## Adding OWL axioms

OWL axioms are triples, so you add them with `add`. An OWL restriction is a blank node with `rdf:type owl:Restriction`, an `owl:onProperty` triple and a constraint, such as `owl:someValuesFrom`.

This Turtle:

```
uni:Student rdfs:subClassOf [
    a owl:Restriction ;
    owl:onProperty uni:enrolledIn ;
    owl:someValuesFrom uni:Course
] .
```

is these 4 triples:

```mermaid
flowchart LR
    student((uni:Student)) -- rdfs:subClassOf --> r((_:r))
    r -- rdf:type --> restr((owl:Restriction))
    r -- owl:onProperty --> prop((uni:enrolledIn))
    r -- owl:someValuesFrom --> course((uni:Course))
```

`g.cbd(node)` returns a new graph with every triple that has `node` as subject. It also includes the triples of each blank node that it reaches from there. Use it to see a class together with its restrictions.

```python example
r = BNode()
g.add((r, RDF.type, OWL.Restriction))
g.add((r, OWL.onProperty, UNI.enrolledIn))
g.add((r, OWL.someValuesFrom, UNI.Course))
g.add((UNI.Student, RDFS.subClassOf, r))

view = g.cbd(UNI.Student)
view.bind("uni", UNI)
print(view.serialize(format="turtle"))
```

---

## Exercise: add a restriction

Add the axiom "every course is offered by some department" to `g`:

```
uni:Course rdfs:subClassOf [
    a owl:Restriction ;
    owl:onProperty uni:offeredBy ;
    owl:someValuesFrom uni:Department
] .
```

```python exercise
r = BNode()
# Add the 4 triples here

view = g.cbd(UNI.Course)
view.bind("uni", UNI)
print(view.serialize(format="turtle"))
```

```python tests
def test_restriction():
    "uni:Course is a subclass of the restriction"
    found = None
    for sup in g.objects(UNI.Course, RDFS.subClassOf):
        if (sup, RDF.type, OWL.Restriction) in g:
            found = sup
    assert found is not None, "uni:Course has no rdfs:subClassOf triple to a node with type owl:Restriction."
    assert isinstance(found, BNode), "The restriction must be a blank node."
    assert g.value(found, OWL.onProperty) == UNI.offeredBy, "The restriction's owl:onProperty must be uni:offeredBy."
    assert g.value(found, OWL.someValuesFrom) == UNI.Department, "The restriction's owl:someValuesFrom must be uni:Department."
```

```hint
Use the example in the previous step. Change the class, the property and the value class.
```

```python solution
r = BNode()
g.add((r, RDF.type, OWL.Restriction))
g.add((r, OWL.onProperty, UNI.offeredBy))
g.add((r, OWL.someValuesFrom, UNI.Department))
g.add((UNI.Course, RDFS.subClassOf, r))

view = g.cbd(UNI.Course)
view.bind("uni", UNI)
print(view.serialize(format="turtle"))
```

---

## Writing an RDF list

`Collection(graph, first_node, items)` writes an RDF list into the graph. It creates the `rdf:first` and `rdf:rest` triples. `first_node` is a new `BNode`, and `items` is a Python list.

The example defines `uni:Teaching` as the union of `uni:Lecturer` and `uni:Course`.

```python example
union = BNode()
list_head = BNode()
Collection(g, list_head, [UNI.Lecturer, UNI.Course])
g.add((union, RDF.type, OWL.Class))
g.add((union, OWL.unionOf, list_head))
g.add((UNI.Teaching, RDF.type, OWL.Class))
g.add((UNI.Teaching, OWL.equivalentClass, union))

view = g.cbd(UNI.Teaching)
view.bind("uni", UNI)
print(view.serialize(format="turtle"))
```

The Turtle output writes blank nodes as `[ ... ]` and RDF lists as `( ... )` where it can.

---

## SPARQL Update

`g.update(text)` runs a SPARQL Update request: `INSERT DATA`, `DELETE DATA`, or `DELETE { ... } INSERT { ... } WHERE { ... }`. When a change depends on a pattern, this is often shorter than a Python loop.

In a `DELETE/INSERT ... WHERE` request, the WHERE part finds the solutions first. Then rdflib deletes the DELETE triples and inserts the INSERT triples for each solution.

The example uses `INSERT DATA` to add one triple, then `DELETE/INSERT ... WHERE` to add a `uni:taughtBy` triple for each `uni:teaches` triple.

```python example
before = len(g)
g.update("INSERT DATA { uni:iris a uni:Student }")
print("INSERT DATA added", len(g) - before, "triple")

print("taughtBy before:", len(list(g.triples((None, UNI.taughtBy, None)))))
g.update("""
INSERT { ?course uni:taughtBy ?lecturer }
WHERE  { ?lecturer uni:teaches ?course }
""")
print("taughtBy after: ", len(list(g.triples((None, UNI.taughtBy, None)))))
```

---

## Exercise: every student moves up a year

Write a SPARQL Update request that adds 1 to the `uni:yearOfStudy` of every student. Each student must have one year of study after the update.

| Student | Before | After |
|---|---|---|
| Erin | 1 | 2 |
| Farid | 2 | 3 |
| Gwen | 2 | 3 |
| Hugo | 3 | 4 |

```python exercise
update = """
INSERT { ?s uni:yearOfStudy ?next }
WHERE  {
    ?s uni:yearOfStudy ?year .
    BIND(?year + 1 AS ?next)
}
"""

g.update(update)
for s, y in sorted(g.subject_objects(UNI.yearOfStudy)):
    print(g.qname(s), y)
```

```python tests
def test_years():
    "every student has the next year, and only that value"
    t = Graph().parse("university.ttl")
    t.update(update)
    got = {}
    for s, y in t.subject_objects(UNI.yearOfStudy):
        got.setdefault(t.qname(s), []).append(y.toPython())
    expected = {"uni:erin": [2], "uni:farid": [3], "uni:gwen": [3], "uni:hugo": [4]}
    got = {k: sorted(v) for k, v in got.items()}
    assert got == expected, f"Got {got}. Expected {expected}."
```

```hint
The request adds the new value but keeps the old value. Add a `DELETE { ... }` part before `INSERT`.
```

```hint
`DELETE { ?s uni:yearOfStudy ?year }` deletes the value that the WHERE part found.
```

```python solution
update = """
DELETE { ?s uni:yearOfStudy ?year }
INSERT { ?s uni:yearOfStudy ?next }
WHERE  {
    ?s uni:yearOfStudy ?year .
    BIND(?year + 1 AS ?next)
}
"""

g.update(update)
for s, y in sorted(g.subject_objects(UNI.yearOfStudy)):
    print(g.qname(s), y)
```

---

## Comparing graphs

Graphs support set operations. Each operation returns a new graph.

| Expression | Result |
|---|---|
| `g1 + g2` or `g1 \| g2` | union: triples in either graph |
| `g1 - g2` | difference: triples in `g1` and not in `g2` |
| `g1 * g2` or `g1 & g2` | intersection: triples in both graphs |
| `g1 += g2` | adds the triples of `g2` to `g1` |

You serialize `g` to Turtle, then parse the text into a new graph `reloaded`. `g` has 128 triples, and 7 of them contain a blank node. How many triples does `g - reloaded` contain?

```choice
- 0, because the two graphs contain the same data
  : The data is the same, but the parser creates new blank nodes with new identifiers. The set operations compare blank nodes by identifier.
+ 7
  : The 121 triples without blank nodes are in both graphs. The 7 triples with blank nodes have different blank node identifiers in `reloaded`, so they count as different triples.
- 128
  : Triples without blank nodes are equal when their terms are equal, so 121 triples are in both graphs.
```

`rdflib.compare.isomorphic(g1, g2)` checks whether two graphs are the same after it maps the blank nodes of one graph onto the blank nodes of the other.

```python example
from rdflib.compare import isomorphic

reloaded = Graph().parse(data=g.serialize(format="turtle"), format="turtle")
print("Triples in g - reloaded:", len(g - reloaded))
print("Isomorphic:", isomorphic(g, reloaded))
```

---

## Summary

| Task | Code |
|---|---|
| Add a triple | `g.add((s, p, o))` |
| Remove matching triples | `g.remove((s, None, None))` |
| Replace the value of a property | `g.set((s, p, o))` |
| Remove a resource completely | `g.remove((x, None, None))` and `g.remove((None, None, x))` |
| Change the graph in a loop | `for s in list(g.subjects(...)): ...` |
| Write an RDF list | `Collection(g, BNode(), [a, b])` |
| A resource with its blank nodes | `g.cbd(x)` |
| SPARQL Update | `g.update("DELETE { } INSERT { } WHERE { }")` |
| Compare graphs with blank nodes | `rdflib.compare.isomorphic(g1, g2)` |

This is the end of the rdflib course.
