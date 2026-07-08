import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import type { Person, PersonDraft, Union } from '../types'
import { layoutTree } from '../lib/treeLayout'
import { samplePeople, sampleTreeName, sampleUnions } from '../lib/sample'
import { loadTree, sanitizeTreeData, saveTree } from '../lib/storage'

function uid(): string {
  return crypto.randomUUID()
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

interface Snapshot {
  treeName: string
  people: Record<string, Person>
  unions: Record<string, Union>
}

const HISTORY_LIMIT = 50

export const useFamilyStore = defineStore('family', () => {
  const saved = loadTree()
  const treeName = ref(saved?.treeName ?? 'Our family')
  const people = ref<Record<string, Person>>(saved?.people ?? {})
  const unions = ref<Record<string, Union>>(saved?.unions ?? {})
  const selectedId = ref<string | null>(null)
  /** bumped whenever the canvas should re-fit the tree into view */
  const fitTick = ref(0)
  /** bumped when the canvas should pan to `focusId` (search, relative links) */
  const focusTick = ref(0)
  const focusId = ref<string | null>(null)

  const history = ref<Snapshot[]>([])
  const canUndo = computed(() => history.value.length > 0)

  watch(
    [people, unions, treeName],
    () => saveTree({ treeName: treeName.value, people: people.value, unions: unions.value }),
    { deep: true },
  )

  /** Call before any mutation so it can be undone. */
  function remember() {
    history.value.push({
      treeName: treeName.value,
      people: clone(people.value),
      unions: clone(unions.value),
    })
    if (history.value.length > HISTORY_LIMIT) history.value.shift()
  }

  function undo() {
    const snapshot = history.value.pop()
    if (!snapshot) return
    treeName.value = snapshot.treeName
    people.value = snapshot.people
    unions.value = snapshot.unions
    if (selectedId.value && !people.value[selectedId.value]) selectedId.value = null
    fitTick.value++
  }

  const layout = computed(() => layoutTree(people.value, unions.value))
  const personCount = computed(() => Object.keys(people.value).length)
  const selected = computed(() =>
    selectedId.value ? (people.value[selectedId.value] ?? null) : null,
  )

  const unionList = computed(() => Object.values(unions.value))
  const unionsOf = (pid: string) =>
    unionList.value.filter((u) => u.partnerIds.includes(pid))
  const parentUnionOf = (pid: string) =>
    unionList.value.find((u) => u.childIds.includes(pid)) ?? null

  const parentsOf = (pid: string): Person[] => {
    const u = parentUnionOf(pid)
    return u ? u.partnerIds.map((p) => people.value[p]).filter(Boolean) : []
  }
  const partnersOf = (pid: string): Person[] =>
    unionsOf(pid)
      .flatMap((u) => u.partnerIds)
      .filter((p) => p !== pid)
      .map((p) => people.value[p])
      .filter(Boolean)
  const childrenOf = (pid: string): Person[] =>
    unionsOf(pid)
      .flatMap((u) => u.childIds)
      .map((c) => people.value[c])
      .filter(Boolean)
  const siblingsOf = (pid: string): Person[] => {
    const u = parentUnionOf(pid)
    return u
      ? u.childIds.filter((c) => c !== pid).map((c) => people.value[c]).filter(Boolean)
      : []
  }

  /** The single recorded parent of `pid`, when the other slot is still open. */
  const soleParentOf = (pid: string): Person | null => {
    const u = parentUnionOf(pid)
    if (!u || u.partnerIds.length !== 1) return null
    return people.value[u.partnerIds[0]] ?? null
  }

  /**
   * Parents can be added while the person has at most one recorded parent:
   * with one, the open slot in the parent union is filled; with none, a fresh
   * parent union is created. A partner who already descends from their own
   * parents is fine — the layout mirrors one of the couple as a ghost card so
   * both can be anchored while the chart still places everyone once.
   */
  const canAddParents = (pid: string): boolean => {
    const u = parentUnionOf(pid)
    return u ? u.partnerIds.length < 2 : true
  }

  function makePerson(draft: PersonDraft): Person {
    const person: Person = { id: uid(), ...draft }
    people.value[person.id] = person
    return person
  }

  function addRootPerson(draft: PersonDraft): Person {
    remember()
    const person = makePerson(draft)
    selectedId.value = person.id
    fitTick.value++
    return person
  }

  function addPartner(pid: string, draft: PersonDraft): Person {
    remember()
    const partner = makePerson(draft)
    const u: Union = { id: uid(), partnerIds: [pid, partner.id], childIds: [] }
    unions.value[u.id] = u
    selectedId.value = partner.id
    fitTick.value++
    return partner
  }

  /**
   * Adds a child of `pid`. `otherParentId` picks which partnership the child
   * belongs to; omitted → a single-parent union (other parent not recorded).
   */
  function addChild(pid: string, draft: PersonDraft, otherParentId?: string): Person {
    remember()
    const child = makePerson(draft)
    let u: Union | undefined
    if (otherParentId) {
      u = unionsOf(pid).find((x) => x.partnerIds.includes(otherParentId))
    } else {
      u = unionsOf(pid).find((x) => x.partnerIds.length === 1)
    }
    if (!u) {
      u = {
        id: uid(),
        partnerIds: otherParentId ? [pid, otherParentId] : [pid],
        childIds: [],
      }
      unions.value[u.id] = u
    }
    u.childIds.push(child.id)
    selectedId.value = child.id
    fitTick.value++
    return child
  }

  function addParents(pid: string, first: PersonDraft, second?: PersonDraft): Person[] {
    remember()
    const parents = [makePerson(first)]
    if (second) parents.push(makePerson(second))
    const u: Union = {
      id: uid(),
      partnerIds: parents.map((p) => p.id),
      childIds: [pid],
    }
    unions.value[u.id] = u
    selectedId.value = parents[0].id
    fitTick.value++
    return parents
  }

  /**
   * Records `otherId` as the missing parent of `childId` (and of the
   * siblings sharing the same single-parent union, when asked). Reuses an
   * existing union between the two parents so the couple keeps a single
   * family line on the chart.
   */
  function applyOtherParent(childId: string, otherId: string, includeSiblings: boolean) {
    const u = parentUnionOf(childId)
    if (!u || u.partnerIds.length !== 1) return
    const parentId = u.partnerIds[0]
    if (otherId === parentId || otherId === childId || !people.value[otherId]) return
    const moving = includeSiblings ? [...u.childIds] : [childId]
    const couple = unionList.value.find(
      (x) =>
        x.partnerIds.length === 2 &&
        x.partnerIds.includes(parentId) &&
        x.partnerIds.includes(otherId),
    )
    if (couple) {
      couple.childIds.push(...moving)
      u.childIds = u.childIds.filter((c) => !moving.includes(c))
      if (u.childIds.length === 0) delete unions.value[u.id]
    } else if (moving.length === u.childIds.length) {
      u.partnerIds.push(otherId)
    } else {
      u.childIds = u.childIds.filter((c) => !moving.includes(c))
      const next: Union = { id: uid(), partnerIds: [parentId, otherId], childIds: moving }
      unions.value[next.id] = next
    }
  }

  /** Fills the open parent slot with someone already on the tree. */
  function linkOtherParent(childId: string, otherId: string, includeSiblings = true) {
    if (!soleParentOf(childId)) return
    remember()
    applyOtherParent(childId, otherId, includeSiblings)
    selectedId.value = childId
    fitTick.value++
  }

  /** Fills the open parent slot with a newly created person. */
  function addOtherParent(
    childId: string,
    draft: PersonDraft,
    includeSiblings = true,
  ): Person | null {
    if (!soleParentOf(childId)) return null
    remember()
    const parent = makePerson(draft)
    applyOtherParent(childId, parent.id, includeSiblings)
    selectedId.value = parent.id
    fitTick.value++
    return parent
  }

  function updatePerson(pid: string, draft: PersonDraft) {
    const person = people.value[pid]
    if (!person) return
    remember()
    Object.assign(person, draft)
  }

  function removePerson(pid: string) {
    remember()
    for (const u of unionList.value) {
      u.partnerIds = u.partnerIds.filter((p) => p !== pid)
      u.childIds = u.childIds.filter((c) => c !== pid)
      // dissolve emptied unions; a 1-partner union only persists while it has children
      if (u.partnerIds.length === 0 || (u.partnerIds.length === 1 && u.childIds.length === 0)) {
        delete unions.value[u.id]
      }
    }
    delete people.value[pid]
    if (selectedId.value === pid) selectedId.value = null
  }

  function selectPerson(pid: string | null) {
    selectedId.value = pid
  }

  /** Selects `pid` and asks the canvas to bring their card into view. */
  function focusPerson(pid: string) {
    selectedId.value = pid
    focusId.value = pid
    focusTick.value++
  }

  function clearTree() {
    remember()
    people.value = {}
    unions.value = {}
    selectedId.value = null
    treeName.value = 'Our family'
  }

  function loadSample() {
    remember()
    people.value = samplePeople()
    unions.value = sampleUnions()
    treeName.value = sampleTreeName
    selectedId.value = null
    fitTick.value++
  }

  function serialize(): string {
    return JSON.stringify(
      { version: 1, treeName: treeName.value, people: people.value, unions: unions.value },
      null,
      2,
    )
  }

  /** Replaces the tree with an exported file's contents. Undoable. */
  function importTree(text: string): boolean {
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return false
    }
    const data = sanitizeTreeData(parsed)
    if (!data || Object.keys(data.people).length === 0) return false
    remember()
    treeName.value = data.treeName
    people.value = data.people
    unions.value = data.unions
    selectedId.value = null
    fitTick.value++
    return true
  }

  return {
    treeName,
    people,
    unions,
    selectedId,
    fitTick,
    focusTick,
    focusId,
    layout,
    personCount,
    selected,
    canUndo,
    unionsOf,
    parentUnionOf,
    parentsOf,
    partnersOf,
    childrenOf,
    siblingsOf,
    soleParentOf,
    canAddParents,
    addRootPerson,
    addPartner,
    addChild,
    addParents,
    linkOtherParent,
    addOtherParent,
    updatePerson,
    removePerson,
    selectPerson,
    focusPerson,
    clearTree,
    loadSample,
    serialize,
    importTree,
    undo,
  }
})
