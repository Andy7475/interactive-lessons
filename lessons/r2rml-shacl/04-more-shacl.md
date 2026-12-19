---
title: More SHACL constraints, and checking R2RML output
description: Patterns, lists of values, ranges, comparing two properties, sh:node, sh:or, closed shapes, inverse and sequence paths, SPARQL constraints, and validating the output of an R2RML mapping.
files: shacl_report.py, r2rml.py, company.sql
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl, packaging, wcwidth, wheels/prettytable-3.19.0-py3-none-any.whl, wheels/owlrl-7.6.2-py3-none-any.whl, wheels/pyshacl-0.40.2-py3-none-any.whl
---

```python setup
import os, sys
if os.getcwd() not in sys.path:
    sys.path.insert(0, os.getcwd())
from pyshacl import validate
from rdflib import Graph, URIRef, Literal, Namespace
from rdflib.namespace import RDF, RDFS, XSD, SH
from shacl_report import short, report_rows, show_results, EX, EMP, DEPT, PROJ
from r2rml import materialize, show, show_table, MappingError, DataError

def check(data="data.ttl", shapes="shapes.ttl", **options):
    # Used by the checks: validate, and turn a Turtle error into a failed check.
    try:
        d = data if isinstance(data, Graph) else Graph().parse(data, format="turtle")
        s = Graph().parse(shapes, format="turtle")
    except Exception as e:
        raise AssertionError(f"A file could not be read as Turtle: {type(e).__name__}: {e}") from None
    conforms, report, text = validate(d, shacl_graph=s, **options)
    return conforms, report_rows(report)

def run_mapping(mapping="mapping.ttl", database="company.sql"):
    # Used by the checks: run the mapping, and turn a mapping error into a failed check.
    try:
        return materialize(mapping, database)
    except (MappingError, DataError) as e:
        raise AssertionError("The mapping did not run:\n" + str(e)) from None
    except Exception as e:
        raise AssertionError(f"The mapping file could not be read: {type(e).__name__}: {e}") from None
```

## The question

A shape checks email addresses with a regular expression:

```turtle
sh:property [ sh:path ex:email ; sh:pattern "[a-z]+@[a-z]+\\.[a-z]+" ] .
```

In Turtle, `\\` in a string is one backslash, so the regular expression is `[a-z]+@[a-z]+\.[a-z]+`. One employee has this value:

```turtle
emp:4 ex:email "Call me, or write to bo@example.com!" .
```

Does `emp:4` pass the shape?

```choice
- No: the value contains spaces and other text, so it is not an email address
  : `sh:pattern` uses the same rule as the SPARQL function `regex`: the value passes if the pattern matches any part of it. The text contains `bo@example.com`, which matches.
+ Yes: the pattern matches a part of the value
  : A pattern without `^` and `$` can match anywhere in the text. To require that the whole value matches, write `^[a-z]+@[a-z]+\\.[a-z]+$`.
- No, because `sh:pattern` needs the flag `"i"` to match lower case letters
  : The pattern contains only lower case letters, and so does `bo@example.com`. The flag `"i"` makes the match ignore case, which is not needed here.
```

---

## Constraints on values

The last lesson checked the number of values, their datatype and their class. These constraints check the values themselves:

| Constraint | Meaning |
|---|---|
| `sh:pattern "^P-[0-9]+$"` | each value matches the regular expression. `sh:flags "i"` ignores case. |
| `sh:in ( "lead" "analyst" )` | each value is one of the listed terms |
| `sh:minLength 2`, `sh:maxLength 40` | the text of each value has this length |
| `sh:minInclusive 0`, `sh:maxExclusive 100` | each value is in this range. The comparison uses the datatype. |
| `sh:hasValue ex:Active` | at least one of the values is `ex:Active` |

`sh:in` compares RDF terms exactly. `"lead"`, `"Lead"` and `"lead"@en` are three different terms.

Run the example. Then change `"Lead"` in the data to `"lead"` and run it again.

```turtle file=data.ttl
@prefix ex:      <http://example.com/ns#> .
@prefix project: <http://example.com/project/> .

project:P-1 a ex:Project ; ex:code "P-1" ;  ex:title "Data catalogue" ; ex:leadRole "Lead" .
project:P-2 a ex:Project ; ex:code "p-02" ; ex:title "W" ;              ex:leadRole "lead" .
```

```turtle file=shapes.ttl
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:ProjectShape a sh:NodeShape ;
    sh:targetClass ex:Project ;
    sh:property [ sh:path ex:code ;     sh:pattern "^P-[0-9]+$" ] ;
    sh:property [ sh:path ex:title ;    sh:minLength 2 ] ;
    sh:property [ sh:path ex:leadRole ; sh:in ( "lead" "analyst" "developer" ) ] .
```

