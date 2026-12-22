---
title: Datatypes, joins and SQL views in R2RML
description: Natural datatypes, rr:datatype and rr:language, IRIs from columns, rr:parentTriplesMap and join conditions, links within one table, SQL queries as logical tables, and link tables.
packages: wheels/pyparsing-3.3.2-py3-none-any.whl, wheels/rdflib-7.6.0-py3-none-any.whl
files: r2rml.py, company.sql
---

```python setup
import os, sys
if os.getcwd() not in sys.path:
    sys.path.insert(0, os.getcwd())
from r2rml import materialize, show, show_mapping, show_table, MappingError, DataError
from rdflib import Graph, URIRef, Literal, Namespace
from rdflib.namespace import RDF, XSD

EX = Namespace("http://example.com/ns#")
EMP = Namespace("http://example.com/emp/")
DEPT = Namespace("http://example.com/dept/")
PROJ = Namespace("http://example.com/project/")

def run_mapping(mapping="mapping.ttl", database="company.sql"):
    # Used by the checks: run the mapping, and turn a mapping error into a failed check.
    try:
        return materialize(mapping, database)
    except (MappingError, DataError) as e:
        raise AssertionError("The mapping did not run:\n" + str(e)) from None
    except Exception as e:
        raise AssertionError(f"The mapping file could not be read: {type(e).__name__}: {e}") from None

def pairs(g, p):
    # (subject, object) pairs for one predicate, as sorted text.
    return sorted((str(s).rsplit("/", 1)[-1], str(o).rsplit("/", 1)[-1]) for s, o in g.subject_objects(p))
```

## The question

The `employee` table has these column types:

```sql
emp_id     INTEGER PRIMARY KEY,
hired      TEXT,             -- a date, stored as text: '2019-03-01'
salary     DECIMAL(10, 2),
```

A mapping uses `rr:column "emp_id"`, `rr:column "hired"` and `rr:column "salary"`, with no other options. Which datatypes do the three literals get?

```choice
- None. `rr:column` always gives a plain string
  : R2RML uses the SQL type of the column. A column declared `INTEGER` gives `xsd:integer` literals. Only text columns give plain strings.
+ `xsd:integer`, a plain string, and `xsd:decimal`
  : The processor uses the declared SQL type. `hired` is declared `TEXT`, so its values are plain strings, even though they look like dates.
- `xsd:integer`, `xsd:date` and `xsd:decimal`
  : The processor does not look at the text of a value to guess its type. `hired` is declared `TEXT`, so `'2019-03-01'` gives a plain string.
```

---

## Natural datatypes

R2RML calls the literal that a column gives without `rr:datatype` its *natural RDF literal*. Its datatype comes from the SQL type of the column:

| SQL type | RDF datatype |
|---|---|
| `INTEGER`, `SMALLINT`, `BIGINT` | `xsd:integer` |
| `DECIMAL`, `NUMERIC` | `xsd:decimal` |
| `REAL`, `FLOAT`, `DOUBLE PRECISION` | `xsd:double` |
| `BOOLEAN` | `xsd:boolean` |
| `DATE` | `xsd:date` |
| `TIMESTAMP` | `xsd:dateTime` |
| `CHAR`, `VARCHAR`, `TEXT` | plain string (`xsd:string`) |

