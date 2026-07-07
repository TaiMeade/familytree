<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  mdiAccountPlusOutline,
  mdiDotsVertical,
  mdiFamilyTree,
  mdiDeleteSweepOutline,
  mdiMagnify,
  mdiUndoVariant,
  mdiDownloadOutline,
  mdiUploadOutline,
} from '@mdi/js'
import { toRoman } from './lib/treeLayout'
import { useFamilyStore } from './stores/family'
import { useUiStore } from './stores/ui'
import TreeCanvas from './components/TreeCanvas.vue'
import PersonDrawer from './components/PersonDrawer.vue'
import PersonDialog from './components/PersonDialog.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'

const family = useFamilyStore()
const ui = useUiStore()

const treeStats = computed(() => {
  const n = family.personCount
  const g = family.layout.generationCount
  if (n === 0) return ''
  return `${n} ${n === 1 ? 'person' : 'people'} · Gen ${toRoman(g)}`
})

// --- find a person ---------------------------------------------------------
const search = ref<string | null>(null)
const searchText = ref('')
const searchItems = computed(() =>
  Object.values(family.people)
    .map((p) => ({ title: `${p.firstName} ${p.lastName}`.trim() || 'Unnamed', value: p.id }))
    .sort((a, b) => a.title.localeCompare(b.title)),
)
function goToPerson(id: string | null) {
  if (!id) return
  family.focusPerson(id)
  nextTick(() => {
    search.value = null
    searchText.value = ''
  })
}

// --- export / import -------------------------------------------------------
function exportTree() {
  const blob = new Blob([family.serialize()], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${family.treeName.replace(/[^\w\- ]+/g, '').trim() || 'family-tree'}.json`
  a.click()
  URL.revokeObjectURL(url)
}

const filePicker = ref<HTMLInputElement | null>(null)
function pickImport() {
  filePicker.value?.click()
}
async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const text = await file.text()
  if (family.importTree(text)) {
    ui.toast(`Imported “${family.treeName}” — ${family.personCount} people`)
  } else {
    ui.toast('Could not read that file. Choose a JSON file exported from FamilyTree.')
  }
}

const snackbarOpen = computed({
  get: () => ui.notice !== null,
  set: (v: boolean) => {
    if (!v) ui.clearNotice()
  },
})

// --- undo ------------------------------------------------------------------
function onKeydown(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return
  const t = e.target as HTMLElement | null
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
  if (ui.dialog || ui.confirm) return
  e.preventDefault()
  family.undo()
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

function confirmSample() {
  if (family.personCount === 0) {
    family.loadSample()
    return
  }
  ui.ask({
    title: 'Replace this tree with the sample family?',
    message: 'Your current tree will be replaced. You can undo this.',
    actionLabel: 'Load sample',
    onConfirm: () => family.loadSample(),
  })
}

function confirmClear() {
  ui.ask({
    title: 'Clear the whole tree?',
    message: `Every person in “${family.treeName}” will be removed. You can undo this.`,
    actionLabel: 'Clear tree',
    onConfirm: () => family.clearTree(),
  })
}
</script>

<template>
  <v-app>
    <v-app-bar flat height="64" color="background" class="border-b">
      <div class="d-flex align-center ga-3 ps-5">
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
          <circle cx="16" cy="19" r="8" fill="none" stroke="var(--color-brass)" stroke-width="2.5" />
          <path d="M16 11 C16 6 19 4 23 4 C23 9 20 11 16 11 Z" fill="var(--color-pine)" />
        </svg>
        <span class="font-display" style="font-size: 1.125rem">FamilyTree</span>
        <span aria-hidden="true" style="color: var(--color-sage)">·</span>
        <input
          v-model="family.treeName"
          class="ft-tree-name"
          aria-label="Tree name"
          spellcheck="false"
        />
      </div>

      <v-spacer />

      <v-autocomplete
        v-if="family.personCount > 0"
        v-model="search"
        v-model:search="searchText"
        :items="searchItems"
        placeholder="Find a person"
        persistent-placeholder
        density="compact"
        variant="outlined"
        hide-details
        rounded="lg"
        menu-icon=""
        auto-select-first
        no-data-text="No one by that name yet"
        :prepend-inner-icon="mdiMagnify"
        class="ft-search me-4"
        @update:model-value="goToPerson"
      />

      <span v-if="treeStats" class="font-mono me-4 d-none d-md-inline" style="font-size: 0.6875rem; color: var(--color-ink-soft); letter-spacing: 0.08em; text-transform: uppercase">
        {{ treeStats }}
      </span>

      <v-btn
        variant="text"
        :icon="mdiUndoVariant"
        aria-label="Undo (Ctrl+Z)"
        :disabled="!family.canUndo"
        class="me-1"
        @click="family.undo()"
      />

      <v-btn
        color="primary"
        variant="flat"
        :prepend-icon="mdiAccountPlusOutline"
        class="me-2"
        @click="ui.openDialog('root')"
      >
        Add person
      </v-btn>

      <v-menu location="bottom end">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            variant="text"
            :icon="mdiDotsVertical"
            aria-label="Tree options"
            class="me-3"
          />
        </template>
        <v-list density="compact">
          <v-list-item
            :prepend-icon="mdiDownloadOutline"
            title="Export tree (JSON)"
            :disabled="family.personCount === 0"
            @click="exportTree"
          />
          <v-list-item
            :prepend-icon="mdiUploadOutline"
            title="Import tree…"
            @click="pickImport"
          />
          <v-divider class="my-1" />
          <v-list-item
            :prepend-icon="mdiFamilyTree"
            title="Load sample family"
            @click="confirmSample"
          />
          <v-list-item
            :prepend-icon="mdiDeleteSweepOutline"
            title="Clear tree"
            :disabled="family.personCount === 0"
            @click="confirmClear"
          />
        </v-list>
      </v-menu>
    </v-app-bar>

    <v-main>
      <TreeCanvas />
    </v-main>

    <PersonDrawer />
    <PersonDialog />
    <ConfirmDialog />

    <input
      ref="filePicker"
      type="file"
      accept="application/json,.json"
      class="d-none"
      @change="onImportFile"
    />

    <v-snackbar v-model="snackbarOpen" :timeout="3500" location="bottom" rounded="lg">
      {{ ui.notice }}
    </v-snackbar>
  </v-app>
</template>

<style scoped>
.ft-tree-name {
  font-family: var(--font-body);
  font-weight: 500;
  font-size: 0.9375rem;
  color: var(--color-ink);
  background: transparent;
  border: none;
  border-bottom: 1px dashed transparent;
  padding: 2px 4px;
  min-width: 60px;
  width: 180px;
  transition: border-color 140ms ease;
}
.ft-tree-name:hover {
  border-bottom-color: var(--color-sage);
}
.ft-tree-name:focus {
  outline: none;
  border-bottom-color: var(--color-brass);
}

.ft-search {
  width: 230px;
  min-width: 160px;
  flex: 0 1 auto;
}
@media (max-width: 599px) {
  .ft-search {
    display: none;
  }
}
</style>
