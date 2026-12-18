---
title: Looking up triples
description: Triple patterns, the shortcut methods, single values, the class hierarchy, blank nodes and RDF lists.
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl
files: university.ttl
---

```python setup
import datetime
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD
from rdflib.collection import Collection
UNI = Namespace("http://example.org/uni#")
g = Graph().parse("university.ttl")

def short(term):
    return g.qname(term) if isinstance(term, URIRef) else repr(term)
```

## Triple patterns

Every code cell in this lesson runs these lines first:

```python
import datetime
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD
from rdflib.collection import Collection
UNI = Namespace("http://example.org/uni#")
g = Graph().parse("university.ttl")

def short(term):
    return g.qname(term) if isinstance(term, URIRef) else repr(term)
```

`g.triples((s, p, o))` returns every triple in the graph that matches a pattern. `None` in a position matches any term. This is the basic lookup method. The other methods in this lesson use it.

Iterating over the graph itself, `for s, p, o in g`, gives every triple. The order of the triples is not defined. Do not write code that depends on it.

```python example
for s, p, o in g.triples((UNI.ada, None, None)):
    print(short(s), short(p), short(o))

count = 0
for s, p, o in g:
    count += 1
print(count, "triples in the whole graph")
```

---

## Counting the classes

`university.ttl` defines 9 named classes, such as `uni:Person` and `uni:Course`. Each has the triple `(class, rdf:type, owl:Class)`.

The file also defines `uni:Member` as equivalent to the union of `uni:Staff` and `uni:Student`:

```
uni:Member owl:equivalentClass [ a owl:Class ; owl:unionOf ( uni:Staff uni:Student ) ] .
```

How many triples match the pattern `(None, RDF.type, OWL.Class)`?

```choice
- 9
  : There are 9 named classes. But the class written in `[ ... ]` also has the type `owl:Class`.
+ 10
  : The 9 named classes match. The class in `[ ... ]` is a blank node, and `a owl:Class` gives it the type `owl:Class`, so it also matches.
- 11
  : `uni:Member` has only one `rdf:type owl:Class` triple. A set does not store a triple twice.
```

```python example
for s, p, o in g.triples((None, RDF.type, OWL.Class)):
    print(short(s))
```

---

## Exercise: named classes only

Change the code so that `named_classes` contains only the classes that are IRIs. Leave out the blank node.

```python exercise
named_classes = set()
for s, p, o in g.triples((None, RDF.type, OWL.Class)):
    named_classes.add(s)

print(len(named_classes), "classes")
```

```python tests
def test_no_bnodes():
    "named_classes contains no blank nodes"
    bnodes = [c for c in named_classes if isinstance(c, BNode)]
    assert not bnodes, f"named_classes contains {len(bnodes)} blank node(s)."

def test_count():
    "named_classes contains the 9 named classes"
    assert len(named_classes) == 9, f"named_classes contains {len(named_classes)} items. It must contain 9."
    assert UNI.Member in named_classes, "uni:Member is missing."
```

```hint
A named class is a `URIRef`. A blank node is a `BNode`. Use `isinstance(s, URIRef)`.
```

```python solution
named_classes = set()
for s, p, o in g.triples((None, RDF.type, OWL.Class)):
    if isinstance(s, URIRef):
        named_classes.add(s)

print(len(named_classes), "classes")
```

---

## Shortcut methods

These methods return one or two positions of each matching triple, instead of the full triple:

| Method | Returns | Example question |
|---|---|---|
| `g.subjects(p, o)` | subjects | Which individuals have type `uni:Student`? |
| `g.objects(s, p)` | objects | Which courses does `uni:ada` teach? |
| `g.predicates(s, o)` | predicates | How is `uni:ada` connected to `uni:maths`? |
| `g.subject_objects(p)` | `(s, o)` pairs | All `rdfs:subClassOf` pairs |
| `g.predicate_objects(s)` | `(p, o)` pairs | Every statement about `uni:ada` |
| `g.subject_predicates(o)` | `(s, p)` pairs | Everything that points to `uni:la101` |

