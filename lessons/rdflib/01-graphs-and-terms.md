---
title: Graphs, terms and namespaces
description: What an rdflib Graph contains, the three term types, namespaces, and loading and saving a graph.
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl
files: university.ttl
---

```python setup
import datetime
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD
UNI = Namespace("http://example.org/uni#")
```

## A graph is a set of triples

This lesson teaches the Python package **rdflib**. It assumes you know RDF, RDFS and OWL, but not rdflib.

rdflib stores RDF data in a `Graph` object. A graph is a set of triples. Each triple is a Python tuple of three terms: `(subject, predicate, object)`.

The diagram shows two triples about the same subject. Each arrow is one triple. The arrow starts at the subject, its label is the predicate, and it ends at the object.

```mermaid
flowchart LR
    ada((uni:ada)) -- rdf:type --> prof((uni:Professor))
    ada -- uni:teaches --> la((uni:la101))
```

Every code cell in this lesson runs these lines first, so you do not need to type them:

```python
import datetime
from rdflib import Graph, URIRef, Literal, BNode, Namespace
from rdflib.namespace import RDF, RDFS, OWL, XSD
UNI = Namespace("http://example.org/uni#")
```

The example creates an empty graph and adds the two triples from the diagram:

- `Graph()` creates an empty graph.
- `g.add((s, p, o))` adds one triple. The method takes one argument, a tuple, so the call has two pairs of brackets.
- `len(g)` gives the number of triples in the graph.

Press **Run** to run the example. You can change the code and run it again.

```python example
g = Graph()
g.add((UNI.ada, RDF.type, UNI.Professor))
g.add((UNI.ada, UNI.teaches, UNI.la101))
print(len(g))
```

---

## Sets do not store duplicates

A graph is a set. A set stores each item once.

The code below adds three triples. Two of them are the same triple.

```python
g = Graph()
g.add((UNI.ada, RDF.type, UNI.Professor))
g.add((UNI.ada, UNI.teaches, UNI.la101))
g.add((UNI.ada, RDF.type, UNI.Professor))
print(len(g))
```

What does `print(len(g))` print?

```choice
- 3
  : The third `add` call gives a triple that is already in the graph. The graph does not store it a second time.
+ 2
  : The third triple is the same as the first. A graph is a set, so it stores that triple once.
- 1
  : The first and second triples have different predicates and objects, so they are different triples.
```

`(s, p, o) in g` returns `True` if the triple is in the graph. Run the code to check the answer, and to check which triples the graph contains:

```python example
g = Graph()
g.add((UNI.ada, RDF.type, UNI.Professor))
g.add((UNI.ada, UNI.teaches, UNI.la101))
g.add((UNI.ada, RDF.type, UNI.Professor))
print(len(g))
print((UNI.ada, UNI.teaches, UNI.la101) in g)
print((UNI.ada, UNI.teaches, UNI.stats201) in g)
```

---

## Three types of term

Each position in a triple holds a term. You use three term classes most often:

| rdflib class | RDF meaning | Example |
|---|---|---|
| `URIRef` | an IRI | `URIRef("http://example.org/uni#Student")` |
| `Literal` | a value, with an optional datatype or language tag | `Literal(20)`, `Literal("Student", lang="en")` |
| `BNode` | a blank node | `BNode()` |

When you create a `Literal` from a Python value, rdflib sets the datatype from the Python type. An `int` gives `xsd:integer`. A `datetime.date` gives `xsd:date`. A `str` gives no datatype. The method `.toPython()` converts a literal back to a Python value.

```python example
credits = Literal(20)
label = Literal("Student", lang="en")
start = Literal(datetime.date(2021, 9, 1))

print(repr(credits), "datatype:", credits.datatype)
print(repr(label), "language:", label.language)
print(repr(start.toPython()))
print(repr(BNode()))
```

---

## Which literals are equal?

Two literals are equal when they have the same value and the same datatype.

Which comparison is `True`?

```choice
- `Literal("20") == Literal(20)`
  : `Literal("20")` is made from a `str`, so it has no datatype. `Literal(20)` has datatype `xsd:integer`. The datatypes are different, so the result is `False`.
+ `Literal("020", datatype=XSD.integer) == Literal(20)`
  : Both literals have datatype `xsd:integer` and the value 20. The text "020" is different, but rdflib compares the values, so the result is `True`.
- `URIRef("http://example.org/uni#Student") == "http://example.org/uni#Student"`
  : A `URIRef` is not equal to a plain Python string, even when the text is the same. The result is `False`.
```

---

## Exercise: make a typed literal