```python example
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

---

## Ranges and datatypes

`sh:minInclusive 1000` compares each value with the literal `1000`, which is an `xsd:integer`. A number can be compared with a number of another numeric datatype, such as `xsd:decimal`. A string cannot be compared with a number.

```turtle
ex:SalaryShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [ sh:path ex:salary ; sh:minInclusive 1000 ] .
```

Which of these values pass the shape?

```turtle
emp:1 a ex:Employee ; ex:salary 5200.50 .
emp:2 a ex:Employee ; ex:salary "4100" .
emp:3 a ex:Employee ; ex:salary 900 .
```

```choice
- All three, because all three are numbers
  : `"4100"` is a string, not a number. SHACL does not convert it. A string cannot be compared with `1000`, and a value that cannot be compared fails the constraint.
+ Only `emp:1`
  : `5200.50` is an `xsd:decimal` and is at least 1000. `"4100"` is a string, which cannot be compared with a number, so it fails. `900` is less than 1000.
- `emp:1` and `emp:2`
  : `"4100"` looks like a number, but it is a string literal. SHACL compares RDF literals by their datatype, not by their text.
- `emp:1` and `emp:3`, because `sh:minInclusive` only checks decimals
  : `sh:minInclusive` compares numbers of any numeric datatype. `900` is less than `1000`, so it fails.
```

This often happens with data from R2RML: a `TEXT` column gives strings, and every range check on them fails. The last steps of this lesson show the same problem with dates.

---

## Comparing two properties

Some constraints compare the values of the focus node for two properties:

| Constraint in the property shape of `ex:start` | Meaning |
|---|---|
| `sh:lessThan ex:end` | each `ex:start` value is less than each `ex:end` value |
| `sh:lessThanOrEquals ex:end` | less than or equal |
| `sh:equals ex:other` | the two sets of values are the same |
| `sh:disjoint ex:other` | the two sets have no value in common |

Add a constraint so that a project's `ex:start` is before its `ex:end`. In the data, `P-2` ends before it starts.

```turtle file=data.ttl
@prefix ex:      <http://example.com/ns#> .
@prefix project: <http://example.com/project/> .
@prefix xsd:     <http://www.w3.org/2001/XMLSchema#> .

project:P-1 a ex:Project ; ex:start "2025-01-06"^^xsd:date ; ex:end "2025-06-30"^^xsd:date .
project:P-2 a ex:Project ; ex:start "2025-09-01"^^xsd:date ; ex:end "2025-03-31"^^xsd:date .
project:P-3 a ex:Project ; ex:start "2026-02-01"^^xsd:date .
```

```turtle exercise file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:ProjectShape a sh:NodeShape ;
    sh:targetClass ex:Project ;
    sh:property [ sh:path ex:start ; sh:minCount 1 ; sh:datatype xsd:date ] .
```

```python run
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```python tests
def test_less_than():
    "P-2 fails, P-1 and P-3 pass"
    conforms, rows = check()
    expected = [("project:P-2", "ex:start", "sh:LessThanConstraintComponent")]
    assert rows == expected, f"The results are {rows or 'none'}. Expected {expected}. Add sh:lessThan ex:end to the property shape of ex:start."
```

```hint
P-3 has no end date. With `sh:lessThan`, a node with no `ex:end` value has no pair to compare, so it passes.
```

```turtle solution
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:ProjectShape a sh:NodeShape ;
    sh:targetClass ex:Project ;
    sh:property [ sh:path ex:start ; sh:minCount 1 ; sh:datatype xsd:date ; sh:lessThan ex:end ] .
```

---

## Shapes for values: sh:node and sh:or

`sh:node ex:AddressShape` requires that each value conforms to another shape. The value does not need an `rdf:type`. This is the difference from `sh:class`, which checks only the type.

`sh:or` takes a list of shapes. Each value must conform to at least one of them. `sh:and`, `sh:xone` (exactly one) and `sh:not` work in the same way.

```turtle file=data.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix dept: <http://example.com/dept/> .

dept:10 a ex:Department ; ex:name "Research"@en ; ex:address [ ex:street "Gate 1" ; ex:postcode "0150" ] .
dept:20 a ex:Department ; ex:name "Sales" ;       ex:address [ ex:street "Vei 2" ] .
dept:30 a ex:Department ; ex:name 30 .
```

