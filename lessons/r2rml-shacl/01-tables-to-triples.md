---
title: Tables to triples with R2RML
description: Triples maps, logical tables, subject maps, rr:class, predicate-object maps, column, template and constant, NULL values and percent-encoding.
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

A company keeps its staff in a relational database. This is the table `employee`, with three of its columns:

| emp_id | first_name | email |
|---|---|---|
| 1 | Ada | ada@example.com |
| 2 | Bo | NULL |
| 3 | Åsa | asa@example.com |

You want the same facts as RDF triples. For the first row you want these three triples:

```turtle
<http://example.com/emp/1> rdf:type      ex:Employee .
<http://example.com/emp/1> ex:firstName  "Ada" .
<http://example.com/emp/1> ex:email      "ada@example.com" .
```

The subject `<http://example.com/emp/1>` is not in the table. Where does it come from?

```choice
+ A fixed text, `http://example.com/emp/`, followed by the value of the `emp_id` column
  : Correct. Each row needs its own IRI, so the IRI is made from text that is the same for every row and a column value that is different for every row. The primary key is the usual choice.
- The database stores an IRI for each row
  : A relational database stores values such as numbers and text. It has no IRIs. You decide how to make an IRI from the values in a row.
- RDF tools make a random IRI for each row
  : A random IRI would change each time the data is converted, and other data could not refer to it. A good IRI is made from a value that identifies the row, such as the primary key.
- From the `first_name` column
  : Two employees can have the same first name. The IRI must be different for every row, so it is made from a column that is unique, such as `emp_id`.
```

---

## R2RML

R2RML is a W3C language for describing how to turn the rows of relational tables into RDF triples. An R2RML mapping is itself an RDF document, usually written in Turtle. An R2RML processor reads the mapping, sends SQL to the database, and creates the triples.

Some R2RML processors are morph-kgc (Python), Ontop and RMLMapper (Java). They cannot run in a web page. This lesson uses a small R2RML processor, `r2rml.py`, which was written for these lessons. The mapping files that you write here are standard R2RML. They also work with the other processors.

In this page the database is SQLite. The file `company.sql` contains the SQL that creates the tables. This lesson uses four functions from `r2rml.py`:

| Function | What it does |
|---|---|
| `show_table("company.sql", sql)` | Prints the rows that an SQL query returns. |
| `materialize("mapping.ttl", "company.sql")` | Runs the mapping on the database and returns an rdflib `Graph`. |
| `show(graph)` | Prints the graph as Turtle. |
| `show_mapping("mapping.ttl", "company.sql")` | Shows a picture of how each triple is made from a table row. |

Every code cell in this lesson runs this line first:

```python
from r2rml import materialize, show, show_mapping, show_table
```

Run this to see the full `employee` table:

```python example
show_table("company.sql", "SELECT * FROM employee")
```

---

## A first mapping

The box below is a file, `mapping.ttl`. You can edit it. When you run code in this step, the page saves the current text of the box as `mapping.ttl` in Python's working folder, so `materialize` reads your version.

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [
        rr:template "http://example.com/emp/{emp_id}" ;
        rr:class ex:Employee
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:firstName ;
        rr:objectMap [ rr:column "first_name" ]
    ] .
```

```python example
g = materialize("mapping.ttl", "company.sql")
print(len(g), "triples")
show(g)
```

The mapping has one triples map, `<#EmployeeMap>`. For each row of the table `employee`, it creates a subject IRI from `emp_id`, one `rdf:type` triple and one `ex:firstName` triple. Three rows give six triples.

Run the next cell to see where each part of a triple comes from. The table is on the left. One triple is on the right. A line connects each cell to the term that uses it. Choose a row, or press **Next** to see each triple in order.

```python example
show_mapping("mapping.ttl", "company.sql")
```

Try a change: replace `ex:firstName` with `ex:givenName` in `mapping.ttl` and run both cells again. Then replace `"first_name"` with `"last_name"`.

Someone adds the row `emp_id` = 4, `first_name` = `Kai` to the table. The mapping is the one in the box at the top of this step, before your changes. Compare the new `ex:firstName` triple with Ada's `ex:firstName` triple. Which parts are different?

