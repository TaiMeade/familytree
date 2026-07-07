import type { Gender, Person, Union } from '../types'

export interface TreeData {
  treeName: string
  people: Record<string, Person>
  unions: Record<string, Union>
}

export const STORAGE_KEY = 'familytree.tree.v1'

const GENDERS: Gender[] = ['female', 'male', 'unspecified']

function asYear(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : null
}

/** Coerces untrusted input (saved state, imported files) into a valid tree. */
export function sanitizeTreeData(raw: unknown): TreeData | null {
  if (typeof raw !== 'object' || raw === null) return null
  const source = raw as Record<string, unknown>
  if (typeof source.people !== 'object' || source.people === null) return null

  const people: Record<string, Person> = {}
  for (const [id, value] of Object.entries(source.people as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue
    const p = value as Record<string, unknown>
    people[id] = {
      id,
      firstName: typeof p.firstName === 'string' ? p.firstName : '',
      lastName: typeof p.lastName === 'string' ? p.lastName : '',
      gender: GENDERS.includes(p.gender as Gender) ? (p.gender as Gender) : 'unspecified',
      birthYear: asYear(p.birthYear),
      deathYear: asYear(p.deathYear),
      notes: typeof p.notes === 'string' ? p.notes : '',
    }
  }

  const unions: Record<string, Union> = {}
  // every child belongs to at most one union — first claim wins
  const claimed = new Set<string>()
  if (typeof source.unions === 'object' && source.unions !== null) {
    for (const [id, value] of Object.entries(source.unions as Record<string, unknown>)) {
      if (typeof value !== 'object' || value === null) continue
      const u = value as Record<string, unknown>
      const ids = (v: unknown) =>
        Array.isArray(v)
          ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x in people))]
          : []
      const partnerIds = ids(u.partnerIds).slice(0, 2)
      const childIds = ids(u.childIds).filter((c) => !claimed.has(c) && !partnerIds.includes(c))
      if (partnerIds.length === 0) continue
      if (partnerIds.length === 1 && childIds.length === 0) continue
      childIds.forEach((c) => claimed.add(c))
      unions[id] = { id, partnerIds, childIds }
    }
  }

  const treeName =
    typeof source.treeName === 'string' && source.treeName.trim() ? source.treeName : 'Our family'
  return { treeName, people, unions }
}

export function loadTree(): TreeData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return sanitizeTreeData(JSON.parse(raw))
  } catch {
    return null
  }
}

export function saveTree(data: TreeData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // storage full or unavailable — the tree still lives in memory
  }
}
