import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { PersonDraft } from '../types'
import { useFamilyStore } from './family'

function draft(firstName: string): PersonDraft {
  return { firstName, lastName: '', gender: 'unspecified', birthYear: null, deathYear: null, notes: '' }
}

describe('canAddParents', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('allows adding parents to a partner even when the counterpart has parents', () => {
    const family = useFamilyStore()
    const a = family.addRootPerson(draft('A'))
    const b = family.addPartner(a.id, draft('B'))
    family.addParents(a.id, draft('A-mother'), draft('A-father'))

    // B has no parents yet; A (their partner) does. This used to be blocked.
    expect(family.canAddParents(b.id)).toBe(true)
  })

  it('still allows filling the open slot when one parent is recorded', () => {
    const family = useFamilyStore()
    const c = family.addRootPerson(draft('C'))
    family.addParents(c.id, draft('C-parent')) // single parent, slot open

    expect(family.canAddParents(c.id)).toBe(true)
  })

  it('blocks adding parents once two are recorded', () => {
    const family = useFamilyStore()
    const d = family.addRootPerson(draft('D'))
    family.addParents(d.id, draft('D-mother'), draft('D-father'))

    expect(family.canAddParents(d.id)).toBe(false)
  })
})

describe('adding parents to both members of a couple (end to end)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('anchors both partners and mirrors one as a ghost, child placed once', () => {
    const family = useFamilyStore()
    const a = family.addRootPerson(draft('A'))
    const b = family.addPartner(a.id, draft('B'))
    const c = family.addChild(a.id, draft('C'), b.id)

    // give A parents, then — the previously-blocked step — give B parents too
    family.addParents(a.id, draft('A-mother'), draft('A-father'))
    expect(family.canAddParents(b.id)).toBe(true)
    family.addParents(b.id, draft('B-mother'), draft('B-father'))

    const cards = family.layout.cards
    const ghosts = cards.filter((card) => card.ghost)
    expect(ghosts).toHaveLength(1)
    // A was anchored first, so A hosts and B is the ghost beside them
    expect(ghosts[0].person.id).toBe(b.id)
    expect(cards.filter((card) => card.person.id === a.id && !card.ghost)).toHaveLength(1)
    expect(cards.filter((card) => card.person.id === b.id && !card.ghost)).toHaveLength(1)
    // the couple's child stays placed exactly once, under the host
    expect(cards.filter((card) => card.person.id === c.id)).toHaveLength(1)
  })
})
