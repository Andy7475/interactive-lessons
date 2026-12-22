"""A small R2RML processor for the R2RML and SHACL lessons.

R2RML is the W3C language for mapping relational tables to RDF:
https://www.w3.org/TR/r2rml/

The common R2RML processors (morph-kgc, Ontop, RMLMapper) cannot run in a web
page, so these lessons use this file. It reads standard R2RML mapping files.
The same mapping files work with the other processors.

Supported:
  - rr:logicalTable with rr:tableName or rr:sqlQuery
  - subject, predicate, object and graph maps with rr:column, rr:template or
    rr:constant, and the shortcuts rr:subject, rr:predicate, rr:object, rr:graph
  - rr:class, rr:termType, rr:datatype, rr:language
  - rr:parentTriplesMap with zero or more rr:joinCondition
  - natural RDF literals for the declared column types INTEGER, REAL/DOUBLE/FLOAT,
    DECIMAL/NUMERIC, BOOLEAN, DATE, TIMESTAMP/DATETIME and TEXT/VARCHAR
  - percent-encoding of column values in IRI templates
  - named graphs (the result is an rdflib Dataset if any graph map is used)

The database is SQLite, created from a file of SQL statements.

Main functions:
    graph = materialize("mapping.ttl", "db.sql")
    show_mapping("mapping.ttl", "db.sql")   # an interactive picture of rows and triples
"""
import json
import re
import sqlite3
from decimal import Decimal
from typing import NamedTuple

from rdflib import BNode, Dataset, Graph, Literal, URIRef
from rdflib.namespace import RDF, XSD, Namespace

RR = Namespace("http://www.w3.org/ns/r2rml#")
DEFAULT_BASE = "http://example.com/base/"


class MappingError(Exception):
    """The mapping file is not valid R2RML, or it does not match the database."""


class DataError(Exception):
    """A value in the database cannot be turned into a valid RDF term."""


# ---------- The database ----------

# SQLite stores DATE, BOOLEAN and DECIMAL values as text or numbers. The
# converters below keep the declared type of a column, so that a column that
# was declared DATE gives an xsd:date literal, as in other databases.
class _Typed:
    def __init__(self, value, datatype):
        self.value = value
        self.datatype = datatype

    def __str__(self):
        return self.value


def _decode(b):
    return b.decode("utf-8")


def _boolean(b):
    text = _decode(b).strip().lower()
    return _Typed("true" if text in ("1", "true") else "false", XSD.boolean)


def _timestamp(b):
    return _Typed(_decode(b).replace(" ", "T"), XSD.dateTime)


_CONVERTERS = {
    "DATE": lambda b: _Typed(_decode(b), XSD.date),
    "TIMESTAMP": _timestamp,
    "DATETIME": _timestamp,
    "TIME": lambda b: _Typed(_decode(b), XSD.time),
    "BOOLEAN": _boolean,
    "BOOL": _boolean,
    "DECIMAL": lambda b: _Typed(str(Decimal(_decode(b))), XSD.decimal),
    "NUMERIC": lambda b: _Typed(str(Decimal(_decode(b))), XSD.decimal),
}
for _name, _fn in _CONVERTERS.items():
    sqlite3.register_converter(_name, _fn)


def connect(sql_file, keep_types=True):
    """Create an in-memory SQLite database from a file of SQL statements."""
    con = sqlite3.connect(":memory:", detect_types=sqlite3.PARSE_DECLTYPES if keep_types else 0)
    with open(sql_file, encoding="utf-8") as f:
        con.executescript(f.read())
    return con


def show_table(sql_file, query):
    """Print the rows of an SQL query as a table, with the values as SQLite stores them."""
    from tables import print_table
    con = connect(sql_file, keep_types=False)
    cur = con.execute(query)
    print_table(cur.fetchall(), [d[0] for d in cur.description], none="NULL")


# ---------- Reading the mapping ----------