Run the mapping to see the datatypes:

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ] ;
    rr:predicateObjectMap [ rr:predicate ex:id ;     rr:objectMap [ rr:column "emp_id" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:hired ;  rr:objectMap [ rr:column "hired" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:salary ; rr:objectMap [ rr:column "salary" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:active ; rr:objectMap [ rr:column "active" ] ] .
```

```python example
show(materialize("mapping.ttl", "company.sql"))
```

In Turtle, `1` is short for `"1"^^xsd:integer`, `5200.5` is short for `"5200.5"^^xsd:decimal` and `true` is short for `"true"^^xsd:boolean`. The column `active` is `BOOLEAN`. SQLite stores it as `1` or `0`, and the processor writes `true` or `false`.

---

## Setting the datatype

`rr:datatype` sets the datatype of the literal. It replaces the natural datatype. The processor does not convert the value: it uses the text of the value as the lexical form, so the text must be valid for the datatype.

```turtle
rr:objectMap [ rr:column "hired" ; rr:datatype xsd:date ]
```

Change the mapping so that `ex:hired` is an `xsd:date` literal. Then make `ex:id` an `xsd:string` literal, because the identifiers are codes, not numbers that you add up.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ] ;
    rr:predicateObjectMap [ rr:predicate ex:id ;    rr:objectMap [ rr:column "emp_id" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:hired ; rr:objectMap [ rr:column "hired" ] ] .
```

```python run
show(materialize("mapping.ttl", "company.sql"))
```

```python tests
def test_hired_date():
    "ex:hired is an xsd:date literal"
    g = run_mapping()
    o = g.value(EMP["1"], EX.hired)
    assert o is not None, "There is no ex:hired for emp/1."
    assert o.datatype == XSD.date, f"The ex:hired of emp/1 is {o.n3(g.namespace_manager)}. Its datatype must be xsd:date. Add rr:datatype xsd:date to its object map."
    assert str(o) == "2019-03-01", f"The value is {str(o)!r}. Expected '2019-03-01'."

def test_id_string():
    "ex:id is an xsd:string literal"
    g = run_mapping()
    o = g.value(EMP["1"], EX.id)
    assert o is not None, "There is no ex:id for emp/1."
    assert o.datatype == XSD.string, f"The ex:id of emp/1 is {o.n3(g.namespace_manager)}. The natural datatype of an INTEGER column is xsd:integer. Add rr:datatype xsd:string."
    assert str(o) == "1", f"The value is {str(o)!r}. Expected '1'."
```

```hint
`rr:datatype` goes inside `rr:objectMap [ ... ]`, after the column, separated by `;`.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ] ;
    rr:predicateObjectMap [ rr:predicate ex:id ;    rr:objectMap [ rr:column "emp_id" ; rr:datatype xsd:string ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:hired ; rr:objectMap [ rr:column "hired" ; rr:datatype xsd:date ] ] .
```

---

## Values that do not match the datatype

The processor does not change a value to match `rr:datatype`. If the text is not valid for the datatype, the R2RML specification calls this a *data error*. This processor stops and reports it.

A mapping has `rr:objectMap [ rr:column "salary" ; rr:datatype xsd:integer ]`. Ada's salary is `5200.5`. What happens?

```choice
- The processor rounds the value to `5200`
  : The processor does not convert values. It uses the text `5200.5` as an `xsd:integer`, which is not valid.
+ A data error: `5200.5` is not a valid `xsd:integer`
  : `xsd:integer` allows only whole numbers. Use `xsd:decimal`, or change the value in SQL, for example with `CAST(salary AS INTEGER)` in an SQL query. A later step shows SQL queries.
- The literal `"5200.5"^^xsd:integer`, with no error
  : Some processors do create this literal, which is not valid. This processor, like the specification, treats it as an error. An invalid literal can give wrong results later, for example in a SPARQL comparison.
```

Different processors handle datatypes differently. For example, morph-kgc 2.11 with SQLite gave plain strings for all the columns in the previous step: it did not use the natural datatypes. If a datatype matters, write `rr:datatype` in the mapping. Then every processor gives the same result.

---

## Language tags

`rr:language` gives a literal with a language tag, for example `"Research"@en`. An object map can have `rr:language` or `rr:datatype`, but not both, because an RDF literal with a language tag has the datatype `rdf:langString`.

Add a predicate-object map that gives each department an `ex:name` from the column `name`, with the language tag `en`.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#DepartmentMap>
    rr:logicalTable [ rr:tableName "department" ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{dept_id}" ; rr:class ex:Department ] .
```

```python run
show(materialize("mapping.ttl", "company.sql"))
```

```python tests
def test_name_en():
    "every department has an ex:name with the language tag en"
    g = run_mapping()
    names = {str(s).rsplit("/", 1)[-1]: o for s, o in g.subject_objects(EX.name)}
    assert set(names) == {"10", "20", "30"}, f"These departments have ex:name: {sorted(names) or 'none'}. Expected 10, 20 and 30."
    o = names["10"]
    assert o.language == "en", f"The ex:name of dept/10 is {o.n3()}. Add rr:language \"en\" to its object map."
    assert str(o) == "Research", f"The ex:name of dept/10 is {str(o)!r}. Expected 'Research'."
```

```hint
The new block is `rr:predicateObjectMap [ rr:predicate ex:name ; rr:objectMap [ ... ] ]`. Change `.` at the end of the subject map line to `;`.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#DepartmentMap>
    rr:logicalTable [ rr:tableName "department" ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{dept_id}" ; rr:class ex:Department ] ;
    rr:predicateObjectMap [
        rr:predicate ex:name ;
        rr:objectMap [ rr:column "name" ; rr:language "en" ]
    ] .
```

---

## IRIs from a column

The column `homepage` contains complete IRIs, such as `https://ada.example.com/`. `rr:column` gives a literal by default. `rr:termType rr:IRI` gives an IRI instead:

```turtle
rr:objectMap [ rr:column "homepage" ; rr:termType rr:IRI ]
```

With `rr:column`, the processor uses the value as it is. It does not percent-encode it. So the column must contain valid IRIs. If a value is not a complete IRI, for example `ada`, the processor puts the base IRI in front of it.

| `rr:termType` | Allowed in | Default for |
|---|---|---|
| `rr:IRI` | subject, predicate, object maps | templates, constants that are IRIs, and all subject maps |
| `rr:Literal` | object maps | `rr:column`, and maps with `rr:datatype` or `rr:language` |
| `rr:BlankNode` | subject and object maps | never |

A subject map has `rr:column "email"` and no term type. What does the row for Ada give as its subject?

```choice
- The literal `"ada@example.com"`
  : A subject cannot be a literal. The default term type of a subject map is `rr:IRI`, also for `rr:column`.
+ An IRI: the base IRI followed by `ada@example.com`, with no percent-encoding
  : The value `ada@example.com` is not a complete IRI, because it has no scheme such as `mailto:`. So the processor puts the base IRI in front. Values from `rr:column` are not percent-encoded.
- An error, because a subject map cannot use `rr:column`
  : A subject map can use `rr:column`, `rr:template` or `rr:constant`. `rr:column` is useful when a table already stores IRIs.
```

---

## Links between tables

The `employee` table has a column `dept_id` that refers to `department`. In RDF, the link is a triple whose object is the IRI of the department.

If the department IRI is made from `dept_id`, the employee map can make the same IRI with a template, as in lesson 1:

```turtle
rr:objectMap [ rr:template "http://example.com/dept/{dept_id}" ]
```

But the IRI of a department is often made from columns that the `employee` table does not have. Suppose the department IRI uses the department name: `http://example.com/dept/Research`. The `employee` table has no `name` column for the department. Then the mapping needs a join with the `department` table. R2RML calls this a *referencing object map*:

```turtle
rr:objectMap [
    rr:parentTriplesMap <#DepartmentMap> ;
    rr:joinCondition [ rr:child "dept_id" ; rr:parent "dept_id" ]
]
```

- `rr:parentTriplesMap` names the triples map whose subjects are the objects of the new triples.
- `rr:child` is a column of the logical table of the map that contains the object map.
- `rr:parent` is a column of the logical table of the parent triples map.

For each pair of rows where the child value equals the parent value, the processor creates one triple. Rows with NULL in a join column give no triple.

`show_mapping` shows both tables of a join. The matching values are green. `first="EmployeeMap"` selects the triples map to show first.

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#DepartmentMap>
    rr:logicalTable [ rr:tableName "department" ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{name}" ] .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ] ;
    rr:predicateObjectMap [
        rr:predicate ex:department ;
        rr:objectMap [
            rr:parentTriplesMap <#DepartmentMap> ;
            rr:joinCondition [ rr:child "dept_id" ; rr:parent "dept_id" ]
        ]
    ] .
```

```python example
show_mapping("mapping.ttl", "company.sql", first="EmployeeMap")
```

Choose each employee. For Ada, the processor finds the `department` row with `dept_id` 10. Its `name` is `Research`, so the object is `<http://example.com/dept/Research>`.

---

## Write a join

The department IRIs use the name. Add a predicate-object map `ex:worksIn` to `<#EmployeeMap>` that joins to `<#DepartmentMap>`.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#DepartmentMap>
    rr:logicalTable [ rr:tableName "department" ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{name}" ; rr:class ex:Department ] .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:Employee ] ;
    rr:predicateObjectMap [
        rr:predicate ex:worksIn ;
        rr:objectMap [ rr:template "http://example.com/dept/{dept_id}" ]
    ] .
```

```python run
show(materialize("mapping.ttl", "company.sql"))
```

```python tests
def test_works_in():
    "ex:worksIn links each employee to the department IRI made from its name"
    g = run_mapping()
    found = pairs(g, EX.worksIn)
    expected = [("1", "Research"), ("2", "Sales"), ("3", "Research")]
    assert found == expected, f"The ex:worksIn links (employee, department) are {found}. Expected {expected}. The object must come from the subject map of <#DepartmentMap>: use rr:parentTriplesMap with a join condition on dept_id."

def test_departments_typed():
    "the objects of ex:worksIn are departments in the graph"
    g = run_mapping()
    for o in g.objects(None, EX.worksIn):
        assert (o, RDF.type, EX.Department) in g, f"<{o}> is an object of ex:worksIn, but it is not an ex:Department in the graph. Its IRI does not match the department IRIs."
```

```hint
Replace the template in the `ex:worksIn` object map with `rr:parentTriplesMap` and `rr:joinCondition`.
```

```hint
`rr:objectMap [ rr:parentTriplesMap <#DepartmentMap> ; rr:joinCondition [ rr:child "dept_id" ; rr:parent "dept_id" ] ]`
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#DepartmentMap>
    rr:logicalTable [ rr:tableName "department" ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{name}" ; rr:class ex:Department ] .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:Employee ] ;
    rr:predicateObjectMap [
        rr:predicate ex:worksIn ;
        rr:objectMap [
            rr:parentTriplesMap <#DepartmentMap> ;
            rr:joinCondition [ rr:child "dept_id" ; rr:parent "dept_id" ]
        ]
    ] .
```

---

## A scenario: Bo has no department

A colleague maps employees with a join to departments, as in the last step. The output has `ex:worksIn` for Ada and Åsa, but not for Bo. There is no error message. Bo's row has `dept_id` 20, which is Sales.

This is their department map:

```turtle
<#DepartmentMap>
    rr:logicalTable [ rr:sqlQuery """
        SELECT dept_id, name FROM department WHERE city IS NOT NULL
    """ ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{name}" ; rr:class ex:Department ] .
```

What is the cause?

```choice
- Bo's `dept_id` is NULL
  : Bo's `dept_id` is 20, not NULL. A NULL in a join column would also give no link, so it is a good first thing to check.
+ The parent view has no row for Sales, because Sales has no city
  : A join creates a triple only for a pair of rows that match. The `WHERE city IS NOT NULL` removes Sales from the parent logical table, so Bo's row matches no parent row. The processor reports no error for a child row with no match.
- `rr:child` and `rr:parent` must name columns with different names
  : The two columns can have the same name. Each name is looked up in its own logical table.
- A join cannot use a parent map whose logical table is an SQL query
  : The parent logical table can be a table or a view.
```

A join gives no triple, and no error, when a child row has no matching parent row. To find such rows, count the links: the number of `ex:worksIn` triples must equal the number of employees with a `dept_id`. The next lessons show how SHACL can check this.

---

## Links within one table

`manager_id` refers to another row of the same `employee` table. The parent triples map can be the same triples map:

```turtle
rr:objectMap [
    rr:parentTriplesMap <#EmployeeMap> ;
    rr:joinCondition [ rr:child "manager_id" ; rr:parent "emp_id" ]
]
```

The child row is the employee. The parent row is the manager, whose `emp_id` equals the child's `manager_id`.

The mapping below has `ex:reportsTo`, but its links are wrong. Bo and Åsa report to Ada. Ada has no manager. Press **Run**, then **Next**, to see which rows match. Then fix the join condition.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:Employee ] ;
    rr:predicateObjectMap [
        rr:predicate ex:reportsTo ;
        rr:objectMap [
            rr:parentTriplesMap <#EmployeeMap> ;
            rr:joinCondition [ rr:child "emp_id" ; rr:parent "manager_id" ]
        ]
    ] .
```

```python run
show_mapping("mapping.ttl", "company.sql")
```

```python tests
def test_reports_to():
    "Bo and Åsa report to Ada"
    g = run_mapping()
    found = pairs(g, EX.reportsTo)
    expected = [("2", "1"), ("3", "1")]
    assert found == expected, f"The ex:reportsTo links (employee, manager) are {found}. Expected {expected}. rr:child is the column of the employee row (manager_id). rr:parent is the column of the manager row (emp_id)."
```

```hint
Run the starter. Ada reports to Bo and to Åsa, which is the wrong direction.
```

```hint
Swap the two column names: `rr:child "manager_id" ; rr:parent "emp_id"`.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:Employee ] ;
    rr:predicateObjectMap [
        rr:predicate ex:reportsTo ;
        rr:objectMap [
            rr:parentTriplesMap <#EmployeeMap> ;
            rr:joinCondition [ rr:child "manager_id" ; rr:parent "emp_id" ]
        ]
    ] .
```

---

## SQL queries as logical tables

A logical table can be an SQL query instead of a table name. R2RML calls this an *R2RML view*:

```turtle
rr:logicalTable [ rr:sqlQuery """
    SELECT emp_id, first_name || ' ' || last_name AS full_name
    FROM employee
    WHERE active = 1
""" ] ;
```

The columns of the view are the columns of the query result, with the names that the query gives them. Use a view to:

- select some rows, with `WHERE`
- compute a value, for example a full name or a converted value
- join tables in SQL

Each computed column needs a name, given with `AS`. The query must not return two columns with the same name.

Run this mapping. It maps only active employees.

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#ActiveMap>
    rr:logicalTable [ rr:sqlQuery """
        SELECT emp_id, first_name || ' ' || last_name AS full_name, salary * 12 AS yearly
        FROM employee
        WHERE active = 1
    """ ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:CurrentEmployee ] ;
    rr:predicateObjectMap [ rr:predicate ex:fullName ;     rr:objectMap [ rr:column "full_name" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:yearlySalary ; rr:objectMap [ rr:column "yearly" ] ] .
```

```python example
show(materialize("mapping.ttl", "company.sql"))
```

Look at `ex:yearlySalary`. Ada's value is an `xsd:double` (`6.2406e+04`), and Bo's value is an `xsd:integer` (`49200`). A computed column has no declared SQL type, so the processor uses the type of each value that SQLite returns. SQLite stored Bo's salary `4100.00` as the whole number 4100, so `4100 * 12` is a whole number. Use `rr:datatype` when you compute a value and the datatype matters. Add `rr:datatype xsd:decimal` to the `yearly` object map and run it again.

---

## Column names in a view

A colleague writes this view, to get each employee with the name of their department:

```sql
SELECT e.*, d.*
FROM employee e JOIN department d ON e.dept_id = d.dept_id
```

The processor stops with an error. Why?

```choice
- R2RML does not allow joins in `rr:sqlQuery`
  : A view can use any SQL `SELECT` that the database supports, including joins.
+ The result has two columns named `dept_id`, one from each table
  : `e.*` and `d.*` both contain `dept_id`. R2RML requires different names for all columns of a view. List the columns you need, and rename with `AS`, for example `d.name AS dept_name`.
- The column names in the result are `e.emp_id` and `d.name`, so `rr:column "emp_id"` does not match
  : The table alias is not part of the column name in the result. The column is named `emp_id`.
```

---

## Write a view

Write a mapping for active employees only. Each active employee gets `rdf:type ex:CurrentEmployee` and `ex:deptName`, a literal with the name of their department. Use one SQL query that joins `employee` and `department`.

The starter query has two mistakes.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#CurrentMap>
    rr:logicalTable [ rr:sqlQuery """
        SELECT e.emp_id, e.dept_id, d.dept_id, d.name
        FROM employee e JOIN department d ON e.dept_id = d.dept_id
    """ ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:CurrentEmployee ] ;
    rr:predicateObjectMap [ rr:predicate ex:deptName ; rr:objectMap [ rr:column "dept_name" ] ] .
```

```python run
show(materialize("mapping.ttl", "company.sql"))
```

```python tests
def test_runs_and_names():
    "ex:deptName gives the department name"
    g = run_mapping()
    found = pairs(g, EX.deptName)
    assert ("1", "Research") in found, f"The ex:deptName pairs are {found}. Expected emp 1 to have 'Research'. Name the column with AS dept_name."

def test_only_active():
    "only active employees (Ada and Bo) are mapped"
    g = run_mapping()
    current = sorted(str(s).rsplit("/", 1)[-1] for s in g.subjects(RDF.type, EX.CurrentEmployee))
    assert current == ["1", "2"], f"The current employees are {current}. Expected ['1', '2']. Åsa has active = 0. Add WHERE e.active = 1."
```

```hint
Run it first. The error message names the column that appears twice.
```

```hint
Select only the columns that the mapping uses: `SELECT e.emp_id, d.name AS dept_name ... WHERE e.active = 1`.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#CurrentMap>
    rr:logicalTable [ rr:sqlQuery """
        SELECT e.emp_id, d.name AS dept_name
        FROM employee e JOIN department d ON e.dept_id = d.dept_id
        WHERE e.active = 1
    """ ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:CurrentEmployee ] ;
    rr:predicateObjectMap [ rr:predicate ex:deptName ; rr:objectMap [ rr:column "dept_name" ] ] .
```

---

## Link tables

The table `assignment` links employees to projects. An employee can work on many projects, and a project can have many employees:

```python example
show_table("company.sql", "SELECT * FROM assignment")
```

Ada (`emp_id` 1) works on two projects. A link table needs no join in R2RML. Write a triples map for `assignment` itself. Its subject template makes the employee IRI, and its object template makes the project IRI. Both IRIs are the same as the IRIs that the employee map and a project map make.

Puzzle: complete the mapping. Requirements:

1. `ex:worksOn` links each employee to each of their projects. The project IRI is `http://example.com/project/` followed by `proj_id`.
2. Each project has `rdf:type ex:Project` and an `ex:title`.
3. Each assignment row is also a resource of type `ex:Assignment`, with IRI `http://example.com/assignment/{emp_id}-{proj_id}`. It has `ex:employee` (the employee IRI), `ex:project` (the project IRI) and `ex:role` (a literal).

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#ProjectMap>
    rr:logicalTable [ rr:tableName "project" ] ;
    rr:subjectMap [ rr:template "http://example.com/project/{proj_id}" ; rr:class ex:Project ] ;
    rr:predicateObjectMap [ rr:predicate ex:title ; rr:objectMap [ rr:column "title" ] ] .

<#WorksOnMap>
    rr:logicalTable [ rr:tableName "assignment" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ] ;
    rr:predicateObjectMap [
        rr:predicate ex:worksOn ;
        rr:objectMap [ rr:column "proj_id" ]
    ] .

<#AssignmentMap>
    rr:logicalTable [ rr:tableName "assignment" ] ;
    rr:subjectMap [ rr:template "http://example.com/assignment/{emp_id}" ; rr:class ex:Assignment ] ;
    rr:predicateObjectMap [ rr:predicate ex:employee ; rr:objectMap [ rr:template "http://example.com/emp/{emp_id}" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:project ;  rr:objectMap [ rr:template "http://example.com/project/{proj_id}" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:role ;     rr:objectMap [ rr:column "role" ] ] .
```

```python run
show(materialize("mapping.ttl", "company.sql"))
```

```python tests
def test_works_on():
    "1. ex:worksOn links employees to project IRIs"
    g = run_mapping()
    found = pairs(g, EX.worksOn)
    expected = [("1", "P-1"), ("1", "P-2"), ("2", "P-2"), ("3", "P-1")]
    assert found == expected, f"The ex:worksOn pairs are {found}. Expected {expected}."
    for o in g.objects(None, EX.worksOn):
        assert isinstance(o, URIRef) and o.startswith(str(PROJ)), f"The object {o.n3()} is not a project IRI. rr:column gives a literal. Use rr:template \"http://example.com/project/{{proj_id}}\"."

def test_projects():
    "2. each project has a type and a title"
    g = run_mapping()
    assert g.value(PROJ["P-1"], EX.title) == Literal("Data catalogue"), "project/P-1 must have ex:title 'Data catalogue'."
    assert (PROJ["P-2"], RDF.type, EX.Project) in g, "project/P-2 must have rdf:type ex:Project."

def test_assignments():
    "3. each assignment row is its own resource"
    g = run_mapping()
    rows = sorted(str(s).rsplit("/", 1)[-1] for s in g.subjects(RDF.type, EX.Assignment))
    expected = ["1-P-1", "1-P-2", "2-P-2", "3-P-1"]
    assert rows == expected, f"The assignment resources are {rows}. Expected {expected}. The subject template must use both emp_id and proj_id, so that each row has a different IRI."
    a = URIRef("http://example.com/assignment/1-P-1")
    assert g.value(a, EX.role) == Literal("lead"), "assignment/1-P-1 must have ex:role 'lead'."
    assert len(list(g.objects(a, EX.role))) == 1, "assignment/1-P-1 has more than one ex:role."
```

```hint
Requirement 1: the object of `ex:worksOn` must be an IRI. Requirement 3: an employee can work on several projects, so `emp_id` alone does not identify an assignment row. The subject template must use both key columns.
```

```hint
In `<#WorksOnMap>` use `rr:template "http://example.com/project/{proj_id}"`. In `<#AssignmentMap>` use `rr:template "http://example.com/assignment/{emp_id}-{proj_id}"`.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#ProjectMap>
    rr:logicalTable [ rr:tableName "project" ] ;
    rr:subjectMap [ rr:template "http://example.com/project/{proj_id}" ; rr:class ex:Project ] ;
    rr:predicateObjectMap [ rr:predicate ex:title ; rr:objectMap [ rr:column "title" ] ] .

<#WorksOnMap>
    rr:logicalTable [ rr:tableName "assignment" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ] ;
    rr:predicateObjectMap [
        rr:predicate ex:worksOn ;
        rr:objectMap [ rr:template "http://example.com/project/{proj_id}" ]
    ] .

<#AssignmentMap>
    rr:logicalTable [ rr:tableName "assignment" ] ;
    rr:subjectMap [ rr:template "http://example.com/assignment/{emp_id}-{proj_id}" ; rr:class ex:Assignment ] ;
    rr:predicateObjectMap [ rr:predicate ex:employee ; rr:objectMap [ rr:template "http://example.com/emp/{emp_id}" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:project ;  rr:objectMap [ rr:template "http://example.com/project/{proj_id}" ] ] ;
    rr:predicateObjectMap [ rr:predicate ex:role ;     rr:objectMap [ rr:column "role" ] ] .
```

---

## Recap

| Task | R2RML |
|---|---|
| Datatype from the SQL type | nothing: the natural datatype (`INTEGER` → `xsd:integer`, `TEXT` → string) |
| Set the datatype | `rr:datatype xsd:date`. The text of the value must be valid for it. |
| Language tag | `rr:language "en"`. Not together with `rr:datatype`. |
| IRI from a column | `rr:column "homepage" ; rr:termType rr:IRI`. No percent-encoding. |
| Link to another table | `rr:parentTriplesMap` and `rr:joinCondition [ rr:child ... ; rr:parent ... ]` |
| Link within one table | the same, with the triples map as its own parent |
| Select, compute or join in SQL | `rr:logicalTable [ rr:sqlQuery """...""" ]`, with a unique name for each column |
| Many-to-many | a triples map for the link table, with templates for both IRIs |

- `rr:child` is a column of the map that contains the join. `rr:parent` is a column of the parent triples map.
- If an IRI can be made from the columns of the current table, a template is simpler than a join.
- Processors differ in how they handle datatypes. Write `rr:datatype` when the datatype matters.

The next lesson checks RDF data with SHACL.
