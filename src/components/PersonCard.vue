<script setup lang="ts">
import { computed } from 'vue'
import { mdiPlus, mdiRing, mdiHumanMaleChild, mdiAccountSupervisorOutline } from '@mdi/js'
import type { PlacedPerson } from '../lib/treeLayout'
import { CARD_H, CARD_W, toRoman } from '../lib/treeLayout'
import { useFamilyStore } from '../stores/family'
import { useUiStore } from '../stores/ui'

const props = defineProps<{ placed: PlacedPerson }>()

const family = useFamilyStore()
const ui = useUiStore()

const person = computed(() => props.placed.person)
const isSelected = computed(() => family.selectedId === person.value.id)
const initials = computed(() =>
  `${person.value.firstName[0] ?? ''}${person.value.lastName[0] ?? ''}`.toUpperCase(),
)
const fullName = computed(() =>
  `${person.value.firstName} ${person.value.lastName}`.trim(),
)
const dates = computed(() => {
  const { birthYear, deathYear } = person.value
  if (birthYear && deathYear) return `${birthYear} – ${deathYear}`
  if (birthYear) return `b. ${birthYear}`
  if (deathYear) return `d. ${deathYear}`
  return '· · ·'
})
const genLabel = computed(() => `Gen ${toRoman(props.placed.generation + 1)}`)
const parentsLabel = computed(() =>
  family.soleParentOf(person.value.id) ? 'Add other parent' : 'Add parents',
)

function select() {
  family.selectPerson(person.value.id)
}
</script>

<template>
  <div
    class="ft-card ft-card-enter"
    :class="{ 'ft-card--selected': isSelected }"
    :style="{
      left: `${placed.x}px`,
      top: `${placed.y}px`,
      width: `${CARD_W}px`,
      height: `${CARD_H}px`,
    }"
    role="button"
    tabindex="0"
    :aria-label="`${fullName}, ${dates}, ${genLabel}`"
    @click.stop="select"
    @keydown.enter.prevent="select"
    @keydown.space.prevent="select"
  >
    <div class="ft-card__avatar font-display" aria-hidden="true">{{ initials }}</div>
    <div class="min-w-0 flex-1">
      <div class="eyebrow ft-card__gen">{{ genLabel }}</div>
      <div class="ft-card__name font-display" :title="fullName">{{ fullName }}</div>
      <div class="ft-card__dates font-mono">{{ dates }}</div>
    </div>

    <v-menu location="bottom center">
      <template #activator="{ props: menuProps }">
        <button
          v-bind="menuProps"
          class="ft-card__add"
          :aria-label="`Add a relative of ${fullName}`"
          @click.stop
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path :d="mdiPlus" fill="currentColor" />
          </svg>
        </button>
      </template>
      <v-list density="compact" class="py-1">
        <v-list-item
          :prepend-icon="mdiRing"
          title="Add partner"
          @click="ui.openDialog('partner', person.id)"
        />
        <v-list-item
          :prepend-icon="mdiHumanMaleChild"
          title="Add child"
          @click="ui.openDialog('child', person.id)"
        />
        <v-list-item
          :prepend-icon="mdiAccountSupervisorOutline"
          :title="parentsLabel"
          :disabled="!family.canAddParents(person.id)"
          @click="ui.openDialog('parents', person.id)"
        />
      </v-list>
    </v-menu>
  </div>
</template>

<style scoped>
.ft-card {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  background: var(--color-card);
  border: 1px solid #ddd8c8;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(56, 48, 30, 0.08);
  cursor: pointer;
  transition:
    border-color 140ms ease,
    box-shadow 140ms ease,
    translate 140ms ease;
}
.ft-card:hover {
  border-color: var(--color-sage);
  translate: 0 -1px;
  box-shadow: 0 3px 10px rgba(31, 42, 33, 0.1);
}
.ft-card--selected {
  border-color: var(--color-pine);
  box-shadow:
    0 0 0 1px var(--color-pine),
    0 6px 18px rgba(51, 96, 74, 0.18);
}

.ft-card__avatar {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 9999px;
  display: grid;
  place-items: center;
  font-size: 0.8125rem;
  color: var(--color-pine-deep);
  background: var(--color-sage-soft);
  border: 1px solid rgba(51, 96, 74, 0.14);
}

.ft-card__gen {
  color: #79876f;
  margin-bottom: 1px;
}
.ft-card--selected .ft-card__gen {
  color: var(--color-brass-deep);
}

.ft-card__name {
  font-size: 0.9375rem;
  line-height: 1.3;
  color: var(--color-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ft-card__dates {
  font-size: 0.6875rem;
  color: var(--color-ink-soft);
  margin-top: 2px;
}

.ft-card__add {
  position: absolute;
  left: 50%;
  bottom: -12px;
  translate: -50% 0;
  width: 24px;
  height: 24px;
  border-radius: 9999px;
  display: grid;
  place-items: center;
  color: #fff;
  background: var(--color-pine);
  border: 2px solid var(--color-card);
  opacity: 0;
  cursor: pointer;
  transition: opacity 140ms ease, background 140ms ease;
}
.ft-card:hover .ft-card__add,
.ft-card--selected .ft-card__add,
.ft-card__add:focus-visible {
  opacity: 1;
}
.ft-card__add:hover {
  background: var(--color-pine-deep);
}
</style>
