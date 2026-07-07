<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PersonDraft } from '../types'
import { useFamilyStore } from '../stores/family'
import { useUiStore } from '../stores/ui'
import PersonFields from './PersonFields.vue'

const family = useFamilyStore()
const ui = useUiStore()

const open = computed({
  get: () => ui.dialog !== null,
  set: (v: boolean) => {
    if (!v) ui.closeDialog()
  },
})

const target = computed(() =>
  ui.dialog?.targetId ? (family.people[ui.dialog.targetId] ?? null) : null,
)
const targetName = computed(() =>
  target.value ? `${target.value.firstName} ${target.value.lastName}`.trim() : '',
)

/**
 * When the person already has one recorded parent, the "parents" dialog
 * fills the open slot instead of creating a fresh pair.
 */
const soleParent = computed(() =>
  ui.dialog?.mode === 'parents' && target.value
    ? family.soleParentOf(target.value.id)
    : null,
)
const soleParentName = computed(() =>
  soleParent.value
    ? `${soleParent.value.firstName} ${soleParent.value.lastName}`.trim()
    : '',
)
/** siblings sharing the same single-parent union */
const otherParentSiblings = computed(() => {
  if (!soleParent.value || !target.value) return []
  const u = family.parentUnionOf(target.value.id)
  if (!u) return []
  return u.childIds
    .filter((c) => c !== target.value!.id)
    .map((c) => family.people[c])
    .filter(Boolean)
})
const siblingNames = computed(() => {
  const names = otherParentSiblings.value.map((s) => s.firstName || 'Unnamed')
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
})
/** the recorded parent's partners can be linked as the other parent */
const otherParentCandidates = computed(() => {
  if (!soleParent.value) return []
  return family.partnersOf(soleParent.value.id).map((p) => ({
    title: `${p.firstName} ${p.lastName}`.trim() || 'Unnamed',
    value: p.id,
  }))
})

const title = computed(() => {
  switch (ui.dialog?.mode) {
    case 'root':
      return family.personCount === 0 ? 'Add the first person' : 'Add a person'
    case 'partner':
      return `Add a partner of ${targetName.value}`
    case 'child':
      return `Add a child of ${targetName.value}`
    case 'parents':
      return soleParent.value
        ? `Add the other parent of ${targetName.value}`
        : `Add parents of ${targetName.value}`
    case 'edit':
      return `Edit ${targetName.value}`
    default:
      return ''
  }
})

const subtitle = computed(() => {
  switch (ui.dialog?.mode) {
    case 'root':
      return family.personCount === 0
        ? ''
        : 'Added on their own — connect them to family from their card.'
    case 'parents':
      return soleParent.value
        ? `${soleParentName.value} is recorded as one parent.`
        : 'One parent is enough; add the second if known.'
    default:
      return ''
  }
})

function blankDraft(lastName = ''): PersonDraft {
  return {
    firstName: '',
    lastName,
    gender: 'unspecified',
    birthYear: null,
    deathYear: null,
    notes: '',
  }
}

const draft = ref<PersonDraft>(blankDraft())
const secondDraft = ref<PersonDraft>(blankDraft())
const withSecondParent = ref(true)
const otherParentId = ref<string>('')
/** 'new' or an existing person's id */
const otherParentChoice = ref<string>('new')
const includeSiblings = ref(true)
const formRef = ref<{ validate: () => Promise<{ valid: boolean }> } | null>(null)

const otherParentItems = computed(() => {
  if (ui.dialog?.mode !== 'child' || !target.value) return []
  const partners = family.partnersOf(target.value.id)
  return [
    ...partners.map((p) => ({
      title: `${p.firstName} ${p.lastName}`.trim(),
      value: p.id,
    })),
    { title: 'Not listed / unknown', value: '' },
  ]
})

