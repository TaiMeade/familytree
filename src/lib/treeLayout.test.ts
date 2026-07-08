import { describe, expect, it } from 'vitest'
import type { Person, Union } from '../types'
import { layoutTree } from './treeLayout'

function P(id: string, birthYear: number | null = null): Person {
  return { id, firstName: id, lastName: '', gender: 'unspecified', birthYear, deathYear: null, notes: '' }
}

function people(...ids: string[]): Record<string, Person> {
  return Object.fromEntries(ids.map((id) => [id, P(id)]))
}

function unions(...list: Union[]): Record<string, Union> {
  return Object.fromEntries(list.map((u) => [u.id, u]))
}

/**
 * A cross-link: partners `a` and `b` each descend from their own recorded
 * parents, and are also a couple with a child. `a`'s parent union is inserted
 * first, so `a` is the host and `b` should appear as a ghost beside them.
 */
function crossLink() {
  return {
    people: people('pa1', 'pa2', 'pb1', 'pb2', 'a', 'b', 'c1'),
    unions: unions(
      { id: 'ua', partnerIds: ['pa1', 'pa2'], childIds: ['a'] },
      { id: 'ub', partnerIds: ['pb1', 'pb2'], childIds: ['b'] },
      { id: 'uab', partnerIds: ['a', 'b'], childIds: ['c1'] },
    ),
  }
}

describe('ghost cards for cross-linked couples', () => {
  it('draws the non-host partner as a single ghost card', () => {
    const { people: p, unions: u } = crossLink()
    const layout = layoutTree(p, u)

    const ghosts = layout.cards.filter((c) => c.ghost)
    expect(ghosts).toHaveLength(1)
    expect(ghosts[0].person.id).toBe('b')
  })

  it('still places every person once as a real card', () => {
    const { people: p, unions: u } = crossLink()
    const layout = layoutTree(p, u)

    const real = layout.cards.filter((c) => !c.ghost)
    const realIds = real.map((c) => c.person.id).sort()
    expect(realIds).toEqual(['a', 'b', 'c1', 'pa1', 'pa2', 'pb1', 'pb2'])
  })

  it('hosts the shared child exactly once, under the couple', () => {
    const { people: p, unions: u } = crossLink()
    const layout = layoutTree(p, u)

    expect(layout.cards.filter((c) => c.person.id === 'c1')).toHaveLength(1)
    // the couple is drawn: a bar + ring joining a and the ghost of b
    expect(layout.bars.some((b) => b.id === 'bar-uab')).toBe(true)
    expect(layout.rings.some((r) => r.unionId === 'uab')).toBe(true)
  })

  it('gives each card a unique key so a person can appear as real and ghost', () => {
    const { people: p, unions: u } = crossLink()
    const layout = layoutTree(p, u)

    const keys = layout.cards.map((c) => c.key)
    expect(new Set(keys).size).toBe(keys.length)
    const bCards = layout.cards.filter((c) => c.person.id === 'b')
    expect(bCards).toHaveLength(2)
  })

  it('does not ghost when only one partner is anchored (normal attachment)', () => {
    // `a` has parents, `b` does not: `b` is a plain attachment beside `a`.
    const p = people('pa1', 'pa2', 'a', 'b', 'c1')
    const u = unions(
      { id: 'ua', partnerIds: ['pa1', 'pa2'], childIds: ['a'] },
      { id: 'uab', partnerIds: ['a', 'b'], childIds: ['c1'] },
    )
    const layout = layoutTree(p, u)

    expect(layout.cards.filter((c) => c.ghost)).toHaveLength(0)
    expect(layout.cards.filter((c) => c.person.id === 'b')).toHaveLength(1)
    expect(layout.cards.filter((c) => c.person.id === 'c1')).toHaveLength(1)
  })

  it('hosts under whichever partner was anchored first', () => {
    // Reverse insertion order: b's parent union comes first -> b hosts, a ghosts.
    const p = people('pa1', 'pa2', 'pb1', 'pb2', 'a', 'b', 'c1')
    const u = unions(
      { id: 'ub', partnerIds: ['pb1', 'pb2'], childIds: ['b'] },
      { id: 'ua', partnerIds: ['pa1', 'pa2'], childIds: ['a'] },
      { id: 'uab', partnerIds: ['a', 'b'], childIds: ['c1'] },
    )
    const layout = layoutTree(p, u)

    const ghosts = layout.cards.filter((c) => c.ghost)
    expect(ghosts).toHaveLength(1)
    expect(ghosts[0].person.id).toBe('a')
  })
})
