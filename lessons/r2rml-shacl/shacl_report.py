"""Helpers for the SHACL lessons: print a pyshacl validation report in a short form.

    show_results(report)   prints sh:conforms and one line for each result
    report_rows(report)    returns a sorted list of (focus node, path, constraint component)
"""
import logging

from rdflib import BNode, Graph, Literal, Namespace, URIRef
from rdflib.collection import Collection
from rdflib.namespace import RDF, SH, XSD

# rdflib logs a warning for each ill-typed literal. The lessons show these literals on purpose.
logging.getLogger("rdflib").setLevel(logging.ERROR)

EX = Namespace("http://example.com/ns#")
EMP = Namespace("http://example.com/emp/")
DEPT = Namespace("http://example.com/dept/")
PROJ = Namespace("http://example.com/project/")
CUSTOMER = Namespace("http://example.com/customer/")
ORDER = Namespace("http://example.com/order/")

_names = Graph()
for _p, _n in [("ex", EX), ("emp", EMP), ("dept", DEPT), ("project", PROJ), ("customer", CUSTOMER), ("order", ORDER), ("sh", SH), ("xsd", XSD), ("rdf", RDF)]:
    _names.bind(_p, _n)


def short(term, graph=None):
    """A term as text with a prefix, for example emp:3 or ex:name. None gives "-".

    With the graph that contains it, a property path is shown in SPARQL form:
    ^ex:worksIn for an inverse path, ex:a/ex:b for a sequence path.
    """
    if term is None:
        return "-"
    if isinstance(term, (URIRef, Literal)):
        return term.n3(_names.namespace_manager)
    if isinstance(term, BNode) and graph is not None:
        inverse = graph.value(term, SH.inversePath)
        if inverse is not None:
            return "^" + short(inverse, graph)
        if graph.value(term, RDF.first) is not None:
            return "/".join(short(t, graph) for t in Collection(graph, term))
    return term.n3()


def report_rows(report):
    """One (focus node, path, constraint component) tuple for each result, sorted."""
    rows = []
    for r in report.objects(None, SH.result):
        rows.append((short(report.value(r, SH.focusNode)),
                     short(report.value(r, SH.resultPath), report),
                     short(report.value(r, SH.sourceConstraintComponent))))
    return sorted(rows)


def show_results(report):
    """Print sh:conforms, then one line for each result: focus node, path, constraint and message."""
    for node in report.subjects(RDF.type, SH.ValidationReport):
        print("conforms:", report.value(node, SH.conforms))
    lines = []
    for r in report.objects(None, SH.result):
        component = short(report.value(r, SH.sourceConstraintComponent)).replace("ConstraintComponent", "")
        severity = report.value(r, SH.resultSeverity)
        mark = "" if severity == SH.Violation else f" [{short(severity)}]"
        lines.append(f"{short(report.value(r, SH.focusNode)):10} {short(report.value(r, SH.resultPath), report):14} "
                     f"{component:16} {report.value(r, SH.resultMessage)}{mark}")
    print("\n".join(sorted(lines)) or "(no results)")
