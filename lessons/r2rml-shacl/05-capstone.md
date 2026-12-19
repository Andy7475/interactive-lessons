---
title: Capstone: map and check a web shop
description: Write an R2RML mapping and a SHACL shapes file for a web shop database. 12 checks cover all four lessons.
files: shacl_report.py, r2rml.py, shop.sql
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl, packaging, wcwidth, wheels/prettytable-3.19.0-py3-none-any.whl, wheels/owlrl-7.6.2-py3-none-any.whl, wheels/pyshacl-0.40.2-py3-none-any.whl
---

```python setup
import os, sys
if os.getcwd() not in sys.path:
    sys.path.insert(0, os.getcwd())
from pyshacl import validate
from rdflib import Graph, URIRef, Literal, Namespace
from rdflib.namespace import RDF, XSD, SH
from shacl_report import short, report_rows, show_results, EX, CUSTOMER, ORDER
from r2rml import materialize, show, show_table
```

## The task

A web shop wants its customers and orders as RDF. Another team will load the RDF into a knowledge graph. They need the data to follow agreed rules, and they want a report of every row that breaks a rule.

You will write two files:

- `mapping.ttl`: an R2RML mapping from the database to RDF.
- `shapes.ttl`: SHACL shapes with the agreed rules.

The database has two tables. The database does not check that `orders.cust_id` refers to a customer.

```python example
show_table("shop.sql", "SELECT * FROM customer")
print()
show_table("shop.sql", "SELECT * FROM orders")
```

```mermaid
flowchart LR
    DB[("shop.sql<br/>customer, orders")] -- "mapping.ttl (R2RML)" --> G["RDF graph<br/>ex:Customer, ex:Order"]
    G -- "shapes.ttl (SHACL)" --> R["validation report:<br/>one result for each problem row"]
```

The data has problems on purpose. Look at the tables and find them before you continue. Which of these is **not** a problem in the data?

```choice
- Order `A-103` refers to customer 4, which does not exist
  : This is a problem. The database does not check the reference. A SHACL `sh:class` constraint on the link finds it.
- Order `A-102` has a negative total
  : This is a problem. A range constraint finds it.
+ Lars Holm has no email address
  : This is not a problem. An email address is optional. A NULL email gives no triple, and a shape with no `sh:minCount` allows that.
- Mia Wong's email address `mia@example` has no dot after the `@`
  : This is a problem. The agreed rule requires a dot in the part after the `@`.
```

---

## How the checks work

Every code cell in this lesson runs this setup first:

```python
from pyshacl import validate
from rdflib import Graph
from r2rml import materialize, show, show_table
from shacl_report import show_results
```

The capstone is one exercise with two files. **Run** creates the RDF with your mapping, prints it, and validates it with your shapes. **Check** runs all 12 checks and lists each one with ✓ or ✗. **Show the checks** shows the test code.

- Checks 1 to 5 test the mapping. They compare its output with the expected triples.
- Checks 6 to 11 test the shapes. They run your shapes on the expected RDF, not on the output of your mapping. So a mistake in the mapping does not fail a shape check. Some checks also run your shapes on small extra graphs, to test that a shape rejects bad data.
- Check 12 tests both files together.

The starter files are a first version with mistakes of the kinds that the lessons described.

In the starter shapes, the email pattern is `"[^@ ]+@[^@ ]+\\.[^@ ]+"`. Check 6 runs the shape on a graph where a customer's email is `"write to ingrid@example.com"`. What does the starter shape do with this value?

```choice
- It reports the value, because it contains spaces
  : `[^@ ]` excludes spaces inside the matched part. But without `^` and `$` the pattern can match only a part of the value, so the spaces outside that part do not matter.
+ It accepts the value, because the pattern matches the part `ingrid@example.com`
  : A pattern without `^` and `$` matches any part of the text. Check 6 requires the whole value to be an email address, so add `^` at the start and `$` at the end.
- It reports an error, because the pattern contains `\\.`
  : In a Turtle string, `\\` is one backslash. The regular expression is `[^@ ]+@[^@ ]+\.[^@ ]+`, which is valid.
```

---

## The requirements

**Mapping (`mapping.ttl`)**