They all return generators. A generator gives its items once. Wrap a call in `list()` or `set()` if you need to use the result more than once.

```python example
print(sorted(short(s) for s in g.subjects(RDF.type, UNI.Student)))
print(sorted(short(o) for o in g.objects(UNI.ada, UNI.teaches)))
print([short(p) for p in g.predicates(UNI.ada, UNI.maths)])
print(sorted((short(p), short(o)) for p, o in g.predicate_objects(UNI.ada)))
```

You want the courses that `uni:farid` is enrolled in. Which call gives them?

```choice
- `g.subjects(UNI.enrolledIn, UNI.farid)`
  : This finds subjects that are enrolled in `uni:farid`. In the data, `uni:farid` is the subject of `uni:enrolledIn`, not the object.
+ `g.objects(UNI.farid, UNI.enrolledIn)`
  : The triples have the form `(uni:farid, uni:enrolledIn, course)`. The courses are in the object position.
- `g.predicate_objects(UNI.enrolledIn)`
  : `predicate_objects` takes a subject, not a predicate. This call looks for triples with `uni:enrolledIn` as the subject, and there are none.
```

---

## Exercise: students on a course

Finish the function `students_in(graph, course)`. It returns a set of the names of the students enrolled in `course`, as Python strings. For example, `students_in(g, UNI.la101)` returns `{"Erin Walsh", "Farid Haddad"}`.

Each student has a `uni:name`. Use `str()` to convert a `Literal` to a Python string.

```python exercise
def students_in(graph, course):
    names = set()
    for student in ...:
        name = ...
        names.add(str(name))
    return names

print(students_in(g, UNI.la101))
```

```python tests
def test_la101():
    "students_in(g, UNI.la101) is correct"
    got = students_in(g, UNI.la101)
    assert got == {"Erin Walsh", "Farid Haddad"}, f"Got {got!r}. Expected {{'Erin Walsh', 'Farid Haddad'}}."

def test_em201():
    "students_in(g, UNI.em201) is correct"
    got = students_in(g, UNI.em201)
    assert got == {"Farid Haddad", "Gwen Lee"}, f"Got {got!r}. Expected {{'Farid Haddad', 'Gwen Lee'}}."

def test_strings():
    "the names are Python strings"
    got = students_in(g, UNI.qm101)
    assert all(type(n) is str for n in got), "Some names are not of type str. Use str(name)."
```

```hint
The triples have the form `(student, uni:enrolledIn, course)`. You know the predicate and the object. Which method returns the subjects?
```

```hint
To get one value, such as the name of one student, use `graph.value(student, UNI.name)`. The next step explains `value()`.
```

```python solution
def students_in(graph, course):
    names = set()
    for student in graph.subjects(UNI.enrolledIn, course):
        name = graph.value(student, UNI.name)
        names.add(str(name))
    return names

print(students_in(g, UNI.la101))
```

---

## Getting a single value

`g.value(subject, predicate)` returns one object, or `None` if no triple matches. You must give the predicate. If you leave it out, rdflib uses `rdf:value`.

The argument `default` gives a value to return instead of `None`.

```python example
print(g.value(UNI.ada, UNI.name))
print(g.value(UNI.ada, UNI.yearOfStudy))
print(g.value(UNI.ada, UNI.yearOfStudy, default=Literal("n/a")))
```

`uni:ada` teaches two courses: `uni:la101` and `uni:stats201`. What does `g.value(UNI.ada, UNI.teaches)` return?

```choice
- A list of the two courses
  : `value()` returns one term, never a list. Use `g.objects()` to get every value.
- An error, because there is more than one value
  : This happens only if you pass `any=False`. The default is `any=True`.
+ One of the two courses. rdflib does not say which one.
  : With the default `any=True`, `value()` returns the first match it finds. The order is not defined, so the result can be either course.
```

Use `any=False` when you expect exactly one value and want an error if the data has more than one. The error is `rdflib.exceptions.UniquenessError`.

