# Glossary

## aggregate
A SPARQL function that calculates one value from a group of rows, such as `COUNT` or `SUM`.

## ASK query
Also: ASK
A SPARQL query that returns true if its pattern has a match in the graph, and false if it has none.

## axiom
Also: OWL axiom
A statement in an ontology about classes or properties, for example that every `uni:Professor` is a `uni:Lecturer`.

## blank node
A node in an RDF graph that has no IRI and is not a literal. It is often used for structures such as lists and OWL restrictions.

## CONSTRUCT query
Also: CONSTRUCT
A SPARQL query that returns a new graph. The query contains a template for the triples of that graph.

## datatype
The type of a literal's value, given as an IRI, such as `xsd:integer` or `xsd:date`.

## generator
A Python object that gives its items one at a time in a loop. You can go through the items only once.

## graph
Also: `Graph`
A set of RDF triples. In rdflib it is a `Graph` object.

## individual
A thing that an ontology describes, for example one person or one course. An individual can be an instance of a class.

## inference
Also: infer
The calculation of new triples that follow from the stated triples and the ontology. For example, a member of a subclass is also a member of the superclass.

## `initBindings`
The rdflib argument that gives values to variables in a SPARQL query, without changing the query text.

## instance
A member of a class. The triple with `rdf:type` states the class.

## IRI
A text that identifies a thing in RDF. It has the form of a web address, for example `http://example.org/uni#Student`. A URL is one type of IRI.

## language tag
A code on a text literal that states its language. For example, `"Student"@en` is English.

## literal
Also: `Literal`
A value in RDF, such as a text, a number or a date. It can have a datatype or a language tag.

## N-Triples
A text format for RDF with one triple on each line and no short names.

## namespace
Also: `Namespace`
The first part of an IRI, which many terms share. For example, the terms of the university ontology start with `http://example.org/uni#`.

## ontology
A description of the classes and properties of a subject area. In this course it is written in RDFS and OWL.

## OPTIONAL
Also: `OPTIONAL`
A part of a SPARQL query that adds values to a row where it matches. A row with no match is kept.

## OWL restriction
Also: restriction
A class that is defined by a condition on a property. An example is everything that has at least one `uni:offeredBy` value.

## prefix
Also: prefixes
A short name for a namespace. With the prefix `uni:`, the term `uni:Student` means the full IRI.

## property path
A SPARQL pattern that follows more than one triple. For example, `rdfs:subClassOf*` follows the property zero or more times.

## RDF list
An ordered list stored as triples. Each position is a node with an item (`rdf:first`) and a link to the rest of the list (`rdf:rest`).

## serialize
To write a graph as text in a format such as Turtle or N-Triples.

## SPARQL
The W3C query language for RDF graphs. Its text looks similar to SQL.

## SPARQL Update
The part of SPARQL that changes a graph. It adds and removes triples.

## subclass
Also: subclasses, superclass, superclasses
A class whose members all belong to another class. The other class is called the superclass.

## subject, predicate and object
Only: subject, predicate, object position, as object
The three positions in a triple. The subject is the thing described, the predicate is the property, and the object is the value or the other thing.

## term
One item in a triple: an IRI, a literal or a blank node.

## triple
One RDF statement. It has a subject, a predicate and an object.

## triple pattern
A triple in which some positions can match any term. In rdflib, `None` marks those positions.

## Turtle
A text format for RDF that people can read and write. It uses prefixes and punctuation to make the triples shorter.

## union
Also: `owl:unionOf`
All the members of two or more sets, taken together. In OWL, a class can be defined as the union of other classes.
