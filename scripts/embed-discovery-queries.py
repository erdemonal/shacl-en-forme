#!/usr/bin/env python3
"""Embed discovery search executions from CSV into stats.jsonld and extend the vocabulary."""

from __future__ import annotations

import csv
import json
from pathlib import Path

from rdflib import Graph, Literal, Namespace, RDF, RDFS, OWL, XSD
from rdflib.namespace import DCTERMS, SKOS

ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "supplementary/discovery_queries.csv"
STATS_PATH = ROOT / "docs/data/stats.jsonld"
VOCAB_TTL = ROOT / "docs/vocab/index.ttl"
VOCAB_RDF = ROOT / "docs/vocab/index.rdf"
VOCAB_JSONLD = ROOT / "docs/vocab/index.jsonld"
SEF = Namespace("https://w3id.org/shacl-en-forme/vocab#")

FAMILY_LABELS = {
    "broad_text": "Broad text",
    "canonical_namespace": "Canonical namespace",
    "repository_topic": "Repository topic",
    "shacl_class_name": "SHACL class name",
    "shacl_full_iri": "SHACL full IRI",
    "shacl_term": "SHACL term",
}
ENDPOINT_LABELS = {
    "code": "Code search",
    "repository": "Repository search",
}
API_STATUS_LABELS = {
    "ok": "OK",
    "truncated": "Truncated",
    "split": "Split",
}
TRUNCATION_LABELS = {
    "result_ceiling": "Result ceiling",
}


def concept_iri(kind: str, value: str):
    if kind == "family":
        return SEF[f"discovery_family_{value}"]
    if kind == "endpoint":
        return SEF[f"discovery_endpoint_{value}"]
    if kind == "api":
        return SEF[f"discovery_api_{value}"]
    if kind == "truncation":
        return SEF[f"discovery_truncation_{value}"]
    raise ValueError(kind)


def boolish(value: str) -> bool:
    return value.strip().lower() == "true"