def _one(g, node, prop, where):
    values = list(g.objects(node, prop))
    if len(values) > 1:
        raise MappingError(f"{where} has {len(values)} values for {g.qname(prop)}. It must have one.")
    return values[0] if values else None


def _name(g, node):
    if isinstance(node, URIRef) and "#" in node:
        return "<#" + node.split("#", 1)[1] + ">"
    if isinstance(node, URIRef):
        try:
            return g.qname(node)
        except Exception:
            return f"<{node}>"
    return "a blank node"


class _TermMap:
    """A subject, predicate, object or graph map."""

    def __init__(self, g, node, position, where):
        self.position = position
        self.where = where
        self.column = _one(g, node, RR.column, where)
        self.template = _one(g, node, RR.template, where)
        self.constant = _one(g, node, RR.constant, where)
        kinds = [k for k in ("column", "template", "constant") if getattr(self, k) is not None]
        if len(kinds) != 1:
            found = ", ".join("rr:" + k for k in kinds) or "none of them"
            raise MappingError(f"{where} must have exactly one of rr:column, rr:template or rr:constant. It has {found}.")
        self.datatype = _one(g, node, RR.datatype, where)
        self.language = _one(g, node, RR.language, where)
        term_type = _one(g, node, RR.termType, where)
        self.term_type = self._term_type(term_type)
        if self.term_type != RR.Literal and (self.datatype is not None or self.language is not None):
            raise MappingError(f"{where} has rr:datatype or rr:language, so it makes literals. Its rr:termType must be rr:Literal.")
        if self.datatype is not None and self.language is not None:
            raise MappingError(f"{where} has both rr:datatype and rr:language. A literal can have only one of them.")
        if self.template is not None:
            self.parts = _parse_template(str(self.template), where)

    def _term_type(self, given):
        allowed = {
            "subject": (RR.IRI, RR.BlankNode),
            "predicate": (RR.IRI,),
            "object": (RR.IRI, RR.BlankNode, RR.Literal),
            "graph": (RR.IRI,),
        }[self.position]
        if given is not None:
            if given not in allowed:
                names = ", ".join("rr:" + a.split("#")[1] for a in allowed)
                raise MappingError(f"{self.where}: rr:termType {given} is not allowed here. Allowed: {names}.")
            return given
        if self.constant is not None:
            return RR.Literal if isinstance(self.constant, Literal) else RR.IRI
        if self.position == "object" and (self.column is not None or self.language is not None or self.datatype is not None):
            return RR.Literal
        return RR.IRI

    def columns(self):
        if self.column is not None:
            return [str(self.column)]
        if self.template is not None:
            return [p for kind, p in self.parts if kind == "column"]
        return []

    def generate(self, row, base):
        """Return the RDF term for one row, or None if a column value is NULL."""
        if self.constant is not None:
            return self.constant
        if self.column is not None:
            value = row[str(self.column)]
            if value is None:
                return None
            if self.term_type == RR.Literal:
                return self._literal(value)
            text = str(value)
        else:
            pieces = []
            for kind, part in self.parts:
                if kind == "text":
                    pieces.append(part)
                    continue
                value = row[part]
                if value is None:
                    return None
                text_value = _natural_text(value)
                pieces.append(_iri_safe(text_value) if self.term_type == RR.IRI else text_value)
            text = "".join(pieces)
            if self.term_type == RR.Literal:
                return self._literal(text)
        if self.term_type == RR.BlankNode:
            return BNode(_bnode_id(text))
        if not re.match(r"^[A-Za-z][A-Za-z0-9+.-]*:", text):
            text = base + text  # relative IRI: R2RML joins it to the base IRI as text
        if re.search(r'[\s<>"{}|^`\\]', text):
            if self.template is not None:
                why = ("Column values in a template are percent-encoded, but the fixed text of the template is not. "
                       "A template makes an IRI unless the map has rr:termType rr:Literal, rr:datatype or rr:language.")
            else:
                why = "Values from rr:column are used as they are, with no percent-encoding."
            raise DataError(f"{self.where} made the IRI <{text}>, which is not valid: it contains a space or a character such as < > \" {{ }}. {why}")
        return URIRef(text)

    def _literal(self, value):
        if self.language is not None:
            return Literal(_natural_text(value), lang=str(self.language))
        if self.datatype is not None:
            lit = Literal(_natural_text(value), datatype=self.datatype)
            if lit.ill_typed:
                raise DataError(f"{self.where}: the value {_natural_text(value)!r} is not a valid {_name_xsd(self.datatype)}.")
            return lit
        return _natural_literal(value)