```python example
try:
    g.value(UNI.ada, UNI.teaches, any=False)
except Exception as e:
    print(type(e).__name__)
```

---

## Exercise: total credits

Finish the function `total_credits(graph, student)`. It returns the sum of the `uni:credits` of all courses that `student` is enrolled in, as a Python `int`. A student with no courses has 0 credits.

`.toPython()` converts a `Literal` to a Python value. `int(literal)` also works for integer literals.

```python exercise
def total_credits(graph, student):
    total = 0
    # Write your code here
    return total

print(total_credits(g, UNI.farid))
```

```python tests
def test_farid():
    "total_credits(g, UNI.farid) is 50"
    got = total_credits(g, UNI.farid)
    assert got == 50, f"Got {got!r}. Farid takes stats201 (15), em201 (20) and la101 (15), so the total is 50."

def test_erin():
    "total_credits(g, UNI.erin) is 35"
    got = total_credits(g, UNI.erin)
    assert got == 35, f"Got {got!r}. Expected 35."

def test_hugo():
    "a student with no courses has 0 credits"
    got = total_credits(g, UNI.hugo)
    assert got == 0, f"Got {got!r}. Expected 0."

def test_type():
    "the result is a Python int"
    got = total_credits(g, UNI.farid)
    assert type(got) is int, f"The result has type {type(got).__name__}. Convert each literal with .toPython() or int()."
```

```hint
Loop over `graph.objects(student, UNI.enrolledIn)`. For each course, get its credits with `graph.value(course, UNI.credits)`.
```

```python solution
def total_credits(graph, student):
    total = 0
    for course in graph.objects(student, UNI.enrolledIn):
        total += graph.value(course, UNI.credits).toPython()
    return total

print(total_credits(g, UNI.farid))
```

---

## rdflib does not infer triples

The `in` operator checks whether a triple is in the graph. `None` works as a wildcard here too.

The file contains these triples:

```
uni:ada a uni:Professor .
uni:Professor rdfs:subClassOf uni:Lecturer .
```

What does `(UNI.ada, RDF.type, UNI.Lecturer) in g` return?

```choice
- `True`
  : A reasoner infers that `uni:ada` has type `uni:Lecturer`. rdflib is not a reasoner.
+ `False`
  : The triple `(uni:ada, rdf:type, uni:Lecturer)` is not stored in the graph. rdflib methods return only stored triples. They do not use `rdfs:subClassOf` to add more.
```

```python example
print((UNI.ada, RDF.type, UNI.Professor) in g)
print((UNI.ada, RDF.type, UNI.Lecturer) in g)
print((UNI.hugo, UNI.enrolledIn, None) in g)
```

To use the class hierarchy, you can:

1. Follow `rdfs:subClassOf` in Python. The next steps show how.
2. Use a SPARQL property path. Lesson 3 shows how.
3. Use the separate package `owlrl`. It computes RDFS or OWL 2 RL inferences and adds them to the graph. These lessons do not cover it.

---

## Following a hierarchy

This is the class hierarchy in `university.ttl`. Each arrow is an `rdfs:subClassOf` triple.

```mermaid
flowchart BT
    Staff[uni:Staff] --> Person[uni:Person]
    Student[uni:Student] --> Person
    Lecturer[uni:Lecturer] --> Staff
    Administrator[uni:Administrator] --> Staff
    Professor[uni:Professor] --> Lecturer
```

`g.transitive_objects(subject, predicate)` follows `predicate` from `subject`, then from each node it reaches, until there are no more matches. It returns every node it reaches.

`g.transitive_subjects(predicate, object)` follows `predicate` in the reverse direction. With `rdfs:subClassOf`, it returns a class and all of its subclasses.

```python example
print([short(c) for c in g.transitive_objects(UNI.Professor, RDFS.subClassOf)])
print(sorted(short(c) for c in g.transitive_subjects(RDFS.subClassOf, UNI.Staff)))
```

Look at the output of the first line. What is the first item that `transitive_objects` returns?

