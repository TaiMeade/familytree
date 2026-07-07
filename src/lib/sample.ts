import type { Person, Union } from '../types'

/**
 * A three-generation demo family: grandparents, three children (one married,
 * one remarried, one a single parent), and five grandchildren — exercises
 * couples, remarriage, single-parent unions, and leaf nodes.
 */

export const sampleTreeName = 'The Hartwell family'

const P = (
  id: string,
  firstName: string,
  lastName: string,
  gender: Person['gender'],
  birthYear: number | null,
  deathYear: number | null = null,
  notes = '',
): Person => ({ id, firstName, lastName, gender, birthYear, deathYear, notes })

export function samplePeople(): Record<string, Person> {
  const list: Person[] = [
    P('arthur', 'Arthur', 'Hartwell', 'male', 1946, 2019,
      'Carpenter and keeper of the family stories. Built the lake cabin in 1982.'),
    P('eleanor', 'Eleanor', 'Hartwell', 'female', 1949, null,
      'Née Voss. Still hosts every holiday dinner and remembers every birthday.'),
    P('margaret', 'Margaret', 'Okafor', 'female', 1971, null,
      'Née Hartwell. High-school biology teacher.'),
    P('thomas', 'Thomas', 'Okafor', 'male', 1969, null),
    P('james', 'James', 'Hartwell', 'male', 1974, null,
      'Moved to Portland in 2001. Keeps the family photo archive.'),
    P('priya', 'Priya', 'Sharma', 'female', 1976, null),
    P('anna', 'Anna', 'Whitfield', 'female', 1980, null),
    P('ruth', 'Ruth', 'Hartwell', 'female', 1978, null,
      'Documentary photographer; travels most of the year.'),
    P('sophie', 'Sophie', 'Okafor', 'female', 1999, null),
    P('daniel', 'Daniel', 'Okafor', 'male', 2003, null),
    P('maya', 'Maya', 'Hartwell', 'female', 2005, null),
    P('leo', 'Leo', 'Hartwell', 'male', 2012, null),
    P('noah', 'Noah', 'Hartwell', 'male', 2008, null,
      "Ruth's son. His other parent isn't recorded yet — try “Add other parent”."),
  ]
  return Object.fromEntries(list.map((p) => [p.id, p]))
}

export function sampleUnions(): Record<string, Union> {
  const list: Union[] = [
    { id: 'u-arthur-eleanor', partnerIds: ['arthur', 'eleanor'], childIds: ['margaret', 'james', 'ruth'] },
    { id: 'u-margaret-thomas', partnerIds: ['margaret', 'thomas'], childIds: ['sophie', 'daniel'] },
    { id: 'u-james-priya', partnerIds: ['james', 'priya'], childIds: ['maya'] },
    { id: 'u-james-anna', partnerIds: ['james', 'anna'], childIds: ['leo'] },
    { id: 'u-ruth', partnerIds: ['ruth'], childIds: ['noah'] },
  ]
  return Object.fromEntries(list.map((u) => [u.id, u]))
}