1. Each customer row gives a subject `http://example.com/customer/{cust_id}` with `rdf:type ex:Customer`.
2. Each customer has `ex:name` and `ex:email` as plain string literals. Lars has no email triple.
3. Each customer has `ex:joined` as an `xsd:date` literal. Mia has no `ex:joined` triple.
4. Each order row gives a subject `http://example.com/order/{order_id}` with `rdf:type ex:Order`, `ex:status` (a plain string), `ex:total` (an `xsd:decimal`) and `ex:ordered` (an `xsd:date`).
5. `ex:placedBy` links each order to the IRI of its customer, also when the customer is not in the `customer` table.

**Shapes (`shapes.ttl`)**

6. Each `ex:Customer` has at most one `ex:email`. The whole value matches `^[^@ ]+@[^@ ]+\.[^@ ]+$`.
7. Each `ex:Customer` has exactly one `ex:name` (an `xsd:string`) and exactly one `ex:joined` (an `xsd:date`).
8. Each `ex:Order` has exactly one `ex:status`, which is one of `"open"`, `"shipped"` or `"canceled"`.
9. Each `ex:Order` has exactly one `ex:total`, which is an `xsd:decimal` and at least 0.
10. Each `ex:Order` has exactly one `ex:placedBy`, and its value is an `ex:Customer`.
11. Each `ex:Customer` has at least one order: at least one node has `ex:placedBy` with the customer as its object. This rule is a **warning**, not a violation.

**Both**

12. The output of your mapping, validated with your shapes, gives exactly five results: Mia's email, Mia's missing join date, the negative total of `A-102`, the missing customer of `A-103`, and a warning that Mia has no orders.

```turtle exercise file=mapping.ttl
@prefix rr:  <http://www.w3.org/ns/r2rml#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<#CustomerMap>
    rr:logicalTable [ rr:tableName "customer" ] ;
    rr:subjectMap [ rr:template "http://example.com/customer/{name}" ; rr:class ex:Customer ] ;
    rr:predicateObjectMap [ rr:predicate ex:name ;   rr:objectMap [ rr:column "name" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:email ;  rr:objectMap [ rr:template "mailto:{email}" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:joined ; rr:objectMap [ rr:column "joined" ] ] .

<#OrderMap>
    rr:logicalTable [ rr:tableName "orders" ] ;
    rr:subjectMap [ rr:template "http://example.com/order/{order_id}" ; rr:class ex:Order ] ;
    rr:predicateObjectMap [ rr:predicate ex:status ;  rr:objectMap [ rr:column "status" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:total ;   rr:objectMap [ rr:column "total" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:ordered ; rr:objectMap [ rr:column "ordered" ; rr:datatype xsd:date ] ] ;
    rr:predicateObjectMap [
        rr:predicate ex:placedBy ;
        rr:objectMap [
            rr:parentTriplesMap <#CustomerMap> ;
            rr:joinCondition [ rr:child "cust_id" ; rr:parent "cust_id" ]
        ]
    ] .
```

```turtle exercise file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:CustomerShape a sh:NodeShape ;
    sh:targetClass ex:Customer ;
    sh:property [ sh:path ex:email ;  sh:maxCount 1 ; sh:pattern "[^@ ]+@[^@ ]+\\.[^@ ]+" ] ;
    sh:property [ sh:path ex:name ;   sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:string ] ;
    sh:property [ sh:path ex:joined ; sh:maxCount 1 ; sh:datatype xsd:date ] ;
    sh:property [ sh:path ex:placedBy ; sh:minCount 1 ; sh:severity sh:Warning ] .

ex:OrderShape a sh:NodeShape ;
    sh:targetClass ex:Order ;
    sh:property [ sh:path ex:status ; sh:minCount 1 ; sh:maxCount 1 ; sh:in ( "Open" "Shipped" "Canceled" ) ] ;
    sh:property [ sh:path ex:total ;  sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:decimal ; sh:minInclusive 0 ] ;
    sh:property [ sh:path ex:placedby ; sh:maxCount 1 ; sh:class ex:Customer ] .
```