def _name_xsd(dt):
    return "xsd:" + str(dt).split("#")[1] if str(dt).startswith(str(XSD)) else f"<{dt}>"


def _parse_template(template, where):
    parts, buf, i = [], "", 0
    while i < len(template):
        c = template[i]
        if c == "\\" and i + 1 < len(template):
            buf += template[i + 1]
            i += 2
            continue
        if c == "{":
            end = template.find("}", i)
            if end == -1:
                raise MappingError(f"{where}: the template {template!r} has a {{ with no }}.")
            if buf:
                parts.append(("text", buf))
                buf = ""
            parts.append(("column", template[i + 1:end]))
            i = end + 1
            continue
        if c == "}":
            raise MappingError(f"{where}: the template {template!r} has a }} with no {{.")
        buf += c
        i += 1
    if buf:
        parts.append(("text", buf))
    return parts


def _iri_safe(text):
    # R2RML 7.3: keep the characters of RFC 3987 'iunreserved', percent-encode the rest.
    out = []
    for ch in text:
        if ch.isascii() and (ch.isalnum() or ch in "-._~"):
            out.append(ch)
        elif not ch.isascii() and ord(ch) >= 0xA0:
            out.append(ch)
        else:
            out.extend(f"%{b:02X}" for b in ch.encode("utf-8"))
    return "".join(out)


def _bnode_id(text):
    return "b" + "".join(c if c.isalnum() else f"_{ord(c):x}_" for c in text)


def _natural_text(value):
    if isinstance(value, _Typed):
        return value.value
    if isinstance(value, float):
        return repr(value)
    if isinstance(value, bytes):
        return value.hex().upper()
    return str(value)


def _natural_literal(value):
    if isinstance(value, _Typed):
        return Literal(value.value, datatype=value.datatype)
    if isinstance(value, bool):
        return Literal("true" if value else "false", datatype=XSD.boolean)
    if isinstance(value, int):
        return Literal(str(value), datatype=XSD.integer)
    if isinstance(value, float):
        return Literal(value, datatype=XSD.double)
    if isinstance(value, bytes):
        return Literal(value.hex().upper(), datatype=XSD.hexBinary)
    return Literal(str(value))