```choice
- The subject, the predicate and the object
  : The predicate is not made from the row. The mapping contains `rr:predicate ex:firstName`, which gives the same predicate for every row.
+ The subject and the object
  : The subject is made from the cell `emp_id`, and the object from the cell `first_name`. The predicate is written in the mapping, so it is the same for every row.
- Only the object
  : The subject template contains `{emp_id}`. The new row has a different `emp_id`, so it has a different subject IRI.
- Nothing, until you add Kai to the mapping
  : The mapping has no data about single rows. The processor applies the same mapping to every row, including new rows.
```

---

## The parts of a triples map

A triples map has three parts:

```mermaid
flowchart TD
    TM["triples map &lt;#EmployeeMap&gt;"] -- rr:logicalTable --> LT["logical table: which rows<br/>rr:tableName &quot;employee&quot;"]
    TM -- rr:subjectMap --> SM["subject map: the subject of every triple for a row<br/>rr:template, rr:class"]
    TM -- rr:predicateObjectMap --> POM["predicate-object map: one predicate and its object"]
    POM -- rr:predicate --> P["ex:firstName"]
    POM -- rr:objectMap --> OM["object map<br/>rr:column &quot;first_name&quot;"]
```

| Part | Property | What it gives |
|---|---|---|
| Logical table | `rr:logicalTable` | The rows. `rr:tableName` gives all rows of a table. |
| Subject map | `rr:subjectMap` | The subject IRI for each row. `rr:class` adds an `rdf:type` triple. |
| Predicate-object map | `rr:predicateObjectMap` | A predicate and an object. A triples map can have any number of them. |

The processor applies the subject map and every predicate-object map to each row, one row at a time.

A triples map has 1 subject map and 4 predicate-object maps. Each map gives one value for every row. The table has 3 rows. There is no `rr:class`. How many triples does the processor create?

```choice
- 5
  : 5 is the number of maps. The processor applies the maps to each of the 3 rows.
+ 12
  : Each row gives 4 triples, one for each predicate-object map. The subject map gives the subject of those triples. It creates no triple of its own, because there is no `rr:class`. 3 rows × 4 = 12.
- 15
  : The subject map does not create a triple by itself. It gives the subject for the triples of the predicate-object maps. Only `rr:class` adds a triple.
- 4
  : The processor applies the maps to every row of the logical table, not once for the whole table.
```

---

## Subject maps and templates

`rr:template` is a text with column names in curly brackets. For each row, the processor replaces `{emp_id}` with the value of the column `emp_id` in that row.

| Template | Row | Result |
|---|---|---|
| `http://example.com/emp/{emp_id}` | `emp_id` = 1 | `<http://example.com/emp/1>` |
| `http://example.com/emp/{dept_id}/{emp_id}` | `dept_id` = 10, `emp_id` = 3 | `<http://example.com/emp/10/3>` |

A subject map with a template makes an IRI. `rr:class` adds the triple `subject rdf:type class` for every row. A subject map can have more than one `rr:class`.

The subject map is `rr:template "http://example.com/person/{last_name}-{first_name}"`. What is the subject IRI for Ada Lovelace, whose `emp_id` is 1?

```choice
- `<http://example.com/person/1>`
  : The template does not contain `{emp_id}`. Only the columns named in curly brackets are used.
+ `<http://example.com/person/Lovelace-Ada>`
  : `{last_name}` is replaced with `Lovelace` and `{first_name}` with `Ada`. The `-` is fixed text in the template.
- `<http://example.com/person/{last_name}-{first_name}>`
  : The curly brackets mark column names. The processor replaces each one with the column value.
- `"http://example.com/person/Lovelace-Ada"`, a literal
  : A template in a subject map makes an IRI. A subject in RDF is an IRI or a blank node. It cannot be a literal.
```

---

## Add a class

Each employee must also be a member of the class `ex:Person`. Change the mapping so that every employee row gives both `rdf:type ex:Employee` and `rdf:type ex:Person`.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [
        rr:template "http://example.com/emp/{emp_id}" ;
        rr:class ex:Employee
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:firstName ;
        rr:objectMap [ rr:column "first_name" ]
    ] .
```

