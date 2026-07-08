import type { Person, Union } from '../types'

/**
 * Pure layout engine: turns the in-memory graph of people + unions into
 * placed cards and SVG connector paths. No Vue imports — unit-testable.
 *
 * Model: every person is placed once as a real card — either the root of a
 * subtree (no parents recorded) or beneath their parent union. Partners
 * without parents of their own are pulled into the same row as their spouse
 * ("attachments"), including chains (A—B, B—C).
 *
 * When both partners in a couple descend from their own recorded parents
 * ("cross-link"), only one — the host, whose parent union was recorded first
 * — keeps the couple's bar, ring, and children in their subtree. The other
 * partner is mirrored beside the host as a display-only "ghost" card so the
 * partnership still reads as one; the ghost's real card stays under its own
 * parents.
 *
 * Connectors are drawn as living limbs: parent→child lines are S-curves
 * that fan out from the union ring, and their stroke width tapers with
 * each generation — boughs at the founders, twigs at the youngest.
 */

export const CARD_W = 216
export const CARD_H = 84
export const SPOUSE_GAP = 52
export const SIBLING_GAP = 30
export const GROUP_GAP = 48
export const LEVEL_GAP = 104
export const FOREST_GAP = 88
export const RING_R = 6
/** control-point drop of a spouse bar; the cord's nadir sits at half this */
const BAR_SAG = 12

export interface PlacedPerson {
  person: Person
  x: number
  y: number
  generation: number
  /**
   * A ghost is a mirror of a person already placed under their own parents,
   * drawn beside a spouse so a cross-linked couple still reads as a couple.
   * Their real card lives elsewhere; ghosts are display-only.
   */
  ghost: boolean
  /** unique per card — a person may appear once as real and again as ghost(s) */
  key: string
}

export interface UnionRing {
  unionId: string
  x: number
  y: number
}

export interface ConnectorPath {
  id: string
  d: string
  /** stroke width — limbs thin as the generations descend */
  w: number
}

export interface TreeLayout {
  cards: PlacedPerson[]
  /** cords joining partners, sagging under the ring */
  bars: ConnectorPath[]
  /** parent → child limbs */
  drops: ConnectorPath[]
  rings: UnionRing[]
  width: number
  height: number
  generationCount: number
  /** personId → generation (0-based) */
  generations: Map<string, number>
}

interface Row {
  /** person ids left → right (may include ghosts — see `ghosts`) */
  slots: string[]
  /** unions rendered inside this row (both partners present, or single-parent) */
  unions: Union[]
  /** slot pids that are ghosts → the cross-link union they stand in for */
  ghosts: Map<string, string>
}

interface Measure {
  row: Row
  rowW: number
  childrenW: number
  width: number
  /** child ids in placement order, tagged with their union */
  childOrder: { childId: string; union: Union }[]
}

function rowY(gen: number): number {
  return gen * (CARD_H + LEVEL_GAP)
}

/** Limb width for children born into generation `childGen`. */
export function branchWidth(childGen: number): number {
  return Math.max(6 - childGen * 1.3, 1.8)
}

/** A limb: leaves the parent vertically, sweeps, and lands vertically. */
function limb(x1: number, y1: number, x2: number, y2: number): string {
  if (Math.abs(x1 - x2) < 1) return `M ${x1} ${y1} L ${x2} ${y2}`
  const dy = y2 - y1
  return `M ${x1} ${y1} C ${x1} ${y1 + dy * 0.45}, ${x2} ${y2 - dy * 0.42}, ${x2} ${y2}`
}

export function toRoman(n: number): string {
  const table: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ]
  let out = ''
  let v = n
  for (const [value, glyph] of table) {
    while (v >= value) {
      out += glyph
      v -= value
    }
  }
  return out
}