class _TriplesMap:
    def __init__(self, g, node):
        self.node = node
        self.label = _name(g, node)
        where = f"Triples map {self.label}"
        table = _one(g, node, RR.logicalTable, where)
        if table is None:
            raise MappingError(f"{where} has no rr:logicalTable.")
        name = _one(g, table, RR.tableName, where + " rr:logicalTable")
        query = _one(g, table, RR.sqlQuery, where + " rr:logicalTable")
        if (name is None) == (query is None):
            raise MappingError(f"{where}: rr:logicalTable must have exactly one of rr:tableName or rr:sqlQuery.")
        if name is not None:
            ident = str(name)
            if not re.fullmatch(r'"[^"]+"|[A-Za-z_][A-Za-z0-9_]*', ident):
                raise MappingError(f"{where}: rr:tableName {ident!r} is not a table name. To use SQL, write rr:sqlQuery instead.")
            self.sql = f"SELECT * FROM {ident}"
            self.table_name = ident.strip('"')
        else:
            self.sql = str(query).strip().rstrip(";")
            self.table_name = None  # the logical table is an SQL query

        subject_nodes = list(g.objects(node, RR.subjectMap))
        subject_consts = list(g.objects(node, RR.subject))
        if len(subject_nodes) + len(subject_consts) != 1:
            raise MappingError(f"{where} must have exactly one rr:subjectMap. It has {len(subject_nodes) + len(subject_consts)}.")
        if subject_nodes:
            sm = subject_nodes[0]
            self.subject = _TermMap(g, sm, "subject", f"The subject map of {self.label}")
            self.classes = list(g.objects(sm, RR["class"]))
            self.subject_graphs = _graph_maps(g, sm, f"The subject map of {self.label}")
        else:
            self.subject = _ConstantMap(subject_consts[0])
            self.classes, self.subject_graphs = [], []
        for c in self.classes:
            if not isinstance(c, URIRef):
                raise MappingError(f"{where}: rr:class must be an IRI. It is {c!r}.")

        self.poms = []
        for k, pom in enumerate(g.objects(node, RR.predicateObjectMap), start=1):
            pwhere = f"A predicate-object map of {self.label}"
            preds = [_ConstantMap(p) for p in g.objects(pom, RR.predicate)]
            preds += [_TermMap(g, p, "predicate", pwhere + " (rr:predicateMap)") for p in g.objects(pom, RR.predicateMap)]
            if not preds:
                raise MappingError(f"{pwhere} has no rr:predicate or rr:predicateMap.")
            objs, refs = [], []
            for o in g.objects(pom, RR.object):
                objs.append(_ConstantMap(o))
            for om in g.objects(pom, RR.objectMap):
                parent = _one(g, om, RR.parentTriplesMap, pwhere)
                if parent is not None:
                    joins = []
                    for jc in g.objects(om, RR.joinCondition):
                        child = _one(g, jc, RR.child, pwhere + " rr:joinCondition")
                        par = _one(g, jc, RR.parent, pwhere + " rr:joinCondition")
                        if child is None or par is None:
                            raise MappingError(f"{pwhere}: each rr:joinCondition needs one rr:child and one rr:parent.")
                        joins.append((str(child), str(par)))
                    refs.append((parent, joins))
                else:
                    objs.append(_TermMap(g, om, "object", pwhere + " (rr:objectMap)"))
            if not objs and not refs:
                raise MappingError(f"{pwhere} has no rr:object or rr:objectMap.")
            self.poms.append((preds, objs, refs, _graph_maps(g, pom, pwhere)))


class _ConstantMap:
    def __init__(self, value):
        self.constant = value
        self.term_type = RR.Literal if isinstance(value, Literal) else RR.IRI

    def columns(self):
        return []

    def generate(self, row, base):
        return self.constant


def _graph_maps(g, node, where):
    maps = [_ConstantMap(x) for x in g.objects(node, RR.graph)]
    maps += [_TermMap(g, x, "graph", where + " (rr:graphMap)") for x in g.objects(node, RR.graphMap)]
    return maps


def _rows(con, sql, label):
    try:
        cur = con.execute(sql)
    except sqlite3.Error as e:
        raise MappingError(f"The SQL of {label} failed: {e}\nSQL: {sql}") from None
    names = [d[0] for d in cur.description]
    if len(set(names)) != len(names):
        dup = sorted({n for n in names if names.count(n) > 1})
        raise MappingError(f"The SQL of {label} returns more than one column named {', '.join(dup)}. Give each column a different name with AS.")
    return names, [dict(zip(names, r)) for r in cur.fetchall()]


def _check_columns(term_map, names, label):
    for col in term_map.columns():
        if col not in names:
            raise MappingError(
                f"{term_map.where} uses the column {col!r}, but the logical table of {label} has no such column. "
                f"Its columns are: {', '.join(names)}. Column names must match exactly, including upper and lower case."
            )


