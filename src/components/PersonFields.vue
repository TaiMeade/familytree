<script setup lang="ts">
import type { Gender, PersonDraft } from '../types'

const draft = defineModel<PersonDraft>({ required: true })

defineProps<{ withNotes?: boolean }>()

const genderItems: { title: string; value: Gender }[] = [
  { title: 'Female', value: 'female' },
  { title: 'Male', value: 'male' },
  { title: 'Not specified', value: 'unspecified' },
]

const required = (v: string) => (v && v.trim().length > 0) || 'First name is required'
const yearRule = (v: number | null) =>
  v === null || (v >= 1 && v <= 3000) || 'Enter a valid year'

function toYear(v: string): number | null {
  const n = parseInt(v, 10)
  return Number.isFinite(n) ? n : null
}
</script>

<template>
  <div class="grid grid-cols-2 gap-x-3">
    <v-text-field
      v-model="draft.firstName"
      label="First name"
      :rules="[required]"
      autofocus
    />
    <v-text-field v-model="draft.lastName" label="Last name" />
    <v-text-field
      :model-value="draft.birthYear ?? ''"
      label="Birth year"
      type="number"
      :rules="[yearRule(draft.birthYear)]"
      @update:model-value="draft.birthYear = toYear($event)"
    />
    <v-text-field
      :model-value="draft.deathYear ?? ''"
      label="Death year"
      type="number"
      :rules="[yearRule(draft.deathYear)]"
      hint="Leave blank if living"
      persistent-hint
      @update:model-value="draft.deathYear = toYear($event)"
    />
    <v-select
      v-model="draft.gender"
      label="Gender"
      :items="genderItems"
      class="col-span-2"
    />
    <v-textarea
      v-if="withNotes"
      v-model="draft.notes"
      label="Notes"
      rows="3"
      auto-grow
      class="col-span-2"
      hint="Stories, places, anything worth remembering"
      persistent-hint
    />
  </div>
</template>