def load_rows():
    with CSV_PATH.open(newline="", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    expected = [
        "query_id",
        "query_text",
        "query_family",
        "endpoint",
        "partition",
        "executed_at",
        "result_count_reported",
        "pages_retrieved",
        "incomplete_results",
        "potentially_truncated",
        "truncation_reason",
        "api_status",
    ]
    if not rows:
        raise SystemExit("discovery_queries.csv is empty")
    if list(rows[0].keys()) != expected:
        raise SystemExit(f"Unexpected CSV columns: {list(rows[0].keys())}")
    if len(rows) != 252:
        raise SystemExit(f"Expected 252 rows, found {len(rows)}")
    code = sum(1 for r in rows if r["endpoint"] == "code")
    repo = sum(1 for r in rows if r["endpoint"] == "repository")
    trunc_code = sum(
        1
        for r in rows
        if r["endpoint"] == "code" and boolish(r["potentially_truncated"])
    )
    trunc_repo = sum(
        1
        for r in rows
        if r["endpoint"] == "repository" and boolish(r["potentially_truncated"])
    )
    if (code, repo, trunc_code, trunc_repo) != (210, 42, 33, 20):
        raise SystemExit(
            f"Unexpected counts code={code} repo={repo} "
            f"trunc_code={trunc_code} trunc_repo={trunc_repo}"
        )
    return rows, trunc_repo


def execution_record(row: dict) -> dict:
    rec = {
        "@type": "DiscoveryQueryExecution",
        "query_id": row["query_id"],
        "query_text": row["query_text"],
        "query_family": str(concept_iri("family", row["query_family"])),
        "endpoint": str(concept_iri("endpoint", row["endpoint"])),
        "partition": row["partition"],
        "executed_at": {
            "@value": row["executed_at"],
            "@type": "xsd:dateTime",
        },
        "result_count_reported": int(row["result_count_reported"]),
        "pages_retrieved": int(row["pages_retrieved"]),
        "incomplete_results": boolish(row["incomplete_results"]),
        "potentially_truncated": boolish(row["potentially_truncated"]),
        "api_status": str(concept_iri("api", row["api_status"])),
    }
    reason = row["truncation_reason"].strip()
    if reason:
        rec["truncation_reason"] = str(concept_iri("truncation", reason))
    return rec


def update_stats(rows, trunc_repo: int) -> None:
    doc = json.loads(STATS_PATH.read_text(encoding="utf-8"))
    ctx = doc["@context"]
    ctx["DiscoveryQueryExecution"] = "sef:DiscoveryQueryExecution"
    ctx["discovery_query_execution"] = {
        "@id": "sef:discovery_query_execution",
        "@container": "@set",
    }
    ctx["query_id"] = {"@id": "sef:query_id"}
    ctx["query_text"] = {"@id": "sef:query_text"}
    ctx["query_family"] = {"@id": "sef:query_family", "@type": "@id"}
    ctx["endpoint"] = {"@id": "sef:endpoint", "@type": "@id"}
    ctx["partition"] = {"@id": "sef:partition"}
    ctx["executed_at"] = {"@id": "sef:executed_at", "@type": "xsd:dateTime"}
    ctx["result_count_reported"] = {
        "@id": "sef:result_count_reported",
        "@type": "xsd:integer",
    }
    ctx["pages_retrieved"] = {
        "@id": "sef:pages_retrieved",
        "@type": "xsd:integer",
    }
    ctx["incomplete_results"] = {
        "@id": "sef:incomplete_results",
        "@type": "xsd:boolean",
    }
    ctx["potentially_truncated"] = {
        "@id": "sef:potentially_truncated",
        "@type": "xsd:boolean",
    }
    ctx["truncation_reason"] = {
        "@id": "sef:truncation_reason",
        "@type": "@id",
    }
    ctx["api_status"] = {"@id": "sef:api_status", "@type": "@id"}
    ctx["repository_search_executions_at_result_limit"] = {
        "@id": "sef:repository_search_executions_at_result_limit",
        "@type": "xsd:integer",
    }

    graph = doc["@graph"]
    dataset = next(
        node
        for node in graph
        if isinstance(node, dict)
        and node.get("@id") == "https://w3id.org/shacl-en-forme/data/stats.jsonld"
    )
    coverage = dataset["has_coverage"]
    coverage["repository_search_executions_at_result_limit"] = trunc_repo
    coverage["discovery_query_execution"] = [execution_record(r) for r in rows]

    # Ensure controlled vocabulary concepts referenced by the dataset are present.
    concepts = []
    for value, label in FAMILY_LABELS.items():
        concepts.append(
            {
                "@id": str(concept_iri("family", value)),
                "@type": "Concept",
                "prefLabel": {"@value": label, "@language": "en"},
                "inScheme": str(SEF.DiscoveryQueryFamilyScheme),
            }
        )
    for value, label in ENDPOINT_LABELS.items():
        concepts.append(
            {
                "@id": str(concept_iri("endpoint", value)),
                "@type": "Concept",
                "prefLabel": {"@value": label, "@language": "en"},
                "inScheme": str(SEF.DiscoverySearchEndpointScheme),
            }
        )
    for value, label in API_STATUS_LABELS.items():
        concepts.append(
            {
                "@id": str(concept_iri("api", value)),
                "@type": "Concept",
                "prefLabel": {"@value": label, "@language": "en"},
                "inScheme": str(SEF.DiscoveryApiStatusScheme),
            }
        )
    for value, label in TRUNCATION_LABELS.items():
        concepts.append(
            {
                "@id": str(concept_iri("truncation", value)),
                "@type": "Concept",
                "prefLabel": {"@value": label, "@language": "en"},
                "inScheme": str(SEF.DiscoveryTruncationReasonScheme),
            }
        )
    schemes = [
        {
            "@id": str(SEF.DiscoveryQueryFamilyScheme),
            "@type": "ConceptScheme",
            "prefLabel": {
                "@value": "Discovery query family scheme",
                "@language": "en",
            },
        },
        {
            "@id": str(SEF.DiscoverySearchEndpointScheme),
            "@type": "ConceptScheme",
            "prefLabel": {
                "@value": "Discovery search endpoint scheme",
                "@language": "en",
            },
        },
        {
            "@id": str(SEF.DiscoveryApiStatusScheme),
            "@type": "ConceptScheme",
            "prefLabel": {
                "@value": "Discovery API status scheme",
                "@language": "en",
            },
        },
        {
            "@id": str(SEF.DiscoveryTruncationReasonScheme),
            "@type": "ConceptScheme",
            "prefLabel": {
                "@value": "Discovery truncation reason scheme",
                "@language": "en",
            },
        },
    ]
    # Drop previous discovery concept nodes if re-run.
    drop_ids = {
        c["@id"] for c in concepts
    } | {s["@id"] for s in schemes}
    doc["@graph"] = [
        node
        for node in graph
        if not (isinstance(node, dict) and node.get("@id") in drop_ids)
    ] + schemes + concepts

    STATS_PATH.write_text(
        json.dumps(doc, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


DISCOVERY_VOCAB_MARKER = "# Discovery query executions"

DISCOVERY_VOCAB_TTL = """
# Discovery query executions
#
:DiscoveryQueryExecution a rdfs:Class ;
    rdfs:label "Discovery query execution"@en ;
    rdfs:comment "One GitHub code or repository search execution recorded during dataset discovery, including the query text, reported result counts, pagination, and truncation status. Reported result counts are search-hit totals from the GitHub API, not counts of distinct repositories."@en .

:discovery_query_execution a rdf:Property ;
    rdfs:label "discovery query execution"@en ;
    rdfs:comment "Links dataset coverage to one recorded GitHub discovery search execution."@en ;
    rdfs:range :DiscoveryQueryExecution .

:query_id a rdf:Property ;
    rdfs:label "query id"@en ;
    rdfs:comment "Stable identifier of a discovery search execution."@en ;
    rdfs:range xsd:string .

:query_text a rdf:Property ;
    rdfs:label "query text"@en ;
    rdfs:comment "Exact GitHub search query string that was executed."@en ;
    rdfs:range xsd:string .

:query_family a rdf:Property ;
    rdfs:label "query family"@en ;
    rdfs:comment "Discovery query family used to generate the search string."@en ;
    rdfs:range skos:Concept .

:endpoint a rdf:Property ;
    rdfs:label "endpoint"@en ;
    rdfs:comment "GitHub search endpoint used for the execution (code or repository). Repository search partitioning is recorded in partition and must not be confused with truncated code searches."@en ;
    rdfs:range skos:Concept .

:partition a rdf:Property ;
    rdfs:label "partition"@en ;
    rdfs:comment "Partition key applied to the search execution, such as stream or extension constraints."@en ;
    rdfs:range xsd:string .

:executed_at a rdf:Property ;
    rdfs:label "executed at"@en ;
    rdfs:comment "UTC timestamp when the discovery search execution finished."@en ;
    rdfs:range xsd:dateTime .

:result_count_reported a rdf:Property ;
    rdfs:label "result count reported"@en ;
    rdfs:comment "Result count reported by the GitHub search API for the execution. This is not a count of distinct repositories."@en ;
    rdfs:range xsd:integer .

:pages_retrieved a rdf:Property ;
    rdfs:label "pages retrieved"@en ;
    rdfs:comment "Number of result pages retrieved for the execution."@en ;
    rdfs:range xsd:integer .

:incomplete_results a rdf:Property ;
    rdfs:label "incomplete results"@en ;
    rdfs:comment "Whether GitHub marked the search response as having incomplete results."@en ;
    rdfs:range xsd:boolean .

:potentially_truncated a rdf:Property ;
    rdfs:label "potentially truncated"@en ;
    rdfs:comment "Whether the execution may be truncated relative to the full GitHub result set, for example by the code-search result ceiling or repository-search splitting."@en ;
    rdfs:range xsd:boolean .

:truncation_reason a rdf:Property ;
    rdfs:label "truncation reason"@en ;
    rdfs:comment "Reason a discovery search execution is marked as potentially truncated."@en ;
    rdfs:range skos:Concept .

:api_status a rdf:Property ;
    rdfs:label "API status"@en ;
    rdfs:comment "GitHub API status recorded for the discovery search execution (ok, truncated, or split)."@en ;
    rdfs:range skos:Concept .

:repository_search_executions_at_result_limit a rdf:Property ;
    rdfs:label "repository search executions at result limit"@en ;
    rdfs:comment "Number of repository search executions that were split or otherwise treated as potentially truncated during discovery. Distinct from code_search_executions_at_result_limit."@en ;
    rdfs:range xsd:integer .

:DiscoveryQueryFamilyScheme a skos:ConceptScheme ;
    skos:prefLabel "Discovery query family scheme"@en .

:discovery_family_broad_text a skos:Concept ;
    skos:inScheme :DiscoveryQueryFamilyScheme ;
    skos:prefLabel "Broad text"@en .

:discovery_family_canonical_namespace a skos:Concept ;
    skos:inScheme :DiscoveryQueryFamilyScheme ;
    skos:prefLabel "Canonical namespace"@en .

:discovery_family_repository_topic a skos:Concept ;
    skos:inScheme :DiscoveryQueryFamilyScheme ;
    skos:prefLabel "Repository topic"@en .

:discovery_family_shacl_class_name a skos:Concept ;
    skos:inScheme :DiscoveryQueryFamilyScheme ;
    skos:prefLabel "SHACL class name"@en .

:discovery_family_shacl_full_iri a skos:Concept ;
    skos:inScheme :DiscoveryQueryFamilyScheme ;
    skos:prefLabel "SHACL full IRI"@en .

:discovery_family_shacl_term a skos:Concept ;
    skos:inScheme :DiscoveryQueryFamilyScheme ;
    skos:prefLabel "SHACL term"@en .

:DiscoverySearchEndpointScheme a skos:ConceptScheme ;
    skos:prefLabel "Discovery search endpoint scheme"@en .

:discovery_endpoint_code a skos:Concept ;
    skos:inScheme :DiscoverySearchEndpointScheme ;
    skos:prefLabel "Code search"@en .

:discovery_endpoint_repository a skos:Concept ;
    skos:inScheme :DiscoverySearchEndpointScheme ;
    skos:prefLabel "Repository search"@en .

:DiscoveryApiStatusScheme a skos:ConceptScheme ;
    skos:prefLabel "Discovery API status scheme"@en .

:discovery_api_ok a skos:Concept ;
    skos:inScheme :DiscoveryApiStatusScheme ;
    skos:prefLabel "OK"@en .

:discovery_api_truncated a skos:Concept ;
    skos:inScheme :DiscoveryApiStatusScheme ;
    skos:prefLabel "Truncated"@en .

:discovery_api_split a skos:Concept ;
    skos:inScheme :DiscoveryApiStatusScheme ;
    skos:prefLabel "Split"@en .

:DiscoveryTruncationReasonScheme a skos:ConceptScheme ;
    skos:prefLabel "Discovery truncation reason scheme"@en .

:discovery_truncation_result_ceiling a skos:Concept ;
    skos:inScheme :DiscoveryTruncationReasonScheme ;
    skos:prefLabel "Result ceiling"@en .
"""


def update_vocab() -> None:
    text = VOCAB_TTL.read_text(encoding="utf-8")
    text = text.replace(
        'dct:modified "2026-12-03"^^xsd:date ;',
        'dct:modified "2026-12-07"^^xsd:date ;',
        1,
    )
    if DISCOVERY_VOCAB_MARKER in text:
        before, _sep, after = text.partition(DISCOVERY_VOCAB_MARKER)
        # Drop previous generated discovery section through EOF.
        text = before.rstrip() + "\n\n" + DISCOVERY_VOCAB_TTL.lstrip()
    else:
        text = text.rstrip() + "\n\n" + DISCOVERY_VOCAB_TTL.lstrip()
    VOCAB_TTL.write_text(text if text.endswith("\n") else text + "\n", encoding="utf-8")

    g = Graph()
    g.parse(VOCAB_TTL, format="turtle")
    VOCAB_RDF.write_text(g.serialize(format="pretty-xml"), encoding="utf-8")
    VOCAB_JSONLD.write_text(
        g.serialize(format="json-ld", auto_compact=True),
        encoding="utf-8",
    )


def main() -> None:
    rows, trunc_repo = load_rows()
    update_stats(rows, trunc_repo)
    update_vocab()
    print(
        f"Embedded {len(rows)} discovery executions "
        f"(repository truncated aggregate={trunc_repo})"
    )


if __name__ == "__main__":
    main()