```python run
g = materialize("mapping.ttl", "company.sql")
show(g)
```

```python tests
def test_person():
    "every employee is an ex:Person"
    g = run_mapping()
    people = set(g.subjects(RDF.type, EX.Person))
    assert people == {EMP["1"], EMP["2"], EMP["3"]}, f"These subjects have rdf:type ex:Person: {sorted(str(p) for p in people) or 'none'}. Expected emp/1, emp/2 and emp/3. Add rr:class ex:Person to the subject map."

def test_employee_kept():
    "every employee is still an ex:Employee"
    g = run_mapping()
    assert set(g.subjects(RDF.type, EX.Employee)) == {EMP["1"], EMP["2"], EMP["3"]}, "Keep rr:class ex:Employee. A subject map can have more than one rr:class."

def test_no_extra_subjects():
    "the subjects are still emp/1, emp/2 and emp/3"
    g = run_mapping()
    subjects = set(g.subjects())
    assert subjects == {EMP["1"], EMP["2"], EMP["3"]}, f"The subjects are {sorted(str(s) for s in subjects)}. A class is added to the subject map, not as a second triples map."
```

```hint
`rr:class` is a property of the subject map, inside `rr:subjectMap [ ... ]`.
```

```hint
Write `rr:class ex:Employee, ex:Person` or add a second line `rr:class ex:Person`. Separate the properties inside `[ ]` with `;`.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [
        rr:template "http://example.com/emp/{emp_id}" ;
        rr:class ex:Employee, ex:Person
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:firstName ;
        rr:objectMap [ rr:column "first_name" ]
    ] .
```

---

## Predicate-object maps

Each `rr:predicateObjectMap` gives one predicate and one object for each row:

```turtle
rr:predicateObjectMap [
    rr:predicate ex:lastName ;
    rr:objectMap [ rr:column "last_name" ]
] ;
```

`rr:column "last_name"` means: the object is the value of the column `last_name`, as a literal.

Add two predicate-object maps: `ex:lastName` from the column `last_name`, and `ex:email` from the column `email`. Column names must be written exactly as in the table, with the same upper and lower case letters.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [
        rr:template "http://example.com/emp/{emp_id}" ;
        rr:class ex:Employee
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:firstName ;
        rr:objectMap [ rr:column "first_name" ]
    ] .
```

```python run
g = materialize("mapping.ttl", "company.sql")
show(g)
```

```python tests
def test_last_name():
    "ex:lastName comes from the column last_name"
    g = run_mapping()
    found = {(str(s), str(o)) for s, o in g.subject_objects(EX.lastName)}
    expected = {(str(EMP["1"]), "Lovelace"), (str(EMP["2"]), "Ek"), (str(EMP["3"]), "Nyström")}
    assert found == expected, f"The ex:lastName triples are {sorted(found) or 'missing'}. Expected one for each employee: Lovelace, Ek, Nyström."

def test_email():
    "ex:email comes from the column email"
    g = run_mapping()
    found = {(str(s), str(o)) for s, o in g.subject_objects(EX.email)}
    expected = {(str(EMP["1"]), "ada@example.com"), (str(EMP["3"]), "asa@example.com")}
    assert found == expected, f"The ex:email triples are {sorted(found) or 'missing'}. Expected ada@example.com and asa@example.com."

def test_literals():
    "the objects are literals"
    g = run_mapping()
    for p in (EX.lastName, EX.email):
        for o in g.objects(None, p):
            assert isinstance(o, Literal), f"The object of {p.n3(g.namespace_manager)} is {o!r}, which is not a literal. Use rr:column."