class _Step(NamedTuple):
    """One attempt to make a triple from one row. A term is None if it could not be made."""
    tm: _TriplesMap
    row_no: int
    s: object
    p: object = None
    o: object = None
    p_map: object = None
    o_map: object = None        # None for rr:class and for joins
    order: int = -1             # the position of the predicate-object map. -1 for rr:class
    graphs: tuple = ()          # graph IRIs. Empty for the default graph
    parent: object = None       # joins only: the parent triples map
    parent_row_no: object = None  # joins only: None if no parent row matches
    joins: tuple = ()           # joins only: (child column, parent column) pairs


def _read(mapping, database):
    """Read a mapping file and the logical table of each triples map in it."""
    mg = Graph().parse(mapping, format="turtle")
    con = connect(database)
    nodes = (set(mg.subjects(RR.logicalTable, None)) | set(mg.subjects(RDF.type, RR.TriplesMap))
             | set(mg.subjects(RR.subjectMap, None)) | set(mg.subjects(RR.subject, None)))
    if not nodes:
        raise MappingError("The mapping has no triples maps. A triples map has an rr:logicalTable.")
    maps = {n: _TriplesMap(mg, n) for n in sorted(nodes, key=str)}
    tables = {n: _rows(con, tm.sql, tm.label) for n, tm in maps.items()}
    return mg, maps, tables


def _steps(mg, maps, tables, base):
    """Apply every triples map to every row, and yield one _Step for each triple, made or not made."""
    for tm in maps.values():
        names, rows = tables[tm.node]
        _check_columns(tm.subject, names, tm.label)
        for preds, objs, _refs, gms in tm.poms:
            for m in preds + objs + gms:
                _check_columns(m, names, tm.label)
        for row_no, row in enumerate(rows):
            s = tm.subject.generate(row, base)
            if s is None:
                yield _Step(tm, row_no, None)
                continue
            sgraphs = [m.generate(row, base) for m in tm.subject_graphs]
            for c in tm.classes:
                yield _Step(tm, row_no, s, RDF.type, c, graphs=tuple(sgraphs))
            for order, (preds, objs, _refs, gms) in enumerate(tm.poms):
                graphs = tuple(sgraphs + [m.generate(row, base) for m in gms])
                for pm in preds:
                    p = pm.generate(row, base)
                    for om in objs:
                        yield _Step(tm, row_no, s, p, om.generate(row, base), pm, om, order, graphs)

        # Referencing object maps: join the child rows with the parent rows.
        for order, (preds, _objs, refs, gms) in enumerate(tm.poms):
            for parent_node, joins in refs:
                if parent_node not in maps:
                    raise MappingError(f"{tm.label} has rr:parentTriplesMap {_name(mg, parent_node)}, which is not a triples map in this file.")
                parent = maps[parent_node]
                if not joins and parent.sql != tm.sql:
                    raise MappingError(
                        f"{tm.label} refers to {parent.label} with rr:parentTriplesMap, but has no rr:joinCondition. "
                        "The two logical tables are different, so a join condition is required."
                    )
                pnames, prows = tables[parent_node]
                _check_columns(parent.subject, pnames, parent.label)
                for child_col, parent_col in joins:
                    if child_col not in names:
                        raise MappingError(f"The rr:child column {child_col!r} is not in the logical table of {tm.label} (the map that contains the join). Its columns are: {', '.join(names)}.")
                    if parent_col not in pnames:
                        raise MappingError(f"The rr:parent column {parent_col!r} is not in the logical table of {parent.label} (the rr:parentTriplesMap). Its columns are: {', '.join(pnames)}.")
                for row_no, crow in enumerate(rows):
                    s = tm.subject.generate(crow, base)
                    if s is None:
                        continue
                    graphs = tuple(m.generate(crow, base) for m in tm.subject_graphs + gms)
                    if joins:
                        matches = [k for k, prow in enumerate(prows)
                                   if all(crow[cc] is not None and prow[pc] is not None and str(crow[cc]) == str(prow[pc])
                                          for cc, pc in joins)]
                    else:
                        matches = [row_no]
                    for pm in preds:
                        p = pm.generate(crow, base)
                        for k in matches or [None]:
                            o = None if k is None else parent.subject.generate(prows[k], base)
                            yield _Step(tm, row_no, s, p, o, pm, None, order, graphs, parent, k, tuple(joins))


