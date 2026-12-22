"""Tests for lessons/r2rml-shacl/r2rml.py, the R2RML processor used by the lessons.

The expected triples for templates, percent-encoding, NULL values, joins and views
were compared with the output of morph-kgc 2.11 on the same mapping and database.
morph-kgc gave plain strings where this processor gives natural datatypes,
which is what the R2RML specification (section 10.2) requires.

Usage: python -m pytest tools/tests
"""
import sys
from pathlib import Path

import pytest
from rdflib import BNode, Graph, Literal, Namespace, URIRef
from rdflib.namespace import RDF, XSD

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "lessons" / "r2rml-shacl"))
from r2rml import DataError, MappingError, mapping_view, materialize  # noqa: E402

EX = Namespace("http://example.com/ns#")
E = Namespace("http://example.com/e/")
D = Namespace("http://example.com/d/")

SQL = """
CREATE TABLE d (id INTEGER PRIMARY KEY, name TEXT, city TEXT);
INSERT INTO d VALUES (10, 'Research', 'Oslo'), (20, 'R&D/Labs 2', NULL);
CREATE TABLE e (id INTEGER PRIMARY KEY, name TEXT, d_id INTEGER, boss INTEGER,
                hired DATE, started TEXT, pay DECIMAL(8,2), rate REAL, ok BOOLEAN, ts TIMESTAMP);
INSERT INTO e VALUES
  (1, 'Ada', 10, NULL, '2019-03-01', '2019-03-01', 5200.50, 1.5, 1, '2020-01-02 03:04:05'),
  (2, 'Bo',  20, 1,    '2021-11-15', 'soon',       4100,    2.0, 0, NULL),
  (3, 'Åsa', 99, 1,    NULL,         NULL,         NULL,    NULL, NULL, NULL);
"""

HEAD = """
@prefix rr: <http://www.w3.org/ns/r2rml#> .
@prefix ex: <http://example.com/ns#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
"""


@pytest.fixture
def run(tmp_path):
    db = tmp_path / "db.sql"
    db.write_text(SQL, encoding="utf-8")

    def _run(mapping):
        m = tmp_path / "mapping.ttl"
        m.write_text(HEAD + mapping, encoding="utf-8")
        return materialize(str(m), str(db))

    return _run


def emp_map(*poms, subject='rr:template "http://example.com/e/{id}"', table='rr:tableName "e"'):
    body = "".join(f" ; rr:predicateObjectMap [ {p} ]" for p in poms)
    return f"<#E> rr:logicalTable [ {table} ] ; rr:subjectMap [ {subject} ; rr:class ex:E ]{body} ."


def test_subject_class_and_column(run):
    g = run(emp_map('rr:predicate ex:name ; rr:objectMap [ rr:column "name" ]'))
    assert set(g.subjects(RDF.type, EX.E)) == {E["1"], E["2"], E["3"]}
    assert g.value(E["3"], EX.name) == Literal("Åsa")


def test_null_gives_no_triple(run):
    g = run(emp_map('rr:predicate ex:started ; rr:objectMap [ rr:column "started" ]'))
    assert g.value(E["3"], EX.started) is None
    assert len(list(g.objects(None, EX.started))) == 2


def test_null_in_subject_template_skips_row(run):
    g = run(emp_map(subject='rr:template "http://example.com/x/{hired}"'))
    assert len(g) == 2


def test_template_percent_encodes_values_only(run):
    g = run('<#D> rr:logicalTable [ rr:tableName "d" ] ; rr:subjectMap [ rr:template "http://example.com/d/{name}" ] ;'
            ' rr:predicateObjectMap [ rr:predicate ex:p ; rr:object ex:o ] .')
    assert set(g.subjects()) == {D["Research"], URIRef("http://example.com/d/R%26D%2FLabs%202")}


def test_non_ascii_letters_are_kept(run):
    g = run(emp_map(subject='rr:template "http://example.com/e/{name}"'))
    assert URIRef("http://example.com/e/Åsa") in set(g.subjects())


def test_template_literal_and_invalid_iri(run):
    g = run(emp_map('rr:predicate ex:label ; rr:objectMap [ rr:template "{name} ({id})" ; rr:termType rr:Literal ]'))
    assert g.value(E["1"], EX.label) == Literal("Ada (1)")
    with pytest.raises(DataError, match="fixed text"):
        run(emp_map('rr:predicate ex:label ; rr:objectMap [ rr:template "{name} ({id})" ]'))