```python run
g = materialize("mapping.ttl", "shop.sql")
show(g)
print()
conforms, report, text = validate(g, shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```python tests report
EXPECTED = """
@prefix ex: <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix customer: <http://example.com/customer/> .
@prefix order: <http://example.com/order/> .

customer:1 a ex:Customer ; ex:name "Ingrid Berg" ; ex:email "ingrid@example.com" ; ex:joined "2023-04-02"^^xsd:date .
customer:2 a ex:Customer ; ex:name "Lars Holm" ; ex:joined "2024-11-30"^^xsd:date .
customer:3 a ex:Customer ; ex:name "Mia Wong" ; ex:email "mia@example" .

order:A-100 a ex:Order ; ex:status "shipped" ; ex:total "120"^^xsd:decimal ; ex:ordered "2025-01-10"^^xsd:date ; ex:placedBy customer:1 .
order:A-101 a ex:Order ; ex:status "open" ; ex:total "35.5"^^xsd:decimal ; ex:ordered "2025-02-01"^^xsd:date ; ex:placedBy customer:1 .
order:A-102 a ex:Order ; ex:status "canceled" ; ex:total "-5"^^xsd:decimal ; ex:ordered "2025-02-03"^^xsd:date ; ex:placedBy customer:2 .
order:A-103 a ex:Order ; ex:status "open" ; ex:total "60"^^xsd:decimal ; ex:ordered "2025-03-01"^^xsd:date ; ex:placedBy customer:4 .
"""
PREFIXES = "@prefix ex: <http://example.com/ns#> . @prefix xsd: <http://www.w3.org/2001/XMLSchema#> . @prefix customer: <http://example.com/customer/> . @prefix order: <http://example.com/order/> .\n"

_cache = {}

def expected():
    return Graph().parse(data=EXPECTED, format="turtle")

def output():
    # The output of the learner's mapping. An error fails the mapping checks with one short message.
    if "output" not in _cache:
        try:
            _cache["output"] = materialize("mapping.ttl", "shop.sql")
        except Exception as e:
            _cache["output"] = f"{type(e).__name__}: {e}"
    if isinstance(_cache["output"], str):
        raise AssertionError("The mapping did not run, so this check cannot run:\n" + _cache["output"])
    return _cache["output"]

def shapes():
    if "shapes" not in _cache:
        try:
            _cache["shapes"] = Graph().parse("shapes.ttl", format="turtle")
        except Exception as e:
            _cache["shapes"] = f"{type(e).__name__}: {e}"
    if isinstance(_cache["shapes"], str):
        raise AssertionError("shapes.ttl could not be read as Turtle:\n" + _cache["shapes"])
    return _cache["shapes"]

def rows_for(data, path=None, focus=None):
    # Results of the learner's shapes on a graph: (focus, path, component, severity).
    conforms, report, text = validate(data, shacl_graph=shapes())
    out = []
    for r in report.objects(None, SH.result):
        row = (short(report.value(r, SH.focusNode)), short(report.value(r, SH.resultPath), report),
               short(report.value(r, SH.sourceConstraintComponent)), short(report.value(r, SH.resultSeverity)))
        if (path is None or row[1] == path) and (focus is None or row[0] == focus):
            out.append(row)
    return sorted(out)

def extra(turtle):
    return Graph().parse(data=PREFIXES + turtle, format="turtle")

def objects(graph, predicate, subject_ns):
    # The objects of one predicate, for subjects in one namespace, as a sorted list of text.
    return sorted(short(o) for s, o in graph.subject_objects(predicate) if str(s).startswith(str(subject_ns)))

def same(predicate, subject_ns):
    # Compare the objects of the learner's triples with the expected objects.
    # Only the objects are compared, so a wrong subject IRI fails check 1 and 4, not every check.
    return objects(output(), predicate, subject_ns), objects(expected(), predicate, subject_ns)

def pairs(graph, predicate):
    return sorted(f"{short(s)} {short(o)}" for s, o in graph.subject_objects(predicate))

def test_1_customers():
    "1. customer subjects and class"
    got = sorted(short(s) for s in output().subjects(RDF.type, EX.Customer))
    want = ["customer:1", "customer:2", "customer:3"]
    assert got == want, f"The ex:Customer subjects are {got}. Expected customer:1, customer:2 and customer:3. Use {{cust_id}} in the subject template, not {{name}}."