def materialize(mapping="mapping.ttl", database="db.sql", base=DEFAULT_BASE):
    """Run an R2RML mapping on a database and return the RDF as an rdflib Graph.

    mapping:  the path of an R2RML mapping file in Turtle.
    database: the path of a file of SQL statements that create the tables.
    base:     the base IRI for templates that do not make an absolute IRI.
    """
    mg, maps, tables = _read(mapping, database)
    quads = []  # (s, p, o, graph IRI or None for the default graph)
    for step in _steps(mg, maps, tables, base):
        if step.s is None or step.p is None or step.o is None:
            continue
        if not step.graphs:
            quads.append((step.s, step.p, step.o, None))
        for gt in step.graphs:
            if gt is not None:
                quads.append((step.s, step.p, step.o, None if gt == RR.defaultGraph else gt))

    # A Graph, or a Dataset if any triple is in a named graph.
    named = any(q[3] is not None for q in quads)
    out = Dataset() if named else Graph()
    # Use the prefixes of the mapping file, except the R2RML ones.
    for prefix, ns in mg.namespaces():
        if str(ns) != str(RR):
            out.bind(prefix, ns, replace=True)
    for s_, p_, o_, g_ in quads:
        if named:
            (out.graph(g_) if g_ is not None else out.default_graph).add((s_, p_, o_))
        else:
            out.add((s_, p_, o_))
    return out


def show(graph):
    """Print a graph as Turtle, with the triples in a fixed order."""
    text = graph.serialize(format="turtle")
    print(text.strip() if text.strip() else "(no triples)")


# ---------- The picture of a mapping ----------

def _short(mg, term):
    """A term from the mapping file, as it is written in Turtle."""
    if isinstance(term, URIRef):
        for prefix, ns in mg.namespaces():
            local = term[len(ns):]
            if prefix and term.startswith(ns) and re.fullmatch(r"[A-Za-z_][\w-]*", local):
                return f"{prefix}:{local}"
        return term.n3()
    if isinstance(term, Literal) and term.datatype is not None:
        return Literal(str(term)).n3() + "^^" + _short(mg, term.datatype)
    return term.n3()


def _rule(mg, term_map, short_form):
    """The text of a term map in the mapping file, for example rr:column "email"."""
    if isinstance(term_map, _ConstantMap):
        return f"{short_form} {_short(mg, term_map.constant)}"
    if term_map.constant is not None:
        return f"rr:constant {_short(mg, term_map.constant)}"
    kind = "column" if term_map.column is not None else "template"
    text = f"rr:{kind} {Literal(str(getattr(term_map, kind))).n3()}"
    if term_map.datatype is not None:
        text += f" ; rr:datatype {_short(mg, term_map.datatype)}"
    if term_map.language is not None:
        text += f" ; rr:language {Literal(str(term_map.language)).n3()}"
    default = _TermMap._term_type(term_map, None)
    if term_map.term_type != default:
        text += f" ; rr:termType rr:{str(term_map.term_type).split('#')[1]}"
    return text