def test_relative_iri_uses_base(run):
    g = run(emp_map(subject='rr:template "e{id}"'))
    assert URIRef("http://example.com/base/e1") in set(g.subjects())


def test_natural_datatypes(run):
    cols = ["id", "hired", "started", "pay", "rate", "ok", "ts"]
    g = run(emp_map(*[f'rr:predicate ex:{c} ; rr:objectMap [ rr:column "{c}" ]' for c in cols]))
    assert g.value(E["1"], EX.id) == Literal("1", datatype=XSD.integer)
    assert g.value(E["1"], EX.hired) == Literal("2019-03-01", datatype=XSD.date)
    assert g.value(E["1"], EX.started) == Literal("2019-03-01")
    assert g.value(E["1"], EX.pay) == Literal("5200.5", datatype=XSD.decimal)
    assert g.value(E["1"], EX.rate) == Literal(1.5)
    assert g.value(E["1"], EX.ok) == Literal("true", datatype=XSD.boolean)
    assert g.value(E["2"], EX.ok) == Literal("false", datatype=XSD.boolean)
    assert g.value(E["1"], EX.ts) == Literal("2020-01-02T03:04:05", datatype=XSD.dateTime)


def test_datatype_and_language(run):
    g = run(emp_map('rr:predicate ex:s ; rr:objectMap [ rr:column "started" ; rr:datatype xsd:string ]',
                    'rr:predicate ex:n ; rr:objectMap [ rr:column "name" ; rr:language "sv" ]'))
    assert g.value(E["1"], EX.n) == Literal("Ada", lang="sv")
    with pytest.raises(DataError, match="not a valid xsd:date"):
        run(emp_map('rr:predicate ex:s ; rr:objectMap [ rr:column "started" ; rr:datatype xsd:date ]'))


def test_join(run):
    g = run('<#D> rr:logicalTable [ rr:tableName "d" ] ; rr:subjectMap [ rr:template "http://example.com/d/{name}" ] .\n'
            + emp_map('rr:predicate ex:in ; rr:objectMap [ rr:parentTriplesMap <#D> ;'
                      ' rr:joinCondition [ rr:child "d_id" ; rr:parent "id" ] ]'))
    links = set(g.subject_objects(EX["in"]))
    assert links == {(E["1"], D["Research"]), (E["2"], URIRef("http://example.com/d/R%26D%2FLabs%202"))}


def test_self_join_and_same_table_without_condition(run):
    g = run(emp_map('rr:predicate ex:boss ; rr:objectMap [ rr:parentTriplesMap <#E> ;'
                    ' rr:joinCondition [ rr:child "boss" ; rr:parent "id" ] ]',
                    'rr:predicate ex:self ; rr:objectMap [ rr:parentTriplesMap <#E> ]'))
    assert set(g.subject_objects(EX.boss)) == {(E["2"], E["1"]), (E["3"], E["1"])}
    assert set(g.subject_objects(EX.self)) == {(E["1"], E["1"]), (E["2"], E["2"]), (E["3"], E["3"])}


def test_join_without_condition_between_tables_is_an_error(run):
    with pytest.raises(MappingError, match="join condition is required"):
        run('<#D> rr:logicalTable [ rr:tableName "d" ] ; rr:subjectMap [ rr:template "http://example.com/d/{id}" ] .\n'
            + emp_map('rr:predicate ex:in ; rr:objectMap [ rr:parentTriplesMap <#D> ]'))


def test_sql_query_view(run):
    g = run(emp_map('rr:predicate ex:dept ; rr:objectMap [ rr:column "dname" ]',
                    table='rr:sqlQuery """SELECT e.id, d.name AS dname FROM e JOIN d ON e.d_id = d.id"""'))
    assert set(g.subject_objects(EX.dept)) == {(E["1"], Literal("Research")), (E["2"], Literal("R&D/Labs 2"))}


def test_duplicate_column_names_are_an_error(run):
    with pytest.raises(MappingError, match="more than one column named id"):
        run(emp_map(table='rr:sqlQuery "SELECT e.id, d.id FROM e JOIN d ON e.d_id = d.id"'))


