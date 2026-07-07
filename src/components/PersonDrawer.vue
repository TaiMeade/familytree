<script setup lang="ts">
import { computed } from 'vue'
import {
  mdiClose,
  mdiPencilOutline,
  mdiTrashCanOutline,
  mdiRing,
  mdiHumanMaleChild,
  mdiAccountSupervisorOutline,
} from '@mdi/js'
import type { Person } from '../types'
import { toRoman } from '../lib/treeLayout'
import { useFamilyStore } from '../stores/family'
import { useUiStore } from '../stores/ui'

const family = useFamilyStore()
const ui = useUiStore()

const person = computed(() => family.selected)
const fullName = computed(() =>
  person.value ? `${person.value.firstName} ${person.value.lastName}`.trim() : '',
)
const dates = computed(() => {
  if (!person.value) return ''
  const { birthYear, deathYear } = person.value
  if (birthYear && deathYear) return `${birthYear} – ${deathYear}`
  if (birthYear) return `b. ${birthYear}`
  if (deathYear) return `d. ${deathYear}`
  return 'No dates recorded'
})
const genLabel = computed(() => {
  if (!person.value) return ''
  const gen = family.layout.generations.get(person.value.id)
  return gen === undefined ? '' : `Gen ${toRoman(gen + 1)}`
})
const genderLabel = computed(() => {
  const g = person.value?.gender
  return g === 'female' ? 'Female' : g === 'male' ? 'Male' : ''
})

interface Section {
  label: string
  members: Person[]
}
const sections = computed<Section[]>(() => {
  if (!person.value) return []
  const id = person.value.id
  return [
    { label: 'Parents', members: family.parentsOf(id) },
    { label: 'Partners', members: family.partnersOf(id) },
    { label: 'Children', members: family.childrenOf(id) },
    { label: 'Siblings', members: family.siblingsOf(id) },
  ].filter((s) => s.members.length > 0)
})

function shortDates(p: Person): string {
  if (p.birthYear && p.deathYear) return `${p.birthYear}–${p.deathYear}`
  if (p.birthYear) return `b. ${p.birthYear}`
  return ''
}

const parentsLabel = computed(() =>
  person.value && family.soleParentOf(person.value.id) ? 'Add other parent' : 'Add parents',
)

function confirmDelete() {
  if (!person.value) return
  const id = person.value.id
  ui.ask({
    title: `Remove ${fullName.value}?`,
    message:
      'They will be taken off the chart and out of every partnership. You can undo this.',
    actionLabel: 'Remove person',
    onConfirm: () => family.removePerson(id),
  })
}
</script>

<template>
  <v-navigation-drawer
    :model-value="!!person"
    location="right"
    :width="352"
    disable-resize-watcher
    floating
    class="border-s"
  >
    <div v-if="person" class="d-flex flex-column h-100">
      <div class="pa-6 pb-4">
        <div class="d-flex align-start justify-space-between">
          <div class="eyebrow" style="color: var(--color-brass-deep)">
            {{ genLabel }}<template v-if="genderLabel"> · {{ genderLabel }}</template>
          </div>
          <v-btn
            variant="text"
            size="x-small"
            :icon="mdiClose"
            aria-label="Close profile"
            @click="family.selectPerson(null)"
          />
        </div>
        <h2 class="font-display mt-1" style="font-size: 1.5rem; line-height: 1.25">
          {{ fullName }}
        </h2>
        <div class="font-mono mt-2" style="font-size: 0.75rem; color: var(--color-ink-soft)">
          {{ dates }}
        </div>
        <p
          v-if="person.notes"
          class="mt-4 text-body-2"
          style="color: var(--color-ink); white-space: pre-line"
        >
          {{ person.notes }}
        </p>
      </div>

      <v-divider />

      <div class="pa-6 pt-4 flex-grow-1" style="overflow-y: auto">
        <template v-for="section in sections" :key="section.label">
          <div class="eyebrow mb-2 mt-3" style="color: #79876f">{{ section.label }}</div>
          <button
            v-for="m in section.members"
            :key="m.id"
            class="ft-relative"
            @click="family.focusPerson(m.id)"
          >
            <span class="ft-relative__name">{{ m.firstName }} {{ m.lastName }}</span>
            <span class="font-mono ft-relative__dates">{{ shortDates(m) }}</span>
          </button>
        </template>
        <p
          v-if="sections.length === 0"
          class="text-body-2 mt-2"
          style="color: var(--color-ink-soft)"
        >
          No relatives linked yet — grow the tree with the buttons below.
        </p>
      </div>

      <v-divider />

      <div class="pa-4 d-flex flex-column ga-2">
        <div class="d-flex ga-2">
          <v-btn
            variant="tonal"
            color="primary"
            class="flex-grow-1"
            :prepend-icon="mdiRing"
            @click="ui.openDialog('partner', person.id)"
          >
            Partner
          </v-btn>
          <v-btn
            variant="tonal"
            color="primary"
            class="flex-grow-1"
            :prepend-icon="mdiHumanMaleChild"
            @click="ui.openDialog('child', person.id)"
          >
            Child
          </v-btn>
        </div>
        <v-btn
          variant="tonal"
          color="primary"
          :prepend-icon="mdiAccountSupervisorOutline"
          :disabled="!family.canAddParents(person.id)"
          @click="ui.openDialog('parents', person.id)"
        >
          {{ parentsLabel }}
        </v-btn>
        <div class="d-flex ga-2 mt-1">
          <v-btn
            variant="text"
            class="flex-grow-1"
            :prepend-icon="mdiPencilOutline"
            @click="ui.openDialog('edit', person.id)"
          >
            Edit
          </v-btn>
          <v-btn
            variant="text"
            color="error"
            class="flex-grow-1"
            :prepend-icon="mdiTrashCanOutline"
            @click="confirmDelete"
          >
            Remove
          </v-btn>
        </div>
      </div>
    </div>
  </v-navigation-drawer>
</template>

<style scoped>
.ft-relative {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  text-align: left;
  padding: 8px 10px;
  border-radius: 8px;
  transition: background 120ms ease;
}
.ft-relative:hover {
  background: var(--color-parchment);
}
.ft-relative__name {
  font-size: 0.875rem;
  color: var(--color-ink);
}
.ft-relative__dates {
  font-size: 0.6875rem;
  color: var(--color-ink-soft);
  flex: none;
}
</style>