def test_2_name_email():
    "2. customer names and emails are plain string literals"
    for p in (EX.name, EX.email):
        got, want = same(p, CUSTOMER)
        assert got == want, f"The {short(p)} values are {got or 'none'}. Expected {want}. rr:column gives a literal; a template gives an IRI."

def test_3_joined():
    "3. ex:joined is an xsd:date, and Mia has none"
    got, want = same(EX.joined, CUSTOMER)
    assert got == want, f"The ex:joined values are {got or 'none'}. Expected {want}. The column is TEXT, so add rr:datatype xsd:date."

def test_4_orders():
    "4. order subjects, class, status, total and date"
    got = sorted(short(s) for s in output().subjects(RDF.type, EX.Order))
    assert len(got) == 4, f"The ex:Order subjects are {got}. Expected the four orders A-100 to A-103."
    for p in (EX.status, EX.total, EX.ordered):
        got, want = same(p, ORDER)
        assert got == want, f"The {short(p)} values are {got or 'none'}. Expected {want}."

def test_5_placed_by():
    "5. ex:placedBy links every order to its customer IRI, including A-103"
    got, want = pairs(output(), EX.placedBy), pairs(expected(), EX.placedBy)
    assert got == want, (f"The ex:placedBy triples are {got or 'none'}. Expected {want}. "
        "A join gives no triple when the parent row is missing, so A-103 has no link. "
        "A template makes the customer IRI from cust_id with no join: http://example.com/customer/{cust_id}.")

def test_6_email_pattern():
    "6. the email shape reports Mia's email, and checks the whole value"
    got = rows_for(expected(), "ex:email")
    assert got == [("customer:3", "ex:email", "sh:PatternConstraintComponent", "sh:Violation")], f"On the expected RDF, the ex:email results are {got or 'none'}. Expected one sh:Pattern result for customer:3."
    bad = rows_for(extra('customer:9 a ex:Customer ; ex:name "X" ; ex:joined "2025-01-01"^^xsd:date ; ex:email "write to ingrid@example.com" .'), "ex:email")
    assert bad, "The value 'write to ingrid@example.com' passes the email shape. Add ^ at the start of the pattern and $ at the end."

def test_7_name_joined():
    "7. exactly one name and one join date: Mia has no join date"
    got = rows_for(expected(), "ex:joined") + rows_for(expected(), "ex:name")
    assert got == [("customer:3", "ex:joined", "sh:MinCountConstraintComponent", "sh:Violation")], f"On the expected RDF, the ex:joined and ex:name results are {got or 'none'}. Expected one sh:MinCount result for customer:3. ex:joined needs sh:minCount 1."
    bad = rows_for(extra('customer:9 a ex:Customer ; ex:name "X"@en ; ex:joined "2025-01-01" .'), focus="customer:9")
    paths = {r[1] for r in bad}
    assert {"ex:name", "ex:joined"} <= paths, f"A customer with the name \"X\"@en and the join date \"2025-01-01\" (a string) gives results only for {sorted(paths) or 'nothing'}. Both must fail: check sh:datatype on ex:name and ex:joined."

def test_8_status():
    "8. status is one of open, shipped, canceled"
    got = rows_for(expected(), "ex:status")
    assert got == [], f"On the expected RDF, the ex:status results are {got}. Expected none. sh:in compares exact terms: \"open\" is not \"Open\"."
    bad = rows_for(extra('order:X a ex:Order ; ex:status "lost" ; ex:total 1.0 ; ex:placedBy customer:1 . customer:1 a ex:Customer .'), "ex:status")
    assert bad, "The status \"lost\" passes the shape. Use sh:in ( \"open\" \"shipped\" \"canceled\" )."

def test_9_total():
    "9. the total of A-102 is negative"
    got = rows_for(expected(), "ex:total")
    assert got == [("order:A-102", "ex:total", "sh:MinInclusiveConstraintComponent", "sh:Violation")], f"On the expected RDF, the ex:total results are {got or 'none'}. Expected one sh:MinInclusive result for order:A-102."