```turtle file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:AddressShape a sh:NodeShape ;
    sh:property [ sh:path ex:street ;   sh:minCount 1 ] ;
    sh:property [ sh:path ex:postcode ; sh:minCount 1 ; sh:pattern "^[0-9]{4}$" ] .

ex:DepartmentShape a sh:NodeShape ;
    sh:targetClass ex:Department ;
    sh:property [
        sh:path ex:name ;
        sh:or ( [ sh:datatype xsd:string ] [ sh:datatype rdf:langString ] )
    ] ;
    sh:property [ sh:path ex:address ; sh:node ex:AddressShape ] .
```

```python example
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

`ex:AddressShape` has no target. It is used only through `sh:node`. The result for `dept:20` names `ex:address` and `sh:Node`. The report does not list the missing postcode as a separate result: the details are in `sh:detail` in the report graph, if the processor gives them.

Why does `dept:30` fail?

```choice
- It has no address
  : The address shape has no `sh:minCount`, so a department with no address passes it.
+ Its name `30` is an integer, which matches neither shape in the `sh:or` list
  : The value `30` is an `xsd:integer`. It is not an `xsd:string` and not an `rdf:langString`, so it conforms to no shape in the list.
- `sh:or` requires the value to match both shapes
  : `sh:or` requires at least one. `sh:and` requires all of them.
```

---

## Closed shapes

`sh:closed true` allows only the properties that the shape's property shapes name. Every other property of the focus node is a violation. `sh:ignoredProperties` lists properties that are also allowed.

```turtle file=data.ttl
@prefix ex:  <http://example.com/ns#> .
@prefix emp: <http://example.com/emp/> .

emp:1 a ex:Employee ; ex:name "Ada Lovelace" ; ex:email "ada@example.com" .
emp:2 a ex:Employee ; ex:name "Bo Ek" ; ex:emial "bo@example.com" .
```

```turtle exercise file=shapes.ttl
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:closed true ;
    sh:property [ sh:path ex:name ;  sh:maxCount 1 ] ;
    sh:property [ sh:path ex:email ; sh:maxCount 1 ] .
```

```python run
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```python tests
def test_closed():
    "only the misspelled property ex:emial is reported"
    conforms, rows = check()
    expected = [("emp:2", "ex:emial", "sh:ClosedConstraintComponent")]
    assert rows == expected, f"The results are {rows or 'none'}. Expected {expected}. The type triple (rdf:type) is also a property of the node. Add sh:ignoredProperties ( rdf:type )."
```

```hint
Run it. Every employee fails for `rdf:type`, because `a ex:Employee` is the triple `emp:1 rdf:type ex:Employee`.
```

```hint
Add `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .` and `sh:ignoredProperties ( rdf:type ) ;` to the node shape.
```

```turtle solution
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .

ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:closed true ;
    sh:ignoredProperties ( rdf:type ) ;
    sh:property [ sh:path ex:name ;  sh:maxCount 1 ] ;
    sh:property [ sh:path ex:email ; sh:maxCount 1 ] .
```

A closed shape finds misspelled properties in the data, such as `ex:emial`. The scenario in the last lesson had the opposite mistake: a misspelled path in the shape.

---

## Paths

`sh:path` can be more than one property:

| Path | Turtle | Values |
|---|---|---|
| Inverse | `sh:path [ sh:inversePath ex:worksIn ]` | the subjects `x` of `x ex:worksIn focus` |
| Sequence | `sh:path ( ex:worksIn ex:name )` | the names of the departments of the focus node |
| Alternative | `sh:path [ sh:alternativePath ( ex:email ex:phone ) ]` | the values of either property |

An inverse path checks links that point to the focus node. Write a shape so that every department has at least one employee: at least one node has `ex:worksIn` with the department as its object. In the data, nobody works in `dept:30`.

```turtle file=data.ttl
@prefix ex:   <http://example.com/ns#> .
@prefix emp:  <http://example.com/emp/> .
@prefix dept: <http://example.com/dept/> .

emp:1 ex:worksIn dept:10 .
emp:2 ex:worksIn dept:20 .
emp:3 ex:worksIn dept:10 .

dept:10 a ex:Department .
dept:20 a ex:Department .
dept:30 a ex:Department .
```

```turtle exercise file=shapes.ttl
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:DepartmentShape a sh:NodeShape ;
    sh:targetClass ex:Department ;
    sh:property [ sh:path ex:worksIn ; sh:minCount 1 ] .
```

