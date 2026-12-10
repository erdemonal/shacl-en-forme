<a href="https://w3id.org/shacl-en-forme/"><img src="docs/images/sef.svg?v=20261210b" align="right" width="120" height="120" alt="SHACL en Forme"></a>

**SHACL en Forme**

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24444343.svg)](https://doi.org/10.5281/zenodo.24444343)
[![100.00 % FAIR](https://img.shields.io/badge/FAIR_assessment-100.00_%25-green)](https://w3id.org/fairchecker/assessment/6afdf0f106b01a7def4eed72)
[![F-UJI FAIR Assessment](https://www.f-uji.net/badge/flat/6678)](https://www.f-uji.net/view/6678)

[![SHACL validation](https://github.com/erdemonal/shacl-en-forme/actions/workflows/shacl-validation.yml/badge.svg)](https://github.com/erdemonal/shacl-en-forme/actions/workflows/shacl-validation.yml)
[![SPARQL tests](https://github.com/erdemonal/shacl-en-forme/actions/workflows/sparql-tests.yml/badge.svg)](https://github.com/erdemonal/shacl-en-forme/actions/workflows/sparql-tests.yml)

**SHACL Usage in the Wild**

SHACL en Forme presents statistics on how the Shapes Constraint Language (SHACL) is used in public GitHub repositories.

## Dataset and Methodology

Public GitHub repositories were discovered on October 7, 2026 using 210 code search and 42 repository search executions. Repository verification used parsed Resource Description Framework (RDF) graphs. A repository qualified if a graph contained a SHACL shape declaration, a Core target or constraint predicate, a property path declaration, or a SHACL-SPARQL constraint associated with a shape. After excluding forks and Git trees without extracted SHACL shape documents, the final dataset contains 3,675 repositories representing 3,657 distinct Git trees.

RDF files were retrieved from the recorded repository revisions and parsed using RDFLib. The analysis successfully parsed 548,135 of the 550,508 files identified for RDF processing. A total of 50,625 parsed files contained at least one SHACL shape and were counted as SHACL shape documents. The dataset reflects repository contents as of October 11, 2026.

The resource covers SHACL shapes, targets, property paths, Core constraint parameters, and SHACL-SPARQL. It also explores automatic shape generation, document reuse, the relationship between SHACL and ontologies, shape satisfiability, and membership in decidable SHACL fragments.

## Resources

- [Website](https://w3id.org/shacl-en-forme/)
- [Statistics (JSON-LD)](https://w3id.org/shacl-en-forme/data/stats.jsonld)
- Vocabulary: [Turtle](https://w3id.org/shacl-en-forme/vocab/index.ttl), [RDF/XML](https://w3id.org/shacl-en-forme/vocab/index.rdf), [JSON-LD](https://w3id.org/shacl-en-forme/vocab/index.jsonld)
- [SPARQL Explorer](https://w3id.org/shacl-en-forme/explorer/)
- [Supplementary Materials](supplementary/)

## SPARQL Queries

The statistics are available as JSON-LD and can be queried using SPARQL. The [SPARQL Explorer](https://w3id.org/shacl-en-forme/explorer/) allows users to query the dataset directly in the browser.

The example queries in [`queries/`](queries/) can also be executed locally:

```bash
npm install
npm run query
```

For example, the following results are retrieved from the dataset:

| parameter | occurrences | trees | prevalence |
| --- | ---: | ---: | ---: |
| `sh:closed` | 58,521 | 764 | 20.89% |
| `sh:maxExclusive` | 1,570 | 170 | 4.65% |