def test_10_placed_by():
    "10. A-103 refers to a customer that does not exist"
    got = rows_for(expected(), "ex:placedBy") + rows_for(expected(), "ex:placedby")
    got = [r for r in got if r[0].startswith("order:")]
    assert got == [("order:A-103", "ex:placedBy", "sh:ClassConstraintComponent", "sh:Violation")], f"On the expected RDF, the order results for ex:placedBy are {got or 'none'}. Expected one sh:Class result for order:A-103. Check the spelling of the path: ex:placedBy."
    bad = rows_for(extra('order:X a ex:Order ; ex:status "open" ; ex:total 1.0 .'), focus="order:X")
    assert any(r[2] == "sh:MinCountConstraintComponent" for r in bad), "An order with no ex:placedBy passes the shape. Add sh:minCount 1."

def test_11_has_orders():
    "11. a warning for each customer with no orders"
    got = [r for r in rows_for(expected()) if "placedBy" in r[1] and r[0].startswith("customer:")]
    want = [("customer:3", "^ex:placedBy", "sh:MinCountConstraintComponent", "sh:Warning")]
    assert got == want, f"On the expected RDF, the customer results for ex:placedBy are {got or 'none'}. Expected {want}. Customers have no ex:placedBy values: orders do. Use sh:path [ sh:inversePath ex:placedBy ] with sh:severity sh:Warning."

def test_12_pipeline():
    "12. mapping and shapes together give exactly the five expected results"
    got = rows_for(output())
    want = sorted([
        ("customer:3", "ex:email", "sh:PatternConstraintComponent", "sh:Violation"),
        ("customer:3", "ex:joined", "sh:MinCountConstraintComponent", "sh:Violation"),
        ("customer:3", "^ex:placedBy", "sh:MinCountConstraintComponent", "sh:Warning"),
        ("order:A-102", "ex:total", "sh:MinInclusiveConstraintComponent", "sh:Violation"),
        ("order:A-103", "ex:placedBy", "sh:ClassConstraintComponent", "sh:Violation"),
    ])
    missing = [r for r in want if r not in got]
    unexpected = [r for r in got if r not in want]
    assert not missing and not unexpected, "\n".join(
        ["Your mapping and shapes together give a different report."]
        + [f"  missing:    {r}" for r in missing]
        + [f"  unexpected: {r}" for r in unexpected[:8]]
        + ([f"  ... and {len(unexpected) - 8} more" ] if len(unexpected) > 8 else []))