```python run
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```python tests
def test_inverse():
    "only dept:30 is reported, for the inverse of ex:worksIn"
    conforms, rows = check()
    expected = [("dept:30", "^ex:worksIn", "sh:MinCountConstraintComponent")]
    assert rows == expected, f"The results are {rows or 'none'}. Expected {expected}. Departments have no ex:worksIn values: the employees do. Use sh:path [ sh:inversePath ex:worksIn ]."
```

```hint
`ex:worksIn` goes from an employee to a department. From the department, you follow it backwards.
```

```turtle solution
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.com/ns#> .

ex:DepartmentShape a sh:NodeShape ;
    sh:targetClass ex:Department ;
    sh:property [ sh:path [ sh:inversePath ex:worksIn ] ; sh:minCount 1 ] .
```

---

## SPARQL constraints

Some rules need values from other nodes, for example: an employee's salary is not higher than their manager's salary. `sh:sparql` gives a SPARQL `SELECT` query. In the query, `$this` is the focus node. Each row that the query returns is one result in the report. So the query must select the rows that break the rule.

```turtle file=data.ttl
@prefix ex:  <http://example.com/ns#> .
@prefix emp: <http://example.com/emp/> .

emp:1 a ex:Employee ; ex:salary 5200.50 .
emp:2 a ex:Employee ; ex:salary 4100.00 ; ex:reportsTo emp:1 .
emp:3 a ex:Employee ; ex:salary 5300.00 ; ex:reportsTo emp:1 .
```

```turtle file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .

ex:SalaryRule a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:sparql [
        sh:message "Salary {?value} is higher than the manager's salary {?managerSalary}" ;
        sh:select """
            PREFIX ex: <http://example.com/ns#>
            SELECT $this ?value ?managerSalary
            WHERE {
                $this ex:salary ?value ;
                      ex:reportsTo/ex:salary ?managerSalary .
                FILTER (?value > ?managerSalary)
            }
        """
    ] .