```choice
- `uni:Lecturer`, the direct superclass
  : `uni:Lecturer` is the second item. The method returns the start node before the nodes it reaches.
+ `uni:Professor`, the start node
  : `transitive_objects` returns the start node first. This is useful for instance lookups: a class and all its subclasses are included in one loop.
- `uni:Person`, the top of the hierarchy
  : The method returns nodes in the order it reaches them, so the top of the hierarchy comes last.
```

---

## Exercise: all instances of a class

Finish the function `instances_of(graph, cls)`. It returns a set of every individual whose stated type is `cls` or a subclass of `cls`, at any depth.

For example, `instances_of(g, UNI.Lecturer)` contains `uni:ada`, because `uni:ada` has type `uni:Professor`, and `uni:Professor` is a subclass of `uni:Lecturer`.

```python exercise
def instances_of(graph, cls):
    result = set()
    result.update(graph.subjects(RDF.type, cls))
    return result

print(sorted(short(i) for i in instances_of(g, UNI.Lecturer)))
```

```python tests
def test_lecturer():
    "instances_of(g, UNI.Lecturer) includes professors"
    got = instances_of(g, UNI.Lecturer)
    assert got == {UNI.ada, UNI.ben, UNI.carla}, f"Got {sorted(short(i) for i in got)}. Expected ['uni:ada', 'uni:ben', 'uni:carla']."

def test_person():
    "instances_of(g, UNI.Person) includes all 8 people"
    got = instances_of(g, UNI.Person)
    assert len(got) == 8, f"Got {len(got)} individuals. There are 4 staff and 4 students."

def test_course():
    "instances_of(g, UNI.Course) finds the 4 courses"
    got = instances_of(g, UNI.Course)
    assert got == {UNI.qm101, UNI.em201, UNI.la101, UNI.stats201}, f"Got {sorted(short(i) for i in got)}."
```

```hint
Loop over `graph.transitive_subjects(RDFS.subClassOf, cls)`. It gives `cls` and every subclass. For each class, add the subjects that have that type.
```

```python solution
def instances_of(graph, cls):
    result = set()
    for c in graph.transitive_subjects(RDFS.subClassOf, cls):
        result.update(graph.subjects(RDF.type, c))
    return result

print(sorted(short(i) for i in instances_of(g, UNI.Lecturer)))
```

---

## Blank nodes and RDF lists

The value of `owl:unionOf` is an RDF list. An RDF list is a chain of blank nodes. Each node has `rdf:first`, the item, and `rdf:rest`, the next node. The last node has `rdf:rest rdf:nil`.

```mermaid
flowchart LR
    member((uni:Member)) -- owl:equivalentClass --> u((_:u))
    u -- owl:unionOf --> l1((_:l1))
    l1 -- rdf:first --> staff((uni:Staff))
    l1 -- rdf:rest --> l2((_:l2))
    l2 -- rdf:first --> student((uni:Student))
    l2 -- rdf:rest --> nil((rdf:nil))
```

`Collection(graph, first_node)` reads an RDF list into a Python sequence. It follows `rdf:rest` for you.

```python example
union_class = g.value(UNI.Member, OWL.equivalentClass)
print("The class node:", repr(union_class))

list_head = g.value(union_class, OWL.unionOf)
print("The first list node:", repr(list_head))

print("Members:", [short(c) for c in Collection(g, list_head)])
```

---

## Exercise: read the list without Collection

To check that you understand the structure of an RDF list, read it with `g.value()` only.

Finish the function `read_list(graph, node)`. It returns a Python list of the items in the RDF list that starts at `node`, in order. Do not use `Collection`.

```python exercise
def read_list(graph, node):
    items = []
    # Repeat until node is RDF.nil:
    #   add the item at this node to items
    #   set node to the next node
    return items

head = g.value(g.value(UNI.Member, OWL.equivalentClass), OWL.unionOf)
print([short(c) for c in read_list(g, head)])
```