export function layoutTree(
  people: Record<string, Person>,
  unions: Record<string, Union>,
): TreeLayout {
  const personIds = Object.keys(people)
  const orderIndex = new Map(personIds.map((id, i) => [id, i]))
  const unionList = Object.values(unions)

  const parentUnion = new Map<string, Union>()
  for (const u of unionList) {
    for (const c of u.childIds) {
      if (people[c]) parentUnion.set(c, u)
    }
  }
  const unionsOf = (pid: string) =>
    unionList.filter((u) => u.partnerIds.includes(pid))
  const hasParents = (pid: string) => parentUnion.has(pid)

  // Insertion order stands in for "recorded first": the earlier a person's
  // parent union appears, the earlier they were anchored to the chart.
  const unionOrder = new Map(unionList.map((u, i) => [u.id, i]))
  /**
   * For a cross-link (both partners descend from their own parents), the host
   * that keeps the couple in their subtree — the partner anchored first. Null
   * when fewer than two partners are anchored (not a cross-link).
   */
  function crossHost(u: Union): string | null {
    const anchored = u.partnerIds.filter((p) => people[p] && hasParents(p))
    if (anchored.length < 2) return null
    return anchored.reduce((best, p) =>
      unionOrder.get(parentUnion.get(p)!.id)! < unionOrder.get(parentUnion.get(best)!.id)!
        ? p
        : best,
    )
  }

  /**
   * Build the spouse row starting at an anchored person: the anchor plus
   * partners (and partners-of-partners) who have no parents of their own.
   * Each partner is inserted beside their spouse on the outward-facing side,
   * so every union bar joins adjacent cards and its ring stays visible —
   * a remarriage reads as [partner A] — [person] — [partner B].
   */
  function buildRow(anchor: string): Row {
    const slots = [anchor]
    const inRow = new Set([anchor])
    const rowUnions: Union[] = []
    const ghosts = new Map<string, string>()
    const seenUnion = new Set<string>()
    const queue = [anchor]
    // inserts `who` beside `beside`, on the outward-facing side
    const insertBeside = (who: string, beside: string) => {
      const i = slots.indexOf(beside)
      slots.splice(i < slots.length / 2 ? i : i + 1, 0, who)
      inRow.add(who)
    }
    while (queue.length) {
      const pid = queue.shift()!
      for (const u of unionsOf(pid)) {
        if (seenUnion.has(u.id)) continue
        seenUnion.add(u.id)
        const other = u.partnerIds.find((x) => x !== pid && people[x])
        if (other === undefined) {
          rowUnions.push(u) // single-parent union
          continue
        }
        if (inRow.has(other)) {
          rowUnions.push(u)
          continue
        }
        if (hasParents(other)) {
          // `other` descends from their own parents.
          const host = crossHost(u)
          if (host === null) {
            // Only `other` is anchored (a parentless partner between two
            // anchored spouses): keep the shared children under `pid`.
            rowUnions.push(u)
          } else if (host === pid) {
            // This row hosts the cross-link: mirror `other` as a ghost beside
            // the host so the couple reads as a couple, with children below.
            insertBeside(other, pid)
            ghosts.set(other, u.id)
            rowUnions.push(u)
          }
          // host === other → the couple is drawn on the host's row; skip here.
          continue
        }
        insertBeside(other, pid)
        queue.push(other)
        rowUnions.push(u)
      }
    }
    // Order unions by ring position so children groups place left → right
    // beneath their own ring.
    const idx = new Map(slots.map((s, i) => [s, i]))
    const mid = (u: Union) => {
      const present = u.partnerIds.filter((p) => idx.has(p)).map((p) => idx.get(p)!)
      return present.reduce((a, b) => a + b, 0) / Math.max(present.length, 1)
    }
    rowUnions.sort((a, b) => mid(a) - mid(b))
    return { slots, unions: rowUnions, ghosts }
  }

  const measures = new Map<string, Measure>()
  function measure(pid: string): Measure {
    const cached = measures.get(pid)
    if (cached) return cached
    const row = buildRow(pid)
    const rowW = row.slots.length * CARD_W + (row.slots.length - 1) * SPOUSE_GAP
    const childOrder: { childId: string; union: Union }[] = []
    for (const u of row.unions) {
      // siblings read left → right by birth order; unknown years keep
      // insertion order at the end
      const kids = u.childIds
        .filter((c) => people[c] && parentUnion.get(c) === u)
        .sort(
          (a, b) =>
            (people[a].birthYear ?? Number.MAX_SAFE_INTEGER) -
            (people[b].birthYear ?? Number.MAX_SAFE_INTEGER),
        )
      for (const c of kids) childOrder.push({ childId: c, union: u })
    }
    let childrenW = 0
    childOrder.forEach(({ childId, union }, i) => {
      if (i > 0) {
        childrenW += union === childOrder[i - 1].union ? SIBLING_GAP : GROUP_GAP
      }
      childrenW += measure(childId).width
    })
    const m: Measure = { row, rowW, childrenW, width: Math.max(rowW, childrenW), childOrder }
    measures.set(pid, m)
    return m
  }

  const cards: PlacedPerson[] = []
  const bars: ConnectorPath[] = []
  const drops: ConnectorPath[] = []
  const rings: UnionRing[] = []
  const generations = new Map<string, number>()
  const placed = new Set<string>()
  const placedTop = new Map<string, { x: number; y: number }>()
  let maxGen = 0

  /** Places the subtree; returns the top-center of the anchor's own card. */
  function place(pid: string, x: number, gen: number): { x: number; y: number } {
    // guards against cyclic data (a corrupt import) recursing forever
    const prior = placedTop.get(pid)
    if (prior) return prior

    const m = measure(pid)
    const y = rowY(gen)
    maxGen = Math.max(maxGen, gen)

    const rowX = x + (m.width - m.rowW) / 2
    const slotCenter = new Map<string, number>()
    m.row.slots.forEach((slotPid, i) => {
      const sx = rowX + i * (CARD_W + SPOUSE_GAP)
      slotCenter.set(slotPid, sx + CARD_W / 2)
      const ghostUnion = m.row.ghosts.get(slotPid)
      const isGhost = ghostUnion !== undefined
      cards.push({
        person: people[slotPid],
        x: sx,
        y,
        generation: gen,
        ghost: isGhost,
        key: isGhost ? `ghost:${ghostUnion}:${slotPid}` : slotPid,
      })
      // a ghost only mirrors a card placed elsewhere: it must not claim the
      // person's real generation or mark them placed
      if (!isGhost) {
        generations.set(slotPid, gen)
        placed.add(slotPid)
      }
    })
    const top = { x: slotCenter.get(pid) ?? x + m.width / 2, y }
    placedTop.set(pid, top)

    // Children subtrees, left → right
    const childTop = new Map<string, { x: number; y: number }>()
    let cx = x + (m.width - m.childrenW) / 2
    m.childOrder.forEach(({ childId, union }, i) => {
      if (i > 0) {
        cx += union === m.childOrder[i - 1].union ? SIBLING_GAP : GROUP_GAP
      }
      const w = measure(childId).width
      childTop.set(childId, place(childId, cx, gen + 1))
      cx += w
    })

    // Cords, rings, and limbs per union
    const midY = y + CARD_H / 2
    const limbW = branchWidth(gen + 1)
    for (const u of m.row.unions) {
      const partnersHere = u.partnerIds.filter((p) => slotCenter.has(p))
      let origin: { x: number; y: number }
      if (partnersHere.length === 2) {
        const [c1, c2] = partnersHere
          .map((p) => slotCenter.get(p)!)
          .sort((a, b) => a - b)
        // the cord sags gently between the couple; the ring hangs at its nadir
        bars.push({
          id: `bar-${u.id}`,
          d: `M ${c1 + CARD_W / 2} ${midY} Q ${(c1 + c2) / 2} ${midY + BAR_SAG} ${c2 - CARD_W / 2} ${midY}`,
          w: limbW + 0.6,
        })
        const ringX = (c1 + c2) / 2
        const ringY = midY + BAR_SAG / 2
        rings.push({ unionId: u.id, x: ringX, y: ringY })
        origin = { x: ringX, y: ringY + RING_R }
      } else {
        // single recorded parent: limbs grow from the card's base
        const px = slotCenter.get(partnersHere[0] ?? u.partnerIds[0]) ?? x + m.width / 2
        origin = { x: px, y: y + CARD_H }
      }
      for (const c of u.childIds) {
        const top = childTop.get(c)
        if (!top) continue
        drops.push({
          id: `drop-${u.id}-${c}`,
          d: limb(origin.x, origin.y, top.x, top.y),
          w: limbW,
        })
      }
    }

    return top
  }

  // Roots: partner-chain closures of parentless people where nobody in the
  // closure has parents. Closures containing an anchored member are drawn
  // inside that member's row instead.
  const visited = new Set<string>()
  let cursorX = 0
  const placeRoot = (root: string) => {
    const w = measure(root).width
    place(root, cursorX, 0)
    cursorX += w + FOREST_GAP
  }
  for (const pid of personIds) {
    if (visited.has(pid) || hasParents(pid)) continue
    const closure = [pid]
    const seen = new Set(closure)
    for (let i = 0; i < closure.length; i++) {
      for (const u of unionsOf(closure[i])) {
        for (const p of u.partnerIds) {
          if (people[p] && !seen.has(p)) {
            seen.add(p)
            closure.push(p)
          }
        }
      }
    }
    closure.forEach((p) => visited.add(p))
    if (closure.some(hasParents)) continue // absorbed into an anchored row
    const root = closure.reduce((a, b) =>
      orderIndex.get(a)! <= orderIndex.get(b)! ? a : b,
    )
    placeRoot(root)
  }
  // Defensive: anything still unplaced becomes its own root.
  for (const pid of personIds) {
    if (!placed.has(pid)) placeRoot(pid)
  }

  const width = cards.length ? cursorX - FOREST_GAP : 0
  const height = cards.length ? rowY(maxGen) + CARD_H : 0
  return {
    cards,
    bars,
    drops,
    rings,
    width,
    height,
    generationCount: cards.length ? maxGen + 1 : 0,
    generations,
  }
}