```

```python example
conforms, report, text = validate(Graph().parse("data.ttl"), shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

`{?value}` in `sh:message` is replaced with the value of `?value` in the row. The path is `-`, because a SPARQL constraint at the level of the node shape has no path.

You change `FILTER (?value > ?managerSalary)` to `FILTER (?value <= ?managerSalary)`. What does the report show?

```choice
- The same result for `emp:3`
  : Each row of the query is a result. With `<=`, the query returns the employees whose salary is correct.
+ A result for `emp:2`, whose salary is correct, and none for `emp:3`
  : A SPARQL constraint reports the rows that the query returns. The query must select the problems, not the correct data.
- No results, because the filter is now always true
  : The filter is true for `emp:2` (4100.00 ≤ 5200.50), so `emp:2` is returned and reported.
```

---

## Validating the output of an R2RML mapping

The two parts of this course fit together: R2RML makes RDF from tables, and SHACL checks that RDF before other systems use it.

```mermaid
flowchart LR
    DB[("company.sql")] --> M["R2RML processor<br/>mapping.ttl"]
    M --> G["RDF graph"]
    G --> V["SHACL processor<br/>shapes.ttl"]
    V --> R["validation report"]
```

Run the mapping, then validate its output:

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:Employee ] ;
    rr:predicateObjectMap [ rr:predicate ex:hired ;  rr:objectMap [ rr:column "hired" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:salary ; rr:objectMap [ rr:column "salary" ] ] .
```

```turtle file=shapes.ttl
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [ sh:path ex:hired ;  sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:date ] ;
    sh:property [ sh:path ex:salary ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:decimal ; sh:minInclusive 1000 ] .
```

```python example
g = materialize("mapping.ttl", "company.sql")
conforms, report, text = validate(g, shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

---

## A scenario: every hire date fails

You run the pipeline from the last step. Every employee fails `sh:datatype xsd:date` for `ex:hired`. The values in the RDF are `"2019-03-01"`, `"2021-11-15"` and `"2020-01-07"`. The `employee` table declares `hired TEXT`. Another team uses the RDF and needs dates.

What should you change?

```choice
- The shape: use `sh:datatype xsd:string`, so that the data conforms
  : The data would conform, but the other team needs dates. A shape describes what the users of the data need. Changing it so that the report is empty hides the problem.
+ The mapping: add `rr:datatype xsd:date` to the `hired` object map
  : The values are valid dates, stored as text. R2RML gives a `TEXT` column plain strings, so the mapping must set the datatype. Then the report shows a result only for a value that is not a valid date, which is a real data problem.
- The database: change the column type, and ask the database team to reload all data
  : This would work, but it is a larger change in another system. The mapping can set the datatype now. You could still ask for the column type to change later.
- Remove the shape for `ex:hired`, because the database is already checked
  : The database does not check that `TEXT` values are dates. Without the shape, a value such as `2021-13-45` would reach the other team.
```

In a pipeline, a result has one of three causes: the data is wrong, the mapping is wrong, or the shape is wrong. Read the values in the report before you decide. If every row fails in the same way, the mapping or the shape is the likely cause. If a few rows fail, the data is the likely cause.

---

## Fix the mapping

Change the mapping so that its output conforms to the shapes. The shapes are fixed: they describe what the other team needs. Do not change the database.

```turtle exercise file=mapping.ttl
@prefix rr:  <http://www.w3.org/ns/r2rml#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:Employee ] ;
    rr:predicateObjectMap [ rr:predicate ex:hired ;  rr:objectMap [ rr:column "hired" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:salary ; rr:objectMap [ rr:column "salary" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:email ;  rr:objectMap [ rr:template "mailto:{email}" ] ] .
```

```turtle file=shapes.ttl readonly
@prefix sh:  <http://www.w3.org/ns/shacl#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:EmployeeShape a sh:NodeShape ;
    sh:targetClass ex:Employee ;
    sh:property [ sh:path ex:hired ;  sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:date ] ;
    sh:property [ sh:path ex:salary ; sh:minCount 1 ; sh:maxCount 1 ; sh:datatype xsd:decimal ] ;
    sh:property [ sh:path ex:email ;  sh:maxCount 1 ; sh:datatype xsd:string ; sh:pattern "^[^@ ]+@[^@ ]+$" ] .
```

```python run
g = materialize("mapping.ttl", "company.sql")
show(g)
conforms, report, text = validate(g, shacl_graph=Graph().parse("shapes.ttl"))
show_results(report)
```

```python tests
def _rows():
    return check(run_mapping())[1]

def test_hired():
    "ex:hired values are xsd:date"
    found = [r for r in _rows() if r[1] == "ex:hired"]
    assert not found, f"ex:hired results: {found}. Add rr:datatype xsd:date to the hired object map."

def test_salary():
    "ex:salary values are xsd:decimal"
    found = [r for r in _rows() if r[1] == "ex:salary"]
    assert not found, f"ex:salary results: {found}. The natural datatype of the DECIMAL column is xsd:decimal, so check the other results first."

def test_email():
    "ex:email values are strings with one @"
    found = [r for r in _rows() if r[1] == "ex:email"]
    assert not found, f"ex:email results: {found}. The shape requires a string. A template gives an IRI: use rr:column \"email\" to get a literal."

def test_conforms():
    "the output conforms"
    conforms, rows = check(run_mapping())
    assert conforms, f"The report has {len(rows)} results: {rows}."
    g = run_mapping()
    assert len(set(g.subjects(RDF.type, EX.Employee))) == 3, "The output must still contain the three employees."
```

```hint
Run it and read which paths fail. There are two problems in the mapping. The salary is not one of them.
```

```hint
Add `; rr:datatype xsd:date` to the `hired` object map. For `ex:email`, use `rr:column "email"` instead of the `mailto:` template.
```

```turtle solution
@prefix rr:  <http://www.w3.org/ns/r2rml#> .
@prefix ex:  <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:Employee ] ;
    rr:predicateObjectMap [ rr:predicate ex:hired ;  rr:objectMap [ rr:column "hired" ; rr:datatype xsd:date ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:salary ; rr:objectMap [ rr:column "salary" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:email ;  rr:objectMap [ rr:column "email" ] ] .
```

---

## Recap

| Check | SHACL |
|---|---|
| Text format | `sh:pattern "^...$"`, with `^` and `$` for the whole value. `sh:flags "i"` ignores case. |
| Allowed values | `sh:in ( "lead" "analyst" )`. Terms must match exactly. |
| Length and range | `sh:minLength`, `sh:maxLength`, `sh:minInclusive`, `sh:maxExclusive`. Strings and numbers cannot be compared. |
| Two properties | `sh:lessThan ex:end` (see the table in that step for the others) |
| Each value conforms to a shape | `sh:node ex:Shape` |
| One of several shapes | `sh:or ( [ ... ] [ ... ] )` |
| No other properties | `sh:closed true ; sh:ignoredProperties ( rdf:type )` |
| Links to the focus node | `sh:path [ sh:inversePath ex:p ]` |
| Rules that need other nodes | `sh:sparql [ sh:select "...$this..." ]`. The query selects the problems. |

- Validate the output of a mapping with shapes that describe what the users of the data need.
- When the report has results, decide whether the data, the mapping or the shape is wrong. Do not change a shape only to make the report empty.

The next lesson is the capstone. It uses both parts of the course.
