---
title: SHACL shapes and validation reports
description: Why OWL does not report missing data, node shapes and targets, property shapes, minCount and maxCount, datatype, class, reading the validation report, subclasses, other targets and severity.
files: shacl_report.py
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl, packaging, wcwidth, wheels/prettytable-3.19.0-py3-none-any.whl, wheels/owlrl-7.6.2-py3-none-any.whl, wheels/pyshacl-0.40.2-py3-none-any.whl
---

```python setup
import os, sys
if os.getcwd() not in sys.path:
    sys.path.insert(0, os.getcwd())
from pyshacl import validate
from rdflib import Graph, URIRef, Literal, Namespace
from rdflib.namespace import RDF, RDFS, XSD, SH
from shacl_report import short, report_rows, show_results, EX, EMP, DEPT

def check(data="data.ttl", shapes="shapes.ttl", **options):
    # Used by the checks: validate, and turn a Turtle error into a failed check.
    try:
        d = Graph().parse(data, format="turtle")
        s = Graph().parse(shapes, format="turtle")
    except Exception as e:
        raise AssertionError(f"A file could not be read as Turtle: {type(e).__name__}: {e}") from None
    conforms, report, text = validate(d, shacl_graph=s, **options)
    return conforms, report_rows(report)
```

## The question

An OWL ontology says that every employee has at least one email address:

```turtle
ex:Employee rdfs:subClassOf [
    a owl:Restriction ;
    owl:onProperty ex:email ;
    owl:minCardinality 1
] .
```

The data contains an employee with no email:

```turtle
emp:2 a ex:Employee ; ex:name "Bo Ek" .
```

You run an OWL reasoner on the ontology and the data. Does it report an error for `emp:2`?

```choice
- Yes: `emp:2` breaks the restriction
  : This is what a database constraint would do. OWL uses the open-world assumption: a fact that is not in the data is unknown, not false.
+ No: the reasoner concludes that `emp:2` has an email that is not in the data
  : Under the open-world assumption, the missing email is unknown. The restriction tells the reasoner that an email exists. It does not check the data. To check that the data contains an email, you need a different tool, such as SHACL.
- Yes, but only if `ex:email` is declared as an `owl:DatatypeProperty`
  : The type of the property does not change this. OWL does not report a missing value.
```

---

## SHACL

SHACL (Shapes Constraint Language) is a W3C language for checking RDF data. You write *shapes*, which are conditions that the data must meet. A SHACL processor checks a *data graph* against a *shapes graph* and gives a *validation report*. SHACL checks only the triples that are in the data graph. A missing triple is a missing triple.

This lesson uses the Python package pyshacl. Its function `validate` returns three values:

```python
from pyshacl import validate

data = Graph().parse("data.ttl")
shapes = Graph().parse("shapes.ttl")
conforms, report, report_text = validate(data, shacl_graph=shapes)
```

| Value | Meaning |
|---|---|
| `conforms` | `True` if the report has no results |
| `report` | The validation report, as an rdflib `Graph` |
| `report_text` | The same report as text |

The two boxes are files. You can edit both. Run the code to validate the data.

```turtle file=data.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix emp:  <http://example.com/emp/> .
@prefix dept: <http://example.com/dept/> .

emp:1 a ex:Employee ; ex:name "Ada Lovelace" ; ex:email "ada@example.com" .
emp:2 a ex:Employee ; ex:name "Bo Ek" .
emp:3 a ex:Employee ; ex:name "Åsa Nyström" ; ex:email "asa@example.com" .
```

```turtle file=shapes.ttl
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:EmployeeShape
    a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [
        sh:path ex:email ;
        sh:minCount 1
    ] .
```

```python example
data = Graph().parse("data.ttl")
shapes = Graph().parse("shapes.ttl")
conforms, report, report_text = validate(data, shacl_graph=shapes)
print(conforms)
print(report_text)
```

Add `ex:email "bo@example.com"` to `emp:2` and run it again.

---

## Node shapes and property shapes

```mermaid
flowchart TD
    NS["ex:EmployeeShape<br/>a sh:NodeShape"] -- sh:targetClass --> C["ex:Employee<br/>which nodes to check: the focus nodes"]
    NS -- sh:property --> PS["property shape"]
    PS -- sh:path --> P["ex:email<br/>which values to check"]
    PS -- "sh:minCount 1" --> K["the condition"]
```