```

```hint
Start with the mapping, checks 1 to 5. Run it and read the output. Lesson 1 covers templates and term types, lesson 2 covers datatypes and joins.
```

```hint
Mapping: use `{cust_id}` in the customer template, `rr:column "email"`, `rr:datatype xsd:date` for `joined`, and a template `http://example.com/customer/{cust_id}` for `ex:placedBy` instead of the join.
```

```hint
Shapes: add `^` and `$` to the pattern, `sh:minCount 1` for `ex:joined`, lower case values in `sh:in`, the path `ex:placedBy` with `sh:minCount 1` in the order shape, and `sh:path [ sh:inversePath ex:placedBy ]` for the warning.
```

```turtle solution file=mapping.ttl
@prefix rr:  <http://www.w3.org/ns/r2rml#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<#CustomerMap>
    rr:logicalTable [ rr:tableName "customer" ] ;
    rr:subjectMap [ rr:template "http://example.com/customer/{cust_id}" ; rr:class ex:Customer ] ;
    rr:predicateObjectMap [ rr:predicate ex:name ;   rr:objectMap [ rr:column "name" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:email ;  rr:objectMap [ rr:column "email" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:joined ; rr:objectMap [ rr:column "joined" ; rr:datatype xsd:date ] ] .

<#OrderMap>
    rr:logicalTable [ rr:tableName "orders" ] ;
    rr:subjectMap [ rr:template "http://example.com/order/{order_id}" ; rr:class ex:Order ] ;
    rr:predicateObjectMap [ rr:predicate ex:status ;  rr:objectMap [ rr:column "status" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:total ;   rr:objectMap [ rr:column "total" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:ordered ; rr:objectMap [ rr:column "ordered" ; rr:datatype xsd:date ] ] ;
    rr:predicateObjectMap [
        rr:predicate ex:placedBy ;
        rr:objectMap [ rr:template "http://example.com/customer/{cust_id}" ]
    ] .
```

```turtle solution file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:CustomerShape a sh:NodeShape ;
    sh:targetClass ex:Customer ;
    sh:property [ sh:path ex:email ;  sh:maxCount 1 ; sh:pattern "^[^@ ]+@[^@ ]+\\.[^@ ]+$" ] ;
    sh:property [ sh:path ex:name ;   sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:string ] ;
    sh:property [ sh:path ex:joined ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:date ] ;
    sh:property [ sh:path [ sh:inversePath ex:placedBy ] ; sh:minCount 1 ; sh:severity sh:Warning ] .

ex:OrderShape a sh:NodeShape ;
    sh:targetClass ex:Order ;
    sh:property [ sh:path ex:status ; sh:minCount 1 ; sh:maxCount 1 ; sh:in ( "open" "shipped" "canceled" ) ] ;
    sh:property [ sh:path ex:total ;  sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:decimal ; sh:minInclusive 0 ] ;
    sh:property [ sh:path ex:placedBy ; sh:minCount 1 ; sh:maxCount 1 ; sh:class ex:Customer ] .
```

---

## Where each check comes from

| Check | Lesson | Idea |
|---|---|---|
| 1 | 1 | A subject template uses a unique column. |
| 2 | 1 | `rr:column` gives a literal. A template gives an IRI. A NULL gives no triple. |
| 3 | 2 | A `TEXT` column gives a plain string. `rr:datatype` sets the datatype. |
| 4 | 1, 2 | Templates, `rr:class`, natural datatypes (`DECIMAL` → `xsd:decimal`). |
| 5 | 2 | A join gives no triple when the parent row is missing. A template needs no parent row. |
| 6 | 4 | `sh:pattern` matches a part of the value unless it has `^` and `$`. |
| 7 | 3 | `sh:minCount`, `sh:datatype`, `rdf:langString` is not `xsd:string`. |
| 8 | 4 | `sh:in` compares exact terms. |
| 9 | 4 | `sh:minInclusive` compares numbers. |
| 10 | 3 | A misspelled path gives no results. `sh:class` needs the type in the data. |
| 11 | 3, 4 | An inverse path, and `sh:severity sh:Warning`. |
| 12 | 4 | Validate the output of a mapping. Decide whether the data, the mapping or the shape is wrong. |

---

## A scenario: the other team's first report

Your pipeline now runs every night. The other team sends you a message: "Last night's report has 2,400 results for `ex:ordered`, one for every order. All are `sh:Datatype`. Yesterday there were none."

What do you check first?

```choice
- The 2,400 order rows in the database, one at a time
  : Every order fails in the same way. A data problem usually affects some rows, not all. Check what changed for all rows first.
+ What changed in the mapping, the shapes or the column type of `ordered` since yesterday
  : When every row fails one constraint at the same time, the cause is usually a change that affects all rows: for example, someone removed `rr:datatype xsd:date` from the mapping, or the column type changed. Compare the files and the table definition with yesterday's versions.
- Change the shape to `sh:datatype xsd:string` so that the report is empty
  : This hides the problem. The other team needs dates, and the shape describes that.
- Ask the other team to set `allow_warnings=True`
  : The results are violations, not warnings, and they show a real change in the data. `allow_warnings` does not change violations.
```

---

## Recap

The course covered two languages that are used together:

- **R2RML** maps the rows of relational tables to RDF. A triples map has a logical table (a table or an SQL query), a subject map and predicate-object maps. Templates make IRIs with percent-encoded values, `rr:column` makes literals with natural datatypes, and `rr:parentTriplesMap` with `rr:joinCondition` makes links that need a join.
- **SHACL** checks RDF data. Node shapes select focus nodes with targets. Property shapes check the values of a path with constraints on count, datatype, class, pattern, list, range, other properties, other shapes and SPARQL queries. The report is RDF, with one result for each problem.
- In a pipeline, the shapes describe what the users of the data need. When the report has results, find out whether the data, the mapping or the shapes are wrong.