def _term_view(mg, term, term_map, row, short_form):
    """Describe one term: its text, the rule in the mapping, and the cells it was made from.

    "pieces" splits the text into parts. A part with "column" came from that cell. Other parts are fixed text.
    """
    columns = list(dict.fromkeys(term_map.columns()))
    view = {"rule": _rule(mg, term_map, short_form), "columns": columns,
            "nulls": [c for c in columns if row[c] is None], "text": None, "pieces": [], "encoded": []}
    if term is None:
        return view
    if not columns:
        view["text"] = _short(mg, term)
        view["pieces"] = [{"text": view["text"]}]
        return view
    text = term.n3() if not (isinstance(term, Literal) and term.datatype) else (
        Literal(str(term)).n3() + "^^" + _short(mg, term.datatype))
    parts = term_map.parts if term_map.template is not None else [("column", columns[0])]
    middle = []
    for kind, part in parts:
        if kind == "text":
            middle.append({"text": part})
            continue
        raw = _natural_text(row[part])
        used = _iri_safe(raw) if term_map.template is not None and isinstance(term, URIRef) else raw
        if used != raw:
            view["encoded"].append([raw, used])
        middle.append({"text": used, "column": part})
    # The text around the parts: < >, quotes, a datatype or language, or the base IRI.
    joined = "".join(m["text"] for m in middle)
    before, found, after = text.partition(joined)
    if joined and found:
        pieces = [{"text": before}, *middle, {"text": after}]
    else:  # for example a literal with escaped characters
        pieces = [{"text": text, "column": columns[0]}]
    view["text"] = text
    view["pieces"] = [x for x in pieces if x["text"]]
    return view


def _table_view(tm, table):
    names, rows = table
    return {"name": tm.table_name, "columns": names,
            "rows": [[None if v is None else _natural_text(v) for v in row.values()] for row in rows]}


def mapping_view(mapping="mapping.ttl", database="db.sql", base=DEFAULT_BASE):
    """Return the rows of each logical table and how each triple was made from them, as plain dicts and lists."""
    mg, maps, tables = _read(mapping, database)
    views = {n: {"label": tm.label, "table": _table_view(tm, tables[n]), "steps": []} for n, tm in maps.items()}
    ordered = sorted(_steps(mg, maps, tables, base), key=lambda x: (x.row_no, x.order))  # keeps the order of equal items
    for step in ordered:
        tm = step.tm
        row = tables[tm.node][1][step.row_no]
        item = {"row": step.row_no, "subject": _term_view(mg, step.s, tm.subject, row, "rr:subject"),
                "predicate": None, "object": None, "join": None}
        views[tm.node]["steps"].append(item)
        if step.s is None:
            continue
        if step.p_map is None:  # rr:class
            item["predicate"] = _term_view(mg, step.p, _ConstantMap(RDF.type), row, "")
            item["predicate"]["rule"] = "rr:class"
            item["object"] = _term_view(mg, step.o, _ConstantMap(step.o), row, "rr:class")
            continue
        item["predicate"] = _term_view(mg, step.p, step.p_map, row, "rr:predicate")
        if step.parent is None:
            item["object"] = _term_view(mg, step.o, step.o_map, row, "rr:object")
            continue
        parent, k = step.parent, step.parent_row_no
        names, prows = tables[parent.node]
        item["join"] = {"parent": parent.label, "table": _table_view(parent, tables[parent.node]), "row": k,
                        "on": [{"child": c, "parent": p, "value": None if row[c] is None else _natural_text(row[c])}
                               for c, p in step.joins]}
        if k is not None:
            item["object"] = _term_view(mg, step.o, parent.subject, prows[k], "rr:subject")
        else:
            item["object"] = {"rule": _rule(mg, parent.subject, "rr:subject"), "columns": parent.subject.columns(),
                              "nulls": [], "text": None, "pieces": [], "encoded": []}
    return {"maps": list(views.values())}


def show_mapping(mapping="mapping.ttl", database="db.sql", first=None):
    """Show an interactive picture of a mapping: the table rows, and the triples made from each row.

    first: the name of the triples map to show first, for example "EmployeeMap".

    It prints the data in a ```visual block, which the lesson page shows as a picture (js/mapping-view.js).
    """
    data = mapping_view(mapping, database)
    if first is not None:
        data["maps"].sort(key=lambda m: m["label"] != f"<#{first}>")
    print("```visual mapping")
    print(json.dumps(data, ensure_ascii=False))
    print("```")