```

```hint
Copy the existing `rr:predicateObjectMap [ ... ]` block. Put `;` after `]` of the block before it, and `.` after the last one.
```

```hint
Bo has no email address. If your result has only two `ex:email` triples, that is correct.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [
        rr:template "http://example.com/emp/{emp_id}" ;
        rr:class ex:Employee
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:firstName ;
        rr:objectMap [ rr:column "first_name" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:lastName ;
        rr:objectMap [ rr:column "last_name" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:email ;
        rr:objectMap [ rr:column "email" ]
    ] .
```

---

## NULL values

Bo's `email` is NULL. The last exercise gave no `ex:email` triple for Bo. This is the R2RML rule: if a column value is NULL, the processor creates no term, so it creates no triple.

The rule also applies to templates. If any column in a template is NULL, the template gives no term. If the subject map gives no term for a row, the processor creates no triples for that row.

The mapping below makes an IRI `mailto:` from `email`. Before you run it, decide how many triples it gives. Then run it.

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#MailboxMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "mailto:{email}" ; rr:class ex:Mailbox ] ;
    rr:predicateObjectMap [
        rr:predicate ex:owner ;
        rr:objectMap [ rr:template "http://example.com/emp/{emp_id}" ]
    ] .
```

```python example
show_mapping("mapping.ttl", "company.sql")
```

Choose Bo's row to see which term is missing. The `@` in each email address becomes `%40` in the IRI. A later step in this lesson explains this.

How many triples does this mapping create?

```choice
- 6: 2 for each row
  : Bo's email is NULL, so the subject template `mailto:{email}` gives no term for Bo's row. With no subject, the processor creates no triples for that row.
+ 4
  : Ada and Åsa each give an `rdf:type` triple and an `ex:owner` triple. Bo's row gives none, because its subject is NULL.
- 5: Bo's row still gives `ex:owner`
  : Every triple from a row has the row's subject. Bo's row has no subject, so it gives no triples at all.
- The processor stops with an error at Bo's row
  : NULL is not an error in R2RML. A NULL value gives no term, and the processor continues with the next row.
```

---

## Column, template or constant

An object map gives its value in one of three ways:

| Property | Value | Default term type |
|---|---|---|
| `rr:column "email"` | The column value | Literal |
| `rr:template "http://example.com/dept/{dept_id}"` | The template with column values | IRI |
| `rr:constant ex:Staff` | The same value for every row | The type of the constant |

The default term type of a template is IRI, also when the template does not look like an IRI. To make a literal from a template, add `rr:termType rr:Literal`:

```turtle
rr:objectMap [ rr:template "{first_name} {last_name}" ; rr:termType rr:Literal ]
```

`rr:predicate ex:email` is a short form of `rr:predicateMap [ rr:constant ex:email ]`. In the same way, `rr:object` is a short form of `rr:objectMap [ rr:constant ... ]`.

This mapping has one object map of each kind. The `ex:manager` template makes the IRI of the manager from the column `manager_id`, which contains the manager's `emp_id`.

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ] ;
    rr:predicateObjectMap [
        rr:predicate ex:lastName ;
        rr:objectMap [ rr:column "last_name" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:manager ;
        rr:objectMap [ rr:template "http://example.com/emp/{manager_id}" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:memberOf ;
        rr:objectMap [ rr:constant ex:Staff ]
    ] .
```

```python example
show_mapping("mapping.ttl", "company.sql")
```

Press **Next** to compare the three objects. The object of `ex:lastName` is one cell. The object of `ex:manager` is fixed text and one cell. The object of `ex:memberOf` uses no cell. Ada has no `ex:manager` triple, because her `manager_id` is NULL.

What does `rr:objectMap [ rr:template "{first_name} {last_name}" ]` give for Ada, with no `rr:termType`?

```choice
- The literal `"Ada Lovelace"`
  : A template gives an IRI unless the object map has `rr:termType rr:Literal`, `rr:datatype` or `rr:language`.
- The IRI `Ada%20Lovelace`, joined to the base IRI
  : The default term type is IRI, so the processor makes an IRI. But the space between `}` and `{` is fixed text in the template, and the processor does not encode fixed text. So the result is not `%20`.
+ An error: the result is an IRI with a space in it, which is not a valid IRI
  : The default term type of a template is IRI. Column values are encoded, but the space is fixed text in the template, so it stays. The R2RML specification calls this a data error. Add `rr:termType rr:Literal` to get the literal `"Ada Lovelace"`.
```

---

## Full names as literals

Add a predicate-object map with predicate `ex:fullName`. Its object is a literal with the first name, a space, and the last name, for example `"Ada Lovelace"`. Also add `ex:worksFor`, with the IRI `http://example.com/dept/` followed by the `dept_id`, for example `<http://example.com/dept/10>`.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [
        rr:template "http://example.com/emp/{emp_id}" ;
        rr:class ex:Employee
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:fullName ;
        rr:objectMap [ rr:template "{first_name} {last_name}" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:worksFor ;
        rr:objectMap [ rr:column "dept_id" ]
    ] .
```

```python run
g = materialize("mapping.ttl", "company.sql")
show(g)
```

```python tests
def test_full_name_literal():
    "ex:fullName is a literal such as \"Ada Lovelace\""
    g = run_mapping()
    found = {str(s): o for s, o in g.subject_objects(EX.fullName)}
    o = found.get(str(EMP["1"]))
    assert o is not None, "There is no ex:fullName for emp/1."
    assert isinstance(o, Literal), f"The ex:fullName of emp/1 is the IRI <{o}>. A template gives an IRI by default. Add rr:termType rr:Literal to the object map."
    assert str(o) == "Ada Lovelace", f"The ex:fullName of emp/1 is {str(o)!r}. Expected 'Ada Lovelace'."
    assert str(found.get(str(EMP["3"]))) == "Åsa Nyström", "The ex:fullName of emp/3 must be 'Åsa Nyström', with no percent-encoding."

def test_works_for_iri():
    "ex:worksFor is the IRI http://example.com/dept/<dept_id>"
    g = run_mapping()
    found = {str(s): o for s, o in g.subject_objects(EX.worksFor)}
    o = found.get(str(EMP["1"]))
    assert o is not None, "There is no ex:worksFor for emp/1."
    assert isinstance(o, URIRef), f"The ex:worksFor of emp/1 is the literal {o.n3()}. rr:column gives a literal. Use rr:template \"http://example.com/dept/{{dept_id}}\"."
    assert o == DEPT["10"], f"The ex:worksFor of emp/1 is <{o}>. Expected <http://example.com/dept/10>."
    assert found.get(str(EMP["2"])) == DEPT["20"], "The ex:worksFor of emp/2 must be <http://example.com/dept/20>."
```

```hint
Two changes: the full name needs a term type, and `ex:worksFor` needs a template instead of a column.
```

```hint
`rr:objectMap [ rr:template "{first_name} {last_name}" ; rr:termType rr:Literal ]` and `rr:objectMap [ rr:template "http://example.com/dept/{dept_id}" ]`.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [
        rr:template "http://example.com/emp/{emp_id}" ;
        rr:class ex:Employee
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:fullName ;
        rr:objectMap [ rr:template "{first_name} {last_name}" ; rr:termType rr:Literal ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:worksFor ;
        rr:objectMap [ rr:template "http://example.com/dept/{dept_id}" ]
    ] .
```

---

## Percent-encoding in IRI templates

An IRI cannot contain a space or characters such as `/`, `?` and `#` in the wrong place. When a template makes an IRI, the processor percent-encodes each column value: it replaces each character that is not a letter, a digit, `-`, `.`, `_` or `~` with `%` and its byte value in hexadecimal. Letters outside ASCII, such as `å`, are kept. The fixed text of the template is not changed.

| Column value | In an IRI template |
|---|---|
| `Research` | `Research` |
| `Human Resources` | `Human%20Resources` |
| `R&D/Labs` | `R%26D%2FLabs` |
| `Nyström` | `Nyström` |

Percent-encoding applies only to templates that make IRIs. A literal from a template, and a value from `rr:column`, are not changed.

Run this to see the IRIs for the departments:

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#DepartmentMap>
    rr:logicalTable [ rr:tableName "department" ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{name}" ; rr:class ex:Department ] .
```

```python example
show(materialize("mapping.ttl", "company.sql"))
```

A column `code` contains the value `A/B 7`. What IRI does `rr:template "http://example.com/item/{code}"` give?

```choice
- `<http://example.com/item/A/B 7>`
  : The space makes this an invalid IRI. The processor percent-encodes the column value, so the space and the `/` are replaced.
- `<http://example.com/item/A/B%207>`
  : The `/` in the column value is also encoded. Only the fixed text of the template keeps its `/` characters.
+ `<http://example.com/item/A%2FB%207>`
  : The `/` becomes `%2F` and the space becomes `%20`. So a value with `/` cannot add a new level to the IRI path.
- `<http://example.com/item%2FA%2FB%207>`
  : The fixed text `http://example.com/item/` is not encoded. Only the value from the column is.
```

---

## A scenario: one employee with three names

A colleague wrote a mapping and sends you the output. They say: "The database has three employees, but the graph has only one, with three first names."

```turtle
<http://example.com/emp/emp_id> a ex:Employee ;
    ex:firstName "Ada", "Bo", "Åsa" .
```

This is their subject map:

```turtle
rr:subjectMap [ rr:template "http://example.com/emp/emp_id" ; rr:class ex:Employee ] ;
```

What is wrong?

```choice
- The table has duplicate rows, so the processor merged them
  : The three rows have different `emp_id` values. The processor does not merge rows. The rows got the same subject because the template gave the same IRI for every row.
+ The template has no curly brackets, so `emp_id` is fixed text and every row gets the same IRI
  : Without `{ }`, the text `emp_id` is part of the IRI. Every row gets the subject `<http://example.com/emp/emp_id>`, and the triples of all rows join on that one subject. The fix is `{emp_id}`.
- `rr:template` must be `rr:column` in a subject map
  : `rr:column "emp_id"` would give the IRI `1`, joined to the base IRI, which is not what you want. A template is correct here. It needs `{emp_id}`.
- An RDF graph cannot hold three values for one predicate
  : A subject can have many values for one predicate. That is not the problem. The problem is that the three rows have the same subject.
```

The same symptom appears when a subject map uses `rr:constant`, or when the template uses a column that has the same value in many rows, such as `{dept_id}`. When a graph has fewer subjects than the table has rows, check the subject template first.

---

## Common errors in mappings

`materialize` stops with an error message when a mapping cannot run. Edit this mapping to see the messages. Each line below names one mistake to try. Undo each change before you try the next one.

1. Change `"first_name"` to `"First_Name"`. Column names must match the table exactly.
2. Change `rr:tableName "employee"` to `rr:tableName "employees"`.
3. Remove the line `rr:logicalTable [ rr:tableName "employee" ] ;`.
4. Remove `;` after `rr:class ex:Employee ]`. This is a Turtle syntax error, which rdflib reports when it reads the file.

```turtle file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#EmployeeMap>
    rr:logicalTable [ rr:tableName "employee" ] ;
    rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ; rr:class ex:Employee ] ;
    rr:predicateObjectMap [
        rr:predicate ex:firstName ;
        rr:objectMap [ rr:column "first_name" ]
    ] .
```

```python example
show(materialize("mapping.ttl", "company.sql"))
```

You remove the `rr:logicalTable` line. What happens?

```choice
- The processor uses the table with the same name as the triples map
  : R2RML has no such rule. The triples map must say which rows it uses.
+ The processor reports an error: a triples map must have exactly one logical table
  : Without a logical table there are no rows, so the triples map is not valid R2RML. Another processor reports the same mistake with a different message.
- The processor gives an empty graph and no error
  : This processor checks the mapping and reports the missing logical table. Some processors do ignore a node that has no logical table, because they find triples maps by their `rr:logicalTable`. Then the graph is empty with no error, which is harder to find.
```

---

## Puzzle: map the departments

Write a triples map for the `department` table. Its columns are `dept_id`, `name` and `city`:

```python example
show_table("company.sql", "SELECT * FROM department")
```

Requirements:

1. The subject IRI is `http://example.com/dept/` followed by `dept_id`, for example `<http://example.com/dept/10>`.
2. Each department has `rdf:type ex:Department`.
3. `ex:name` is a literal from the column `name`.
4. `ex:city` is a literal from the column `city`. Sales has no city.
5. `ex:label` is a literal that contains the name, ` (`, the id and `)`, for example `"Research (10)"`.

The starter mapping has three mistakes.

```turtle exercise file=mapping.ttl
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#DepartmentMap>
    rr:logicalTable [ rr:tableName "department" ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{name}" ] ;
    rr:predicateObjectMap [
        rr:predicate ex:name ;
        rr:objectMap [ rr:column "name" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:city ;
        rr:objectMap [ rr:column "city" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:label ;
        rr:objectMap [ rr:template "{name} ({dept_id})" ]
    ] .
```

```python run
show(materialize("mapping.ttl", "company.sql"))
```

```python tests
def test_subjects():
    "1. the subjects are dept/10, dept/20 and dept/30"
    g = run_mapping()
    subjects = set(g.subjects())
    expected = {DEPT["10"], DEPT["20"], DEPT["30"]}
    assert subjects == expected, f"The subjects are {sorted(str(s) for s in subjects)}. Expected dept/10, dept/20 and dept/30. Use {{dept_id}} in the subject template."

def test_class():
    "2. every department has rdf:type ex:Department"
    g = run_mapping()
    assert set(g.subjects(RDF.type, EX.Department)) == {DEPT["10"], DEPT["20"], DEPT["30"]}, "Add rr:class ex:Department to the subject map."

def test_name():
    "3. ex:name is the department name"
    g = run_mapping()
    assert g.value(DEPT["30"], EX.name) == Literal("Human Resources"), f"The ex:name of dept/30 is {g.value(DEPT['30'], EX.name)!r}. Expected the literal 'Human Resources'."

def test_city():
    "4. ex:city is given for Research and Human Resources, and not for Sales"
    g = run_mapping()
    found = {str(s): str(o) for s, o in g.subject_objects(EX.city)}
    assert found == {str(DEPT["10"]): "Oslo", str(DEPT["30"]): "Bergen"}, f"The ex:city triples are {found}. Expected Oslo for dept/10 and Bergen for dept/30."

def test_label():
    "5. ex:label is a literal such as \"Research (10)\""
    g = run_mapping()
    o = g.value(DEPT["10"], EX.label)
    assert o is not None, "There is no ex:label for dept/10."
    assert isinstance(o, Literal), f"The ex:label of dept/10 is the IRI <{o}>. Add rr:termType rr:Literal."
    assert str(o) == "Research (10)", f"The ex:label of dept/10 is {str(o)!r}. Expected 'Research (10)'."
    assert str(g.value(DEPT["30"], EX.label)) == "Human Resources (30)", "The ex:label of dept/30 must be 'Human Resources (30)', with a space, not %20."
```

```hint
Compare the subject template with requirement 1, the subject map with requirement 2, and the label object map with the term type rules.
```

```hint
The subject template uses `{name}` instead of `{dept_id}`. The subject map has no `rr:class`. The label template has no `rr:termType rr:Literal`.
```

```turtle solution
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .

<#DepartmentMap>
    rr:logicalTable [ rr:tableName "department" ] ;
    rr:subjectMap [ rr:template "http://example.com/dept/{dept_id}" ; rr:class ex:Department ] ;
    rr:predicateObjectMap [
        rr:predicate ex:name ;
        rr:objectMap [ rr:column "name" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:city ;
        rr:objectMap [ rr:column "city" ]
    ] ;
    rr:predicateObjectMap [
        rr:predicate ex:label ;
        rr:objectMap [ rr:template "{name} ({dept_id})" ; rr:termType rr:Literal ]
    ] .
```

---

## Recap

| Idea | R2RML |
|---|---|
| Which rows | `rr:logicalTable [ rr:tableName "employee" ]` |
| The subject of each row | `rr:subjectMap [ rr:template "http://example.com/emp/{emp_id}" ]` |
| A type for each row | `rr:class ex:Employee` in the subject map |
| One predicate and object | `rr:predicateObjectMap [ rr:predicate ex:p ; rr:objectMap [ ... ] ]` |
| Object from a column | `rr:column "email"`: a literal |
| Object from a template | `rr:template "..."`: an IRI, unless `rr:termType rr:Literal` |
| The same object for every row | `rr:constant` or the short form `rr:object` |

- A NULL value gives no term. If the subject is NULL, the row gives no triples.
- Column values in IRI templates are percent-encoded. Fixed template text and literals are not.
- If a graph has fewer subjects than the table has rows, check that the subject template contains `{ }` and uses a unique column.

The next lesson covers datatypes, language tags, links between tables, and SQL queries as logical tables.