The code below creates a literal for the number of credits on a course. The tests check that `credits` has datatype `xsd:integer` and the value 20.

Run the code to see the current datatype. Then change the one line so that the tests pass, and press **Check**.

```python exercise
credits = Literal("20")
print(repr(credits))
```

```python tests
def test_is_literal():
    "credits is a Literal"
    assert isinstance(credits, Literal), f"credits is a {type(credits).__name__}, not a Literal."

def test_datatype():
    "credits has datatype xsd:integer"
    assert credits.datatype == XSD.integer, f"The datatype is {credits.datatype}. It must be xsd:integer."

def test_value():
    "credits has the value 20"
    assert credits.toPython() == 20, f"The value is {credits.toPython()!r}. It must be 20."
```

```hint
A literal made from a Python `str` has no datatype. What Python type gives `xsd:integer`?
```

```hint
You can also keep the string and give the datatype: `Literal("20", datatype=XSD.integer)`.
```

```python solution
credits = Literal(20)
print(repr(credits))
```

---

## Namespaces

Typing full IRIs is slow and you can make spelling mistakes. A `Namespace` object creates `URIRef` objects from a base IRI. `UNI.Student` is the IRI `http://example.org/uni#Student`. Use square brackets when the local name is not a valid Python name, for example `UNI["has-name"]`.

rdflib has built-in namespace objects for common vocabularies: `RDF`, `RDFS`, `OWL`, `XSD`, `SKOS`, `FOAF` and others. A built-in namespace has a fixed list of terms. If you ask for a term that is not in the list, Python raises an `AttributeError`. A `Namespace` that you create has no fixed list, so it accepts any name.

```python example
print(UNI.Student)
print(UNI["has-name"])
print(RDFS.subClassOf)
```

Which line raises an `AttributeError`?

```choice
- `UNI.Studnet`
  : `UNI` is a `Namespace` that you created. It has no fixed list of terms, so it returns the IRI `http://example.org/uni#Studnet` with the spelling mistake. No error is raised.
+ `RDFS.subclassOf`
  : `RDFS` is a built-in namespace with a fixed list of terms. The correct term is `subClassOf`, with a capital C, so `subclassOf` raises an `AttributeError`.
- `UNI["Student"]`
  : Square brackets work on any `Namespace`. This gives the same IRI as `UNI.Student`.
```

---

## Exercise: build a small graph

Finish the code so that the graph `small` contains these three triples, and no others:

1. `uni:Lecturer` has type `owl:Class`.
2. `uni:Lecturer` is a subclass of `uni:Staff`.
3. `uni:Lecturer` has the label "Lecturer" with the language tag `en`.

The first triple is done.

```python exercise
small = Graph()
small.add((UNI.Lecturer, RDF.type, OWL.Class))
# Add the other two triples here

print(len(small), "triples")
```

```python tests
def test_type():
    "uni:Lecturer has type owl:Class"
    assert (UNI.Lecturer, RDF.type, OWL.Class) in small, "The triple (UNI.Lecturer, RDF.type, OWL.Class) is missing."

def test_subclass():
    "uni:Lecturer is a subclass of uni:Staff"
    assert (UNI.Lecturer, RDFS.subClassOf, UNI.Staff) in small, "There is no triple (UNI.Lecturer, RDFS.subClassOf, UNI.Staff)."

def test_label():
    "uni:Lecturer has the label 'Lecturer'@en"
    labels = list(small.objects(UNI.Lecturer, RDFS.label))
    assert labels, "There is no rdfs:label triple for UNI.Lecturer."
    assert Literal("Lecturer", lang="en") in labels, f"The label is {labels[0]!r}. It must be Literal('Lecturer', lang='en')."

def test_count():
    "small contains exactly 3 triples"
    assert len(small) == 3, f"small contains {len(small)} triples. It must contain 3."
```

```hint
Each `add` call takes one tuple of three terms. The predicate for a label is `RDFS.label`.
```

```hint
A language tag is a keyword argument of `Literal`: `Literal("text", lang="en")`.
```

```python solution
small = Graph()
small.add((UNI.Lecturer, RDF.type, OWL.Class))
small.add((UNI.Lecturer, RDFS.subClassOf, UNI.Staff))
small.add((UNI.Lecturer, RDFS.label, Literal("Lecturer", lang="en")))

