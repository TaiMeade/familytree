export type Gender = 'female' | 'male' | 'unspecified'

export interface Person {
  id: string
  firstName: string
  lastName: string
  gender: Gender
  birthYear: number | null
  deathYear: number | null
  notes: string
}

/**
 * A union is a partnership (marriage or otherwise) with up to two partners
 * and any number of children. A single-partner union models children whose
 * other parent isn't recorded in the tree.
 */
export interface Union {
  id: string
  partnerIds: string[]
  childIds: string[]
}

export interface PersonDraft {
  firstName: string
  lastName: string
  gender: Gender
  birthYear: number | null
  deathYear: number | null
  notes: string
}