- A **node shape** says which nodes to check. `sh:targetClass ex:Employee` selects every node with `rdf:type ex:Employee`. These nodes are the *focus nodes*.
- A **property shape**, given with `sh:property`, checks the values of one path from each focus node. `sh:path ex:email` means the objects of the `ex:email` triples of the focus node.
- The other properties of a shape are *constraints*. `sh:minCount 1` means at least one value.

| Constraint | Meaning |
|---|---|
| `sh:minCount n` | at least n values |
| `sh:maxCount n` | at most n values |
| `sh:datatype xsd:date` | each value is a literal with this datatype |
| `sh:class ex:Department` | each value has `rdf:type ex:Department` in the data graph |
| `sh:nodeKind sh:IRI` | each value is an IRI (others: `sh:Literal`, `sh:BlankNode`) |

The data graph has `emp:4 ex:email "x@example.com"` and no `rdf:type` triple for `emp:4`. Does `ex:EmployeeShape` check `emp:4`?

```choice
- Yes, because `emp:4` has an `ex:email`
  : The target decides which nodes are checked. The property shape only checks values of the focus nodes. `emp:4` is not a focus node.
+ No, because `emp:4` has no `rdf:type ex:Employee`
  : `sh:targetClass` selects nodes by their `rdf:type`. A node with no type triple is not checked by this shape, even if its data is wrong.
- Yes: SHACL checks every node in the data graph
  : SHACL checks only the focus nodes of each shape. A node that no target selects is not checked.
```

---

## Exactly one name

Add a property shape so that every employee has exactly one `ex:name`. In the data below, `emp:2` has two names and `emp:3` has none. Keep the email shape.

```turtle file=data.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix emp:  <http://example.com/emp/> .

emp:1 a ex:Employee ; ex:name "Ada Lovelace" ; ex:email "ada@example.com" .
emp:2 a ex:Employee ; ex:name "Bo Ek", "Bo Eriksson" ; ex:email "bo@example.com" .
emp:3 a ex:Employee ; ex:email "asa@example.com" .
```

```turtle exercise file=shapes.ttl
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:EmployeeShape
    a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [
        sh:path ex:email ;
        sh:minCount 1
    ] .
```

```python run
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
print(conforms)
print(text)
```

```python tests
def test_results():
    "the report has a result for emp:2 (two names) and for emp:3 (no name)"
    conforms, rows = check()
    expected = [("emp:2", "ex:name", "sh:MaxCountConstraintComponent"), ("emp:3", "ex:name", "sh:MinCountConstraintComponent")]
    assert rows == expected, f"The results are {rows or 'none'}. Expected {expected}. Add a property shape with sh:path ex:name, sh:minCount 1 and sh:maxCount 1."
```

```hint
Add a second `sh:property [ ... ]` to the node shape. Put `;` between the two.
```

```hint
`sh:property [ sh:path ex:name ; sh:minCount 1 ; sh:maxCount 1 ]`
```

```turtle solution
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:EmployeeShape
    a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [
        sh:path ex:email ;
        sh:minCount 1
    ] ;
    sh:property [
        sh:path ex:name ;
        sh:minCount 1 ;
        sh:maxCount 1
    ] .
```

---

## The validation report is RDF

The report is a graph. It has one node of type `sh:ValidationReport` with `sh:conforms`, and one `sh:result` node for each problem:

```turtle
[] a sh:ValidationReport ;
    sh:conforms false ;
    sh:result [
        a sh:ValidationResult ;
        sh:focusNode emp:3 ;
        sh:resultPath ex:name ;
        sh:sourceConstraintComponent sh:MinCountConstraintComponent ;
        sh:sourceShape [ ... ] ;
        sh:resultSeverity sh:Violation ;
        sh:resultMessage "Less than 1 values on emp:3->ex:name"
    ] .
```

| Property | Meaning |
|---|---|
| `sh:focusNode` | the node that was checked |
| `sh:resultPath` | the path of the property shape |
| `sh:value` | the value that failed, if the problem is one value |
| `sh:sourceConstraintComponent` | the kind of constraint, for example `sh:MinCountConstraintComponent` |
| `sh:sourceShape` | the shape that contains the constraint |
| `sh:resultSeverity` | `sh:Violation`, `sh:Warning` or `sh:Info` |
| `sh:resultMessage` | a message for people. Its text depends on the processor. |