def test_unknown_column_is_an_error(run):
    with pytest.raises(MappingError, match="no such column"):
        run(emp_map('rr:predicate ex:n ; rr:objectMap [ rr:column "Name" ]'))


def test_missing_logical_table_is_an_error(run):
    with pytest.raises(MappingError, match="no rr:logicalTable"):
        run('<#E> rr:subjectMap [ rr:template "http://example.com/e/{id}" ] .')


def test_blank_node_subjects_are_shared_by_value(run):
    g = run(emp_map('rr:predicate ex:n ; rr:objectMap [ rr:column "name" ]',
                    subject='rr:template "{d_id}" ; rr:termType rr:BlankNode'))
    subjects = set(g.subjects(EX.n, None))
    assert len(subjects) == 3 and all(isinstance(s, BNode) for s in subjects)
    g2 = run(emp_map(subject='rr:column "d_id" ; rr:termType rr:BlankNode'))
    assert len(set(g2.subjects())) == 3


def test_named_graph_gives_a_dataset(run):
    g = run(emp_map('rr:predicate ex:n ; rr:objectMap [ rr:column "name" ] ; rr:graph ex:G'))
    assert len(g.graph(EX.G)) == 3


JOIN = ('<#D> rr:logicalTable [ rr:tableName "d" ] ; rr:subjectMap [ rr:template "http://example.com/d/{name}" ] .\n'
        + emp_map('rr:predicate ex:name ; rr:objectMap [ rr:column "name" ]',
                  'rr:predicate ex:pay ; rr:objectMap [ rr:column "pay" ]',
                  'rr:predicate ex:full ; rr:objectMap [ rr:template "{name} \\"{id}\\"" ; rr:termType rr:Literal ]',
                  'rr:predicate ex:kind ; rr:object ex:Staff',
                  'rr:predicate ex:in ; rr:objectMap [ rr:parentTriplesMap <#D> ;'
                  ' rr:joinCondition [ rr:child "d_id" ; rr:parent "id" ] ]'))


@pytest.fixture
def view(run, tmp_path):
    def _view(mapping):
        graph = run(mapping)
        return graph, mapping_view(str(tmp_path / "mapping.ttl"), str(tmp_path / "db.sql"))["maps"]

    return _view


def test_view_has_the_same_triples_as_the_graph(view):
    g, maps = view(JOIN)
    turtle = HEAD + "@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .\n" + "".join(
        " ".join(st[k]["text"] for k in ("subject", "predicate", "object")) + " .\n"
        for m in maps for st in m["steps"]
        if st["subject"]["text"] and st["predicate"]["text"] and st["object"]["text"])
    assert set(Graph().parse(data=turtle, format="turtle")) == set(g)
    for m in maps:
        for st in m["steps"]:
            for k in ("subject", "predicate", "object"):
                assert "".join(p["text"] for p in st[k]["pieces"]) == (st[k]["text"] or "")


def test_view_says_which_cells_a_term_uses(view):
    _, maps = view(JOIN)
    steps = {(st["row"], st["predicate"]["text"]): st for m in maps if m["label"] == "<#E>" for st in m["steps"]}
    ada = steps[0, "ex:name"]
    assert ada["subject"]["pieces"] == [
        {"text": "<"}, {"text": "http://example.com/e/"}, {"text": "1", "column": "id"}, {"text": ">"}]
    assert ada["predicate"]["columns"] == [] and ada["object"]["columns"] == ["name"]
    assert steps[2, "ex:pay"]["object"]["nulls"] == ["pay"] and steps[2, "ex:pay"]["object"]["text"] is None
    bo = steps[1, "ex:in"]
    assert bo["join"]["row"] == 1 and bo["join"]["on"] == [{"child": "d_id", "parent": "id", "value": "20"}]
    assert bo["object"]["encoded"] == [["R&D/Labs 2", "R%26D%2FLabs%202"]]
    assert steps[2, "ex:in"]["join"]["row"] is None  # department 99 does not exist


def test_view_of_a_row_with_no_subject(view):
    _, maps = view(emp_map(subject='rr:template "http://example.com/x/{hired}"'))
    [asa] = [st for st in maps[0]["steps"] if st["row"] == 2]
    assert asa["subject"]["nulls"] == ["hired"] and asa["object"] is None