watch(
  () => ui.dialog,
  (d) => {
    if (!d) return
    if (d.mode === 'edit' && target.value) {
      const { firstName, lastName, gender, birthYear, deathYear, notes } = target.value
      draft.value = { firstName, lastName, gender, birthYear, deathYear, notes }
    } else if (d.mode === 'child') {
      draft.value = blankDraft(target.value?.lastName ?? '')
      otherParentId.value = (otherParentItems.value[0]?.value as string) ?? ''
    } else if (d.mode === 'parents') {
      draft.value = blankDraft(target.value?.lastName ?? '')
      secondDraft.value = blankDraft(target.value?.lastName ?? '')
      withSecondParent.value = true
      otherParentChoice.value = (otherParentCandidates.value[0]?.value as string) ?? 'new'
      includeSiblings.value = true
    } else {
      draft.value = blankDraft()
    }
  },
)

const saveLabel = computed(() => {
  if (ui.dialog?.mode === 'edit') return 'Save changes'
  if (soleParent.value && otherParentChoice.value !== 'new') return 'Record parent'
  return 'Add to tree'
})

async function save() {
  const result = await formRef.value?.validate()
  if (!result?.valid || !ui.dialog) return
  const d = ui.dialog
  const data = { ...draft.value }
  switch (d.mode) {
    case 'root':
      family.addRootPerson(data)
      break
    case 'partner':
      if (d.targetId) family.addPartner(d.targetId, data)
      break
    case 'child':
      if (d.targetId) family.addChild(d.targetId, data, otherParentId.value || undefined)
      break
    case 'parents':
      if (!d.targetId) break
      if (soleParent.value) {
        if (otherParentChoice.value === 'new') {
          family.addOtherParent(d.targetId, data, includeSiblings.value)
        } else {
          family.linkOtherParent(d.targetId, otherParentChoice.value, includeSiblings.value)
        }
      } else {
        family.addParents(
          d.targetId,
          data,
          withSecondParent.value ? { ...secondDraft.value } : undefined,
        )
      }
      break
    case 'edit':
      if (d.targetId) family.updatePerson(d.targetId, data)
      break
  }
  ui.closeDialog()
}
</script>

<template>
  <v-dialog v-model="open">
    <v-card class="pa-2" rounded="xl">
      <v-card-title class="font-display pt-4 text-wrap" style="font-size: 1.25rem">
        {{ title }}
      </v-card-title>
      <v-card-subtitle v-if="subtitle" class="text-wrap">{{ subtitle }}</v-card-subtitle>

      <v-card-text class="pb-0">
        <v-form ref="formRef" @submit.prevent="save">
          <template v-if="ui.dialog?.mode === 'parents' && soleParent">
            <v-select
              v-if="otherParentCandidates.length > 0"
              v-model="otherParentChoice"
              label="Who is the other parent?"
              :items="[...otherParentCandidates, { title: 'Someone new', value: 'new' }]"
            />
            <PersonFields v-if="otherParentChoice === 'new'" v-model="draft" />
            <v-checkbox
              v-if="otherParentSiblings.length > 0"
              v-model="includeSiblings"
              color="primary"
              density="compact"
              hide-details
              class="mb-2"
              :label="`Also the parent of ${siblingNames}`"
            />
          </template>

          <template v-else-if="ui.dialog?.mode === 'parents'">
            <div class="eyebrow mb-3" style="color: var(--color-brass-deep)">First parent</div>
            <PersonFields v-model="draft" />
            <v-switch
              v-model="withSecondParent"
              label="Add a second parent"
              color="primary"
              density="compact"
              hide-details
              class="mb-2"
            />
            <template v-if="withSecondParent">
              <div class="eyebrow mb-3" style="color: var(--color-brass-deep)">Second parent</div>
              <PersonFields v-model="secondDraft" />
            </template>
          </template>

          <template v-else>
            <v-select
              v-if="ui.dialog?.mode === 'child' && otherParentItems.length > 1"
              v-model="otherParentId"
              label="Other parent"
              :items="otherParentItems"
            />
            <PersonFields v-model="draft" :with-notes="ui.dialog?.mode === 'edit'" />
          </template>
        </v-form>
      </v-card-text>

      <v-card-actions class="px-6 pb-4">
        <v-spacer />
        <v-btn variant="text" @click="open = false">Cancel</v-btn>
        <v-btn color="primary" variant="flat" @click="save">
          {{ saveLabel }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