Because the report is RDF, a program can read it with the methods from the rdflib lessons. Complete the function `results(report)`. It returns a sorted list with one tuple for each result: (focus node, path, constraint component). The function `short(term)`, from a helper file that this lesson loads, turns a term into text with a prefix, for example `emp:3`.

```turtle file=data.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix emp:  <http://example.com/emp/> .

emp:1 a ex:Employee ; ex:name "Ada Lovelace" .
emp:2 a ex:Employee ; ex:name "Bo Ek", "Bo Eriksson" .
emp:3 a ex:Employee .
```

```turtle file=shapes.ttl readonly
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [ sh:path ex:name ; sh:minCount 1 ; sh:maxCount 1 ] .
```

```python exercise
def results(report):
    rows = []
    for r in report.subjects(SH.result, None):
        focus = report.value(r, SH.focusNode)
        path = report.value(r, SH.resultPath)
        component = report.value(r, SH.sourceShape)
        rows.append((short(focus), short(path), short(component)))
    return sorted(rows)

conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
print(results(report))
```

```python tests
def _report():
    return validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))[1]

def test_count():
    "one tuple for each result"
    rows = results(_report())
    assert len(rows) == 2, f"results returned {len(rows)} tuples. The report has 2 results. The result nodes are the objects of sh:result: use report.objects(None, SH.result)."

def test_content():
    "each tuple is (focus node, path, constraint component)"
    rows = results(_report())
    expected = [("emp:2", "ex:name", "sh:MaxCountConstraintComponent"), ("emp:3", "ex:name", "sh:MinCountConstraintComponent")]
    assert rows == expected, f"results returned {rows}. Expected {expected}. The constraint component is the value of sh:sourceConstraintComponent, not sh:sourceShape."
```

```hint
In the report, the report node is the subject of `sh:result` and each result node is the object.
```

```hint
Use `report.objects(None, SH.result)` and `SH.sourceConstraintComponent`.
```

```python solution
def results(report):
    rows = []
    for r in report.objects(None, SH.result):
        focus = report.value(r, SH.focusNode)
        path = report.value(r, SH.resultPath)
        component = report.value(r, SH.sourceConstraintComponent)
        rows.append((short(focus), short(path), short(component)))
    return sorted(rows)

conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
print(results(report))
```

From the next step, the code uses `show_results(report)` from the file `shacl_report.py`, which this lesson loads. It prints `sh:conforms`, then one line for each result: the focus node, the path, the constraint component without `ConstraintComponent`, and the message.

---

## Datatypes and language tags

`sh:datatype xsd:string` requires literals with the datatype `xsd:string`. In RDF 1.1, a literal with no datatype and no language tag, such as `"Ada"`, has the datatype `xsd:string`. A literal with a language tag, such as `"Research"@en`, has the datatype `rdf:langString`.

```turtle file=data.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix dept: <http://example.com/dept/> .
@prefix xsd:  <http://www.w3.org/2001/XMLSchema#> .

dept:10 a ex:Department ; ex:name "Research"@en ; ex:founded "1998-05-01"^^xsd:date .
dept:20 a ex:Department ; ex:name "Sales" ;        ex:founded "2003-02-30"^^xsd:date .
dept:30 a ex:Department ; ex:name "Human Resources"^^xsd:string ; ex:founded "2011-09-15" .
```

```turtle file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:DepartmentShape a sh:NodeShape ;
    sh:targetClass ex:Department ;
    sh:property [ sh:path ex:name ;    sh:datatype xsd:string ] ;
    sh:property [ sh:path ex:founded ; sh:datatype xsd:date ] .
```

Before you run it: which departments fail the shape?

```python example
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```choice
- Only `dept:30`, because its date has no datatype
  : `dept:30` fails for its date. But `dept:10` and `dept:20` also fail: `"Research"@en` is not an `xsd:string`, and `2003-02-30` is not a valid date.
- `dept:10` and `dept:30`
  : `dept:20` also fails. February 30 does not exist, so `"2003-02-30"^^xsd:date` is an ill-typed literal. `sh:datatype` also checks that the value is valid for the datatype.
