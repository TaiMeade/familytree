import { ref } from 'vue'
import { defineStore } from 'pinia'

export type DialogMode = 'root' | 'partner' | 'child' | 'parents' | 'edit'

export interface DialogRequest {
  mode: DialogMode
  /** the person the new relative attaches to (or the person being edited) */
  targetId: string | null
}

export interface ConfirmRequest {
  title: string
  message: string
  actionLabel: string
  onConfirm: () => void
}

export const useUiStore = defineStore('ui', () => {
  const dialog = ref<DialogRequest | null>(null)
  const confirm = ref<ConfirmRequest | null>(null)
  /** transient snackbar message */
  const notice = ref<string | null>(null)

  function openDialog(mode: DialogMode, targetId: string | null = null) {
    dialog.value = { mode, targetId }
  }
  function closeDialog() {
    dialog.value = null
  }
  function ask(request: ConfirmRequest) {
    confirm.value = request
  }
  function closeConfirm() {
    confirm.value = null
  }
  function toast(message: string) {
    notice.value = message
  }
  function clearNotice() {
    notice.value = null
  }

  return { dialog, confirm, notice, openDialog, closeDialog, ask, closeConfirm, toast, clearNotice }
})