print(len(small), "triples")
```

---

## Loading a file

`Graph.parse()` reads RDF data and adds the triples to the graph. It returns the graph, so you can create and load a graph in one line.

rdflib chooses the parser from the file extension. `.ttl` gives the Turtle parser. If the file has no extension, or an extension that rdflib does not recognise, give the `format` argument. Common values are `"turtle"`, `"xml"` (RDF/XML, used by many `.owl` files), `"nt"` (N-Triples) and `"json-ld"`.

The file `university.ttl` is a small ontology about a university. It has a class hierarchy, properties, some individuals, and one class defined with `owl:unionOf`. Run the example to see its size and the first lines of the file.

```python example
g = Graph().parse("university.ttl")
print(len(g), "triples")

with open("university.ttl") as f:
    print(f.read()[:600])
```

---

## Parsing the same file twice

If you call `parse()` again on the same graph, rdflib adds the new triples to the triples that are already there. This is how you combine an ontology file with a separate file of instance data.

`university.ttl` contains 128 triples. Seven of these triples contain a blank node. The blank nodes come from the `owl:unionOf` list in the definition of `uni:Member`.

The diagram shows these 7 triples. The nodes that start with `_:` are blank nodes. rdflib gives each blank node a random identifier when it parses the file.

```mermaid
flowchart LR
    member((uni:Member)) -- owl:equivalentClass --> u((_:u))
    u -- rdf:type --> cls((owl:Class))
    u -- owl:unionOf --> l1((_:l1))
    l1 -- rdf:first --> staff((uni:Staff))
    l1 -- rdf:rest --> l2((_:l2))
    l2 -- rdf:first --> student((uni:Student))
    l2 -- rdf:rest --> nil((rdf:nil))
```

```python
g = Graph().parse("university.ttl")
g.parse("university.ttl")
print(len(g))
```

What does this print?

```choice
- 128
  : This is true for the 121 triples without blank nodes, because they are the same triples the second time. But each parse creates new blank nodes with new identifiers.
- 256
  : Most of the triples from the second parse are already in the graph, and a graph does not store a triple twice.
+ 135
  : The 121 triples without blank nodes are already in the graph, so they are not added again. Each parse creates new blank nodes with new identifiers, so the 7 triples with blank nodes are different triples the second time. 128 + 7 = 135.
```

Run the code to confirm:

```python example
g = Graph().parse("university.ttl")
g.parse("university.ttl")
print(len(g))
```

---

## Exercise: parse a string

`parse()` can also read a string with the `data` argument. If you do not give `format`, rdflib tries the Turtle parser.

The string `extra` is in RDF/XML format. Run the code to see the error. Then fix the `parse` call so that the graph contains the two triples from the string.

```python exercise
extra = """<?xml version="1.0"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
         xmlns:rdfs="http://www.w3.org/2000/01/rdf-schema#"
         xmlns:uni="http://example.org/uni#">
  <rdf:Description rdf:about="http://example.org/uni#maths">
    <uni:name xml:lang="en">Maths</uni:name>
    <rdfs:label xml:lang="en">Mathematics department</rdfs:label>
  </rdf:Description>
</rdf:RDF>
"""

g = Graph()
g.parse(data=extra)
print(len(g), "triples")
```

```python tests
def test_count():
    "g contains the 2 triples from the string"
    assert len(g) == 2, f"g contains {len(g)} triples. It must contain 2."

def test_label():
    "the label triple is in g"
    assert (UNI.maths, RDFS.label, Literal("Mathematics department", lang="en")) in g, "The rdfs:label triple is not in g."
```

```hint
The error message says that rdflib tried Turtle. The `format` value for RDF/XML is `"xml"`.
```

```python solution
extra = """<?xml version="1.0"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
         xmlns:rdfs="http://www.w3.org/2000/01/rdf-schema#"
         xmlns:uni="http://example.org/uni#">
  <rdf:Description rdf:about="http://example.org/uni#maths">
    <uni:name xml:lang="en">Maths</uni:name>
    <rdfs:label xml:lang="en">Mathematics department</rdfs:label>
  </rdf:Description>
</rdf:RDF>
"""

g = Graph()
g.parse(data=extra, format="xml")
print(len(g), "triples")
```

---

## Prefixes and short names

When rdflib parses Turtle, it records the prefixes from the file in the graph. `g.bind(prefix, namespace)` adds a prefix. `g.qname(iri)` returns the short form of an IRI, such as `uni:Professor`. Short names make printed output easier to read.

`g.qname()` accepts only IRIs. If you give it a literal, it raises an error.

```python example
g = Graph().parse("university.ttl")
print(g.qname(UNI.Professor))
print(g.qname(RDFS.subClassOf))

for prefix, ns in g.namespaces():
    if prefix in ("uni", "owl", "rdfs"):
        print(prefix, ns)