+ All three
  : `dept:10`: the name has a language tag, so its datatype is `rdf:langString`. `dept:20`: February 30 is not a valid `xsd:date`. `dept:30`: `"2011-09-15"` has no datatype, so it is an `xsd:string`, not an `xsd:date`.
- None: SHACL ignores language tags and converts the text to a date
  : SHACL does not convert values. It compares the datatype of each literal with `sh:datatype`.
```

To allow names with a language tag, use `sh:datatype rdf:langString`. To allow both kinds, a later lesson shows `sh:or`.

---

## Values that are nodes: sh:class

`sh:class ex:Department` requires that each value has `rdf:type ex:Department` in the data graph. The SHACL processor does not read other files to find the type.

Add a property shape for `ex:worksIn`: each employee works in exactly one department, and the value is an `ex:Department`. In the data, `emp:3` refers to `dept:99`, which is not in the data, and `emp:2` has no `ex:worksIn`.

```turtle file=data.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix emp:  <http://example.com/emp/> .
@prefix dept: <http://example.com/dept/> .

emp:1 a ex:Employee ; ex:worksIn dept:10 .
emp:2 a ex:Employee .
emp:3 a ex:Employee ; ex:worksIn dept:99 .

dept:10 a ex:Department ; ex:name "Research" .
```

```turtle exercise file=shapes.ttl
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [
        sh:path ex:worksIn ;
        sh:maxCount 1
    ] .
```

```python run
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```python tests
def test_results():
    "emp:2 has no department and emp:3 refers to a node that is not a department"
    conforms, rows = check()
    expected = [("emp:2", "ex:worksIn", "sh:MinCountConstraintComponent"), ("emp:3", "ex:worksIn", "sh:ClassConstraintComponent")]
    assert rows == expected, f"The results are {rows or 'none'}. Expected {expected}. The property shape needs sh:minCount 1 and sh:class ex:Department as well as sh:maxCount 1."
```

```hint
Add two constraints to the existing property shape.
```

```turtle solution
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [
        sh:path ex:worksIn ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
        sh:class ex:Department
    ] .
```

This check finds the problem from the R2RML lesson, where a join gave no link for some employees: `sh:minCount 1` on the link reports each employee with no link.

---

## A scenario: the data conforms, but it is wrong

A colleague validates employee data after each import. Today's report says `conforms: True`. But you know that `emp:7` has two salaries in the data, and the shapes are meant to allow one. This is the shape:

```turtle
ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [ sh:path ex:salery ; sh:maxCount 1 ; sh:datatype xsd:decimal ] .
```

And this is the data:

```turtle
emp:7 a ex:Employee ; ex:salary 4100.00, 4300.00 .
```

What is the most likely cause?

```choice
- pyshacl stops after the first focus node
  : pyshacl checks every focus node by default. The problem is in the shape.
+ The path `ex:salery` is misspelled, so the shape finds no values to check
  : `emp:7` has no `ex:salery` values. Zero values pass `sh:maxCount 1` and `sh:datatype`. SHACL does not report a path that no triple uses, so a misspelled path passes with no message.
- `sh:maxCount` does not work together with `sh:datatype`
  : A property shape can have any number of constraints. Each one is checked separately.
- The salary values are decimals, so SHACL treats them as one value
  : `4100.00` and `4300.00` are two different literals, so the node has two values.
```

A shape that finds nothing to check gives no results. Two checks find this kind of mistake. First, add `sh:minCount 1` where a value is required: a misspelled path then fails for every node. Second, test the shapes on data that must fail, as the exercises in this lesson do. A shape that never fails on bad data does not check anything.

---

## Subclasses

`sh:targetClass ex:Employee` also selects instances of subclasses of `ex:Employee`. To find subclasses, the processor reads `rdfs:subClassOf` triples in the **data graph**.

```turtle file=data.ttl
@prefix ex:  <http://example.com/ns#> .
@prefix emp: <http://example.com/emp/> .

emp:1 a ex:Employee ; ex:name "Ada Lovelace" .
emp:8 a ex:Manager .
```

```turtle file=ontology.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

ex:Manager rdfs:subClassOf ex:Employee .
```

```turtle file=shapes.ttl
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [ sh:path ex:name ; sh:minCount 1 ] .
```

