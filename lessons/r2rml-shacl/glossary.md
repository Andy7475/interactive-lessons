# Glossary

## base IRI
The IRI that a processor puts before a value that is not a complete IRI.

## blank node
A node in an RDF graph that has no IRI and is not a literal.

## closed shape
A shape that allows only the properties it names. Any other property of the node is a problem.

## constraint
One condition in a SHACL shape, such as `sh:minCount 1`.

## data graph
The RDF graph that a SHACL processor checks.

## datatype
The type of a literal's value, given as an IRI, such as `xsd:integer` or `xsd:date`.

## focus node
A node that a SHACL shape checks. The targets of the shape select the focus nodes.

## IRI
A text that identifies a thing in RDF. It has the form of a web address, for example `http://example.com/emp/1`. A URL is one type of IRI.

## inverse path
A SHACL path that follows a property backwards, from the object of a triple to its subject.

## join
Only: a join, joins, no join, join condition, join column, `rr:joinCondition`
A combination of rows from two tables, or from one table used twice. Two rows are combined when their values in the chosen columns are equal.

## language tag
A code on a text literal that states its language. For example, `"Research"@en` is English.

## lexical form
The text of a literal, without its datatype. The lexical form of `"5200.5"^^xsd:decimal` is `5200.5`.

## link table
A table that connects the rows of two other tables. Each row holds one identifier from each table.

## literal
A value in RDF, such as a text, a number or a date. It can have a datatype or a language tag.

## logical table
The rows that a triples map reads. It is a table of the database or the result of an SQL query.

## natural datatype
Also: natural RDF literal
The datatype that R2RML gives to a literal when the mapping does not set one. It depends on the SQL type of the column.

## node shape
A SHACL shape that states which nodes to check and what conditions they must meet.

## NULL
The SQL marker for a missing value.

## object map
The part of an R2RML mapping that gives the object of each triple.

## ontology
A description of the classes and properties of a subject area, for example in RDFS and OWL.

## open-world assumption
The rule that a fact missing from the data is unknown, not false. OWL uses this rule.

## OWL
The W3C language for ontologies. A program can use an OWL ontology to calculate new facts.

## parent triples map
Also: `rr:parentTriplesMap`
In an R2RML join, the triples map whose subjects become the objects of the new triples.

## percent-encoding
Also: percent-encode, percent-encoded
The replacement of a character by `%` and its byte value in hexadecimal, so that the text is allowed in an IRI. For example, a space becomes `%20`.

## pipeline
A sequence of steps in which each step uses the output of the step before it. In this course: read the tables, make the RDF, check the RDF.

## predicate-object map
The part of a triples map that gives a predicate and an object for each row.

## processor
Also: R2RML processor, SHACL processor
A program that carries out an R2RML mapping, or checks data with SHACL shapes.

## property shape
A SHACL shape that checks the values of one path from each focus node.

## R2RML
A W3C language that describes how to make RDF triples from the rows of relational tables.

## R2RML view
An SQL query that is used as a logical table in a mapping.

## reasoner
A program that calculates the facts that follow from an ontology and the data.

## `sh:path`
Only: `sh:path`, a path, the path, one path, misspelled path
In SHACL, the property, or combination of properties, that leads from a focus node to the values to check.

## severity
The importance that a shape gives to a problem: violation, warning or info.

## SHACL
Also: Shapes Constraint Language
Shapes Constraint Language. A W3C language for conditions that RDF data must meet.

## shape
A group of conditions in SHACL for a set of nodes, or for the values of a property.

## shapes graph
The RDF graph that contains the SHACL shapes.

## subject map
The part of a triples map that gives the subject of the triples for each row. It can also give the subject's class.

## target
The part of a SHACL shape that selects the nodes to check, such as `sh:targetClass`.

## template
Also: `rr:template`
A text with column names in curly brackets. For each row, the processor replaces each name with the value of that column.

## term type
Also: `rr:termType`
The kind of RDF term that a mapping makes: an IRI, a literal or a blank node.

## triple
One RDF statement. It has a subject, a predicate and an object.

## triples map
The part of an R2RML mapping that makes triples from one logical table. It has one subject map, and any number of predicate-object maps.

## Turtle
A text format for RDF that people can read and write. R2RML mappings and SHACL shapes are usually written in it.

## validation report
Also: the report
The output of a SHACL check, as an RDF graph. It states whether the data conforms, and lists each problem.
