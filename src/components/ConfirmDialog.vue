<script setup lang="ts">
import { computed } from 'vue'
import { useUiStore } from '../stores/ui'

const ui = useUiStore()

const open = computed({
  get: () => ui.confirm !== null,
  set: (v: boolean) => {
    if (!v) ui.closeConfirm()
  },
})

function run() {
  ui.confirm?.onConfirm()
  ui.closeConfirm()
}
</script>

<template>
  <v-dialog v-model="open" max-width="400">
    <v-card v-if="ui.confirm" class="pa-2" rounded="xl">
      <v-card-title class="font-display pt-4 text-wrap" style="font-size: 1.125rem">
        {{ ui.confirm.title }}
      </v-card-title>
      <v-card-text class="pt-1">{{ ui.confirm.message }}</v-card-text>
      <v-card-actions class="px-4 pb-3">
        <v-spacer />
        <v-btn variant="text" @click="open = false">Cancel</v-btn>
        <v-btn color="error" variant="flat" @click="run">{{ ui.confirm.actionLabel }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