```python example
data = Graph().parse("data.ttl")
shapes = Graph().parse("shapes.ttl")
ontology = Graph().parse("ontology.ttl")

conforms, report, text = validate(data, shacl_graph=shapes)
show_results(report)
print()
conforms, report, text = validate(data, shacl_graph=shapes, ont_graph=ontology)
show_results(report)
```

The first call does not check `emp:8`: the subclass triple is in another file. The second call passes the ontology with `ont_graph`. pyshacl adds the ontology to a copy of the data graph before it validates, so it finds the subclass and checks `emp:8`.

You put `ex:Manager rdfs:subClassOf ex:Employee` in `shapes.ttl` and do not use `ont_graph`. Does the shape check `emp:8`?

```choice
- Yes: the processor reads the subclass triple in the shapes graph
  : The processor reads class hierarchy triples from the data graph only. Triples about classes in the shapes graph do not change the targets.
+ No: the subclass triple must be in the data graph
  : Put the triple in the data, or pass the ontology with `ont_graph`. Otherwise the shape does not check instances of the subclass, and the report has no message about it.
```

---

## Other targets

`sh:targetClass` is one of four kinds of target:

| Target | Focus nodes |
|---|---|
| `sh:targetClass ex:Employee` | each instance of the class (and of its subclasses) |
| `sh:targetNode emp:1` | the node `emp:1` |
| `sh:targetSubjectsOf ex:salary` | each subject of an `ex:salary` triple |
| `sh:targetObjectsOf ex:worksIn` | each object of an `ex:worksIn` triple |

`sh:targetSubjectsOf` and `sh:targetObjectsOf` select nodes by the triples they have, so they also check nodes that have no `rdf:type`.

In the data, `emp:9` has two salaries and no type. Change the target of `ex:SalaryShape` so that the shape checks every node that has an `ex:salary`.

```turtle file=data.ttl
@prefix ex:  <http://example.com/ns#> .
@prefix emp: <http://example.com/emp/> .

emp:1 a ex:Employee ; ex:salary 5200.50 .
emp:9 ex:salary 3900.00, 3950.00 .
```

```turtle exercise file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:SalaryShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [ sh:path ex:salary ; sh:maxCount 1 ; sh:datatype xsd:decimal ] .
```

```python run
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```python tests
def test_emp9():
    "emp:9, which has no type, is checked"
    conforms, rows = check()
    expected = [("emp:9", "ex:salary", "sh:MaxCountConstraintComponent")]
    assert rows == expected, f"The results are {rows or 'none'}. Expected {expected}. Replace sh:targetClass with sh:targetSubjectsOf ex:salary."
```

```hint
`sh:targetSubjectsOf ex:salary`
```

```turtle solution
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:SalaryShape a sh:NodeShape ;
    sh:targetSubjectsOf ex:salary ;
    sh:property [ sh:path ex:salary ; sh:maxCount 1 ; sh:datatype xsd:decimal ] .
```

---

## Severity

Each constraint has a severity: `sh:Violation` (the default), `sh:Warning` or `sh:Info`. Set it on a shape with `sh:severity`:

```turtle
sh:property [ sh:path ex:email ; sh:minCount 1 ; sh:severity sh:Warning ] .
```

The severity is copied to `sh:resultSeverity` in the report. Your program can then treat warnings and violations differently.

A shapes graph has only warnings. One node breaks a warning shape. What is `conforms`?

```choice
- `True`, because warnings are not errors
  : In SHACL, `conforms` is `false` if the report has any result, of any severity. pyshacl has an option `allow_warnings=True`, which gives `True` when all results are warnings or info.
+ `False`
  : The SHACL specification says that the data conforms only if there are no results at all. The severity does not change `sh:conforms`. With pyshacl, `validate(..., allow_warnings=True)` changes this, so that warnings and info do not make `conforms` false.
- An error, because warnings must be in a separate shapes graph
  : Shapes with different severities can be in one shapes graph.
```

---

## Puzzle: shapes for departments

Write `ex:DepartmentShape` for the department data below. Requirements:

1. It checks every `ex:Department`.
2. Each department has exactly one `ex:name`, which is a literal with the language tag `en` (datatype `rdf:langString`).
3. Each department has at most one `ex:city`, which is an `xsd:string`.
4. Each department has at least one `ex:head`, and each head is an `ex:Employee`.

The report must have exactly the results for the problems in this data, and no others. The starter has three mistakes.

```turtle file=data.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix emp:  <http://example.com/emp/> .
@prefix dept: <http://example.com/dept/> .