```

---

## Exercise: print any term

Write the body of the function `short(graph, term)`:

- If `term` is a `URIRef`, return `graph.qname(term)`.
- Otherwise, return `repr(term)`.

You will use this function in later lessons to print triples.

```python exercise
def short(graph, term):
    # Write your code here
    pass

g = Graph().parse("university.ttl")
print(short(g, UNI.ada))
print(short(g, Literal(20)))
```

```python tests
def test_uriref():
    "short() returns the short name of an IRI"
    g = Graph().parse("university.ttl")
    got = short(g, UNI.ada)
    assert got == "uni:ada", f"short(g, UNI.ada) returned {got!r}. It must return 'uni:ada'."

def test_literal():
    "short() returns repr() of a literal"
    g = Graph().parse("university.ttl")
    lit = Literal(20)
    got = short(g, lit)
    assert got == repr(lit), f"short(g, Literal(20)) returned {got!r}. It must return {repr(lit)!r}."

def test_bnode():
    "short() returns repr() of a blank node"
    g = Graph()
    b = BNode("x1")
    got = short(g, b)
    assert got == repr(b), f"short(g, BNode('x1')) returned {got!r}. It must return {repr(b)!r}."
```

```hint
Use `isinstance(term, URIRef)` to test the type of the term.
```

```python solution
def short(graph, term):
    if isinstance(term, URIRef):
        return graph.qname(term)
    return repr(term)

g = Graph().parse("university.ttl")
print(short(g, UNI.ada))
print(short(g, Literal(20)))
```

---

## Saving a graph

`g.serialize()` returns the graph as a string. The default format is Turtle. With the `destination` argument, it writes the result to a file instead.

```python example
small = Graph()
small.bind("uni", UNI)
small.add((UNI.Lecturer, RDF.type, OWL.Class))
small.add((UNI.Lecturer, RDFS.subClassOf, UNI.Staff))

print(small.serialize(format="turtle"))
print(small.serialize(format="nt"))

small.serialize(destination="small.ttl")
print(len(Graph().parse("small.ttl")), "triples read back from small.ttl")
```

In N-Triples format, each line is one triple. A graph has 5 triples. You serialize it with `format="nt"`. How many lines that contain a triple does the result have?

```choice
+ 5
  : N-Triples writes one triple per line, with full IRIs and no prefixes.
- It depends on how many subjects the graph has
  : That is true for Turtle, which groups triples by subject. N-Triples does not group triples.
- 6, because the first line is a prefix line
  : N-Triples has no prefix lines. Every IRI is written in full.
```

---

## Exercise: serialize and count

Finish the code. Serialize `g` in N-Triples format and store the result in `nt_text`. Then set `line_count` to the number of lines in `nt_text` that contain a triple.

```python exercise
g = Graph().parse("university.ttl")

nt_text = ...
line_count = ...

print(line_count, "lines")
```

```python tests
def test_text():
    "nt_text is a string in N-Triples format"
    assert isinstance(nt_text, str), f"nt_text is a {type(nt_text).__name__}. It must be a str. Use g.serialize(format='nt')."
    assert "@prefix" not in nt_text, "nt_text contains '@prefix'. That is Turtle. Give format='nt'."

def test_count():
    "line_count is the number of triples"
    g = Graph().parse("university.ttl")
    assert line_count == len(g), f"line_count is {line_count!r}. The graph has {len(g)} triples. Remember that the text can end with an empty line."
```

```hint
`nt_text.splitlines()` gives a list of lines. Some lines can be empty. Count only the lines where `line.strip()` is not empty.
```

```python solution
g = Graph().parse("university.ttl")

nt_text = g.serialize(format="nt")
line_count = len([line for line in nt_text.splitlines() if line.strip()])

print(line_count, "lines")
```

---

## Summary

| Task | Code |
|---|---|
| Create a graph and load a file | `g = Graph().parse("file.ttl")` |
| Load a string | `g.parse(data=text, format="turtle")` |
| Add a triple | `g.add((s, p, o))` |
| Number of triples | `len(g)` |
| Check for a triple | `(s, p, o) in g` |
| Create an IRI from a namespace | `UNI.Student` or `UNI["has-name"]` |
| Create a literal | `Literal(20)`, `Literal("x", lang="en")`, `Literal("20", datatype=XSD.integer)` |
| Short name of an IRI | `g.qname(iri)` |
| Save | `g.serialize(format="turtle")` or `g.serialize(destination="out.ttl")` |

The next lesson shows how to look up triples in a graph with triple patterns.
