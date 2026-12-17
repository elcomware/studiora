package stylecss

import "studiora/internal/domain/design"

func DescriptionListCSS(d *design.Document) string {
	if !d.UsesDescriptionLists() {
		return ""
	}
	return `dl.studiora-definitions { margin: 0; }
.studiora-definitions > .studiora-definition-row {
  display: grid; grid-template-columns: minmax(0,1fr); gap: .1875rem;
  break-inside: avoid; padding-block: .5rem;
}
.studiora-definition-row > :is(dt, dd, p) { margin: 0; min-inline-size: 0; overflow-wrap: anywhere; }
.studiora-definition-row > dt { font-weight: 650; }
.studiora-definition-row > dd > p { margin: 0; }
.studiora-definitions[data-description-layout="table"] > .studiora-definition-row,
.studiora-definitions.studiora-definitions-table > .studiora-definition-row { border-block-end: 1px solid currentColor; }
@media (min-width: 42rem) {
  .studiora-definitions:is([data-description-layout="columns"],[data-description-layout="table"],.studiora-definitions-columns,.studiora-definitions-table) > .studiora-definition-row {
    grid-template-columns: minmax(0,min(40%,13rem)) minmax(0,1fr);
    column-gap: 1rem;
  }
}
`
}
