<script setup lang="ts">
import { mdiAccountPlusOutline, mdiFamilyTree } from '@mdi/js'
import { useFamilyStore } from '../stores/family'
import { useUiStore } from '../stores/ui'

const family = useFamilyStore()
const ui = useUiStore()
</script>

<template>
  <div class="absolute inset-0 grid place-items-center p-6">
    <div class="max-w-md text-center">
      <svg viewBox="0 0 64 64" class="mx-auto mb-6" width="72" height="72" aria-hidden="true">
        <path
          d="M32 40 C32 24 40 18 52 16 C52 30 44 38 32 40 Z"
          fill="none"
          stroke="var(--color-pine)"
          stroke-width="2.5"
          stroke-linejoin="round"
        />
        <path d="M32 40 L32 52" stroke="var(--color-pine)" stroke-width="2.5" stroke-linecap="round" />
        <circle cx="32" cy="52" r="7" fill="var(--color-parchment)" stroke="var(--color-brass)" stroke-width="3" />
      </svg>

      <h2 class="font-display text-ink" style="font-size: 1.625rem; line-height: 1.3">
        Every family begins with a single name.
      </h2>
      <p class="mt-3 text-sm" style="color: var(--color-ink-soft)">
        Add the first person, then grow the tree from their card — partners,
        children, and parents. Your tree is saved in this browser as you go.
      </p>

      <div class="mt-7 flex items-center justify-center gap-3 flex-wrap">
        <v-btn
          color="primary"
          size="large"
          :prepend-icon="mdiAccountPlusOutline"
          @click.stop="ui.openDialog('root')"
        >
          Add the first person
        </v-btn>
        <v-btn
          variant="tonal"
          color="secondary"
          size="large"
          :prepend-icon="mdiFamilyTree"
          @click.stop="family.loadSample()"
        >
          Load a sample family
        </v-btn>
      </div>
    </div>
  </div>
</template>