emp:1 a ex:Employee .
emp:2 a ex:Employee .

dept:10 a ex:Department ; ex:name "Research"@en ; ex:city "Oslo" ; ex:head emp:1 .
dept:20 a ex:Department ; ex:name "Sales"@en, "Salg"@en ; ex:head emp:2 .
dept:30 a ex:Department ; ex:name "Human Resources" ; ex:city "Bergen", "Oslo" ; ex:head dept:10 .
```

```turtle exercise file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:DepartmentShape a sh:NodeShape ;
    sh:targetClass ex:Department ;
    sh:property [ sh:path ex:name ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:string ] ;
    sh:property [ sh:path ex:city ; sh:maxCount 1 ; sh:datatype xsd:string ] ;
    sh:property [ sh:path ex:heads ; sh:minCount 1 ; sh:class ex:Employee ] .
```

```python run
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```python tests
def test_name_results():
    "2. names: dept:20 has two names and dept:30 has no language tag"
    conforms, rows = check()
    found = [r for r in rows if r[1] == "ex:name"]
    expected = [("dept:20", "ex:name", "sh:MaxCountConstraintComponent"), ("dept:30", "ex:name", "sh:DatatypeConstraintComponent")]
    assert found == expected, f"The ex:name results are {found or 'none'}. Expected {expected}. Names with a language tag have the datatype rdf:langString."

def test_city_results():
    "3. cities: dept:30 has two cities"
    conforms, rows = check()
    found = [r for r in rows if r[1] == "ex:city"]
    assert found == [("dept:30", "ex:city", "sh:MaxCountConstraintComponent")], f"The ex:city results are {found or 'none'}. Expected one sh:MaxCount result for dept:30."

def test_head_results():
    "4. heads: the head of dept:30 is a department, not an employee"
    conforms, rows = check()
    found = [r for r in rows if r[1] in ("ex:head", "ex:heads")]
    expected = [("dept:30", "ex:head", "sh:ClassConstraintComponent")]
    assert found == expected, f"The head results are {found or 'none'}. Expected {expected}. Check the spelling of the path: the data uses ex:head."

def test_nothing_else():
    "1. no other results"
    conforms, rows = check()
    assert len(rows) == 4, f"The report has {len(rows)} results: {rows}. Expected 4."
```

```hint
Compare each property shape with the data: the datatype of names with a language tag, and the spelling of the path for heads. Then count the results.
```

```hint
Use `sh:datatype rdf:langString` for names, and `sh:path ex:head`.
```

```turtle solution
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:DepartmentShape a sh:NodeShape ;
    sh:targetClass ex:Department ;
    sh:property [ sh:path ex:name ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype rdf:langString ] ;
    sh:property [ sh:path ex:city ; sh:maxCount 1 ; sh:datatype xsd:string ] ;
    sh:property [ sh:path ex:head ; sh:minCount 1 ; sh:class ex:Employee ] .
```

---

## Recap

| Idea | SHACL |
|---|---|
| Which nodes to check | `sh:targetClass`, `sh:targetNode`, `sh:targetSubjectsOf`, `sh:targetObjectsOf` |
| Which values to check | `sh:property [ sh:path ex:p ; ... ]` |
| How many values | `sh:minCount`, `sh:maxCount` |
| What kind of value | `sh:datatype`, `sh:class`, `sh:nodeKind` |
| How serious | `sh:severity sh:Warning` |
| Run it | `conforms, report, text = validate(data, shacl_graph=shapes)` |

- OWL does not report missing data. SHACL checks the triples that are in the data graph.
- The report is RDF: each `sh:result` has a focus node, a path, a constraint component, a severity and a message.
- `"Research"@en` is an `rdf:langString`, not an `xsd:string`. `sh:datatype` also rejects ill-typed literals.
- `sh:class` and `sh:targetClass` use the `rdf:type` and `rdfs:subClassOf` triples in the data graph. Pass an ontology with `ont_graph`.
- A misspelled path, or a shape with no target, gives no results and no error. Test shapes on data that must fail.
- `conforms` is false for any result, including warnings, unless you use `allow_warnings=True`.