```python tests
def test_union():
    "read_list returns [uni:Staff, uni:Student]"
    head = g.value(g.value(UNI.Member, OWL.equivalentClass), OWL.unionOf)
    got = read_list(g, head)
    assert got == [UNI.Staff, UNI.Student], f"Got {[short(c) for c in got]}. Expected ['uni:Staff', 'uni:Student'], in that order."

def test_longer_list():
    "read_list works on a list of 3 items"
    t = Graph().parse(data="@prefix ex: <http://ex.org/> . ex:a ex:p ( ex:x ex:y ex:z ) .", format="turtle")
    ex = Namespace("http://ex.org/")
    got = read_list(t, t.value(ex.a, ex.p))
    assert got == [ex.x, ex.y, ex.z], f"Got {got}. Expected [ex:x, ex:y, ex:z]."

def test_empty():
    "read_list returns [] for rdf:nil"
    got = read_list(g, RDF.nil)
    assert got == [], f"Got {got}. An empty RDF list is rdf:nil."
```

```hint
In the loop, `graph.value(node, RDF.first)` is the item and `graph.value(node, RDF.rest)` is the next node.
```

```hint
If the code runs for more than 10 seconds and is stopped, the loop does not end. Check that you set `node` to the next node in each pass of the loop.
```

```python solution
def read_list(graph, node):
    items = []
    while node != RDF.nil:
        items.append(graph.value(node, RDF.first))
        node = graph.value(node, RDF.rest)
    return items

head = g.value(g.value(UNI.Member, OWL.equivalentClass), OWL.unionOf)
print([short(c) for c in read_list(g, head)])
```

---

## Exercise: dates in literals

`uni:startDate` has values of type `xsd:date`. `.toPython()` converts them to `datetime.date` objects. A `datetime.date` has the attributes `.year`, `.month` and `.day`.

Finish the function `started_before(graph, year)`. It returns the set of names (Python strings) of the staff members whose start date is before 1 January of `year`.

```python exercise
def started_before(graph, year):
    names = set()
    for person, date_literal in graph.subject_objects(UNI.startDate):
        # Write your code here
        pass
    return names

print(started_before(g, 2016))
```

```python tests
def test_2016():
    "started_before(g, 2016) is correct"
    got = started_before(g, 2016)
    assert got == {"Ada Byrne", "Dev Patel"}, f"Got {got!r}. Expected {{'Ada Byrne', 'Dev Patel'}}."

def test_2021():
    "started_before(g, 2021) excludes a start in 2021"
    got = started_before(g, 2021)
    assert got == {"Ada Byrne", "Dev Patel", "Ben Okafor"}, f"Got {got!r}. Carla started in September 2021, so she is not included."

def test_2000():
    "started_before(g, 2000) is empty"
    got = started_before(g, 2000)
    assert got == set(), f"Got {got!r}. Expected an empty set."
```

```hint
`date_literal.toPython().year` is the year as an `int`. Compare it with `year`.
```

```python solution
def started_before(graph, year):
    names = set()
    for person, date_literal in graph.subject_objects(UNI.startDate):
        if date_literal.toPython().year < year:
            names.add(str(graph.value(person, UNI.name)))
    return names

print(started_before(g, 2016))
```

---

## Summary

| Task | Code |
|---|---|
| Triples that match a pattern | `g.triples((s, p, None))` |
| Subjects, objects or predicates | `g.subjects(p, o)`, `g.objects(s, p)`, `g.predicates(s, o)` |
| Pairs | `g.subject_objects(p)`, `g.predicate_objects(s)`, `g.subject_predicates(o)` |
| One value | `g.value(s, p)`, `g.value(s, p, any=False)` |
| Check for a triple | `(s, p, o) in g` |
| A class and its superclasses | `g.transitive_objects(cls, RDFS.subClassOf)` |
| A class and its subclasses | `g.transitive_subjects(RDFS.subClassOf, cls)` |
| Read an RDF list | `list(Collection(g, head))` |
| Literal to Python value | `lit.toPython()` |

rdflib returns only the triples that are stored. It does not infer new triples from `rdfs:subClassOf` or other axioms.

The next lesson shows how to ask the same questions with SPARQL.
