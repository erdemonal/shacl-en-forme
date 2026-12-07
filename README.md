# SHACL en Forme <a href="https://w3id.org/shacl-en-forme/"><img src="docs/images/sef.svg" align="right" width="120" height="120" alt="SHACL en Forme"></a>

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24444343.svg)](https://doi.org/10.5281/zenodo.24444343)
[![100.00 % FAIR](https://img.shields.io/badge/FAIR_assessment-100.00_%25-green)](https://w3id.org/fairchecker/assessment/6afdf0f106b01a7def4eed72)
[![F-UJI FAIR Assessment](https://www.f-uji.net/badge/flat/6678)](https://www.f-uji.net/view/6678)

[![SHACL validation](https://github.com/erdemonal/shacl-en-forme/actions/workflows/shacl-validation.yml/badge.svg)](https://github.com/erdemonal/shacl-en-forme/actions/workflows/shacl-validation.yml)
[![SPARQL tests](https://github.com/erdemonal/shacl-en-forme/actions/workflows/sparql-tests.yml/badge.svg)](https://github.com/erdemonal/shacl-en-forme/actions/workflows/sparql-tests.yml)

**SHACL Usage in the Wild**

SHACL en Forme presents statistics on how the Shapes Constraint Language (SHACL) is used in public GitHub repositories.

## Dataset and Methodology

Public GitHub repositories were identified on 7 October 2026 through 210 code search queries, together with repository search. Repository verification used parsed Resource Description Framework (RDF) graphs. A repository qualified if a graph contained a SHACL shape declaration, a Core target or constraint predicate, a property path declaration, or a SHACL-SPARQL constraint associated with a shape. After excluding forks and Git trees without extracted SHACL shape documents, the final dataset contains 3,675 repositories representing 3,657 distinct Git trees.

RDF files were retrieved from the recorded repository revisions and parsed using RDFLib. The analysis successfully parsed 548,135 of the 550,508 files identified for RDF processing. It identified 50,625 SHACL shape documents. A file is counted as a SHACL shape document if it contains at least one SHACL shape. Files containing only annotations or validation reports are not counted.

The resource covers SHACL shapes, targets, property paths, Core constraint parameters, and SHACL-SPARQL. Additional analyses cover ontology term declarations, OWL–SHACL constraint comparisons, constraint satisfiability, and decidability and complexity.

## Resources

- [Website](https://w3id.org/shacl-en-forme/)
- [Statistics (JSON-LD)](https://w3id.org/shacl-en-forme/data/stats.jsonld)
- Vocabulary: [Turtle](https://w3id.org/shacl-en-forme/vocab/index.ttl), [RDF/XML](https://w3id.org/shacl-en-forme/vocab/index.rdf), [JSON-LD](https://w3id.org/shacl-en-forme/vocab/index.jsonld)
- [SPARQL Explorer](https://w3id.org/shacl-en-forme/explorer/) — Query the statistics dataset directly in the browser.

## SPARQL Queries

The statistics are available as JSON-LD and can be queried using SPARQL. Example queries in [`queries/`](queries/) cover dataset coverage, shape distribution, shape generator attribution, temporal generator analysis by year and by generator, ontology declarations and OWL/RDFS comparisons, satisfiability, decidability fragments, independent fragment coverage, cardinality value distributions, Core constraints, targets, property paths, and SHACL-SPARQL. Run them with:

```bash
npm install
npm run query
```

For example, the following results are retrieved from the dataset:

| parameter | occurrences | trees | prevalence |
| --- | ---: | ---: | ---: |
| `sh:closed` | 58,521 | 764 | 20.89% |
| `sh:maxExclusive` | 1,570 | 170 | 4.65% |
