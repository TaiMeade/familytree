<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { mdiPlus, mdiMinus, mdiCropFree } from '@mdi/js'
import { CARD_H, CARD_W, LEVEL_GAP, RING_R, toRoman } from '../lib/treeLayout'
import { useFamilyStore } from '../stores/family'
import PersonCard from './PersonCard.vue'
import EmptyState from './EmptyState.vue'

const family = useFamilyStore()
const layout = computed(() => family.layout)

const viewport = ref<HTMLElement | null>(null)
const scale = ref(1)
const panX = ref(0)
const panY = ref(0)
const smooth = ref(false)

const MIN_SCALE = 0.2
const MAX_SCALE = 2
const FIT_PAD = 72

const stageStyle = computed(() => ({
  transform: `translate(${panX.value}px, ${panY.value}px) scale(${scale.value})`,
  width: `${layout.value.width}px`,
  height: `${layout.value.height}px`,
  transition: smooth.value ? 'transform 320ms cubic-bezier(0.2, 0.8, 0.3, 1)' : 'none',
}))

/**
 * The sap line: every connector between the selected person and their
 * founders lights up in brass — parent limbs, the couples' cords, and
 * the rings they hang from.
 */
const lineage = computed(() => {
  const unions = new Set<string>()
  const drops = new Set<string>()
  const seen = new Set<string>()
  let frontier = family.selectedId ? [family.selectedId] : []
  frontier.forEach((p) => seen.add(p))
  while (frontier.length) {
    const next: string[] = []
    for (const pid of frontier) {
      const u = family.parentUnionOf(pid)
      if (!u) continue
      unions.add(u.id)
      drops.add(`drop-${u.id}-${pid}`)
      for (const parent of u.partnerIds) {
        if (!seen.has(parent)) {
          seen.add(parent)
          next.push(parent)
        }
      }
    }
    frontier = next
  }
  return { unions, drops }
})

function railY(gen: number): number {
  return gen * (CARD_H + LEVEL_GAP) + CARD_H / 2 + 4
}

function fitView(animate = true) {
  const el = viewport.value
  if (!el || layout.value.width === 0) return
  const vw = el.clientWidth
  const vh = el.clientHeight
  const s = Math.min(
    (vw - FIT_PAD * 2) / layout.value.width,
    (vh - FIT_PAD * 2) / layout.value.height,
    1,
  )
  smooth.value = animate
  scale.value = Math.max(s, MIN_SCALE)
  panX.value = (vw - layout.value.width * scale.value) / 2
  panY.value = Math.max((vh - layout.value.height * scale.value) / 2, FIT_PAD / 2)
}

function zoomStep(cx: number, cy: number, factor: number) {
  const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale.value * factor))
  const ratio = next / scale.value
  panX.value = cx - (cx - panX.value) * ratio
  panY.value = cy - (cy - panY.value) * ratio
  scale.value = next
}

function zoomButtons(factor: number) {
  const el = viewport.value
  if (!el) return
  smooth.value = true
  zoomStep(el.clientWidth / 2, el.clientHeight / 2, factor)
}

function onWheel(e: WheelEvent) {
  e.preventDefault()
  const el = viewport.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  smooth.value = false
  zoomStep(e.clientX - rect.left, e.clientY - rect.top, Math.pow(1.0015, -e.deltaY))
}

// --- drag panning ---------------------------------------------------------
// Pointer capture is taken only once the drag threshold is crossed;
// capturing on pointerdown would steal the click from cards and buttons.
let dragging = false
let moved = false
let lastX = 0
let lastY = 0

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0) return
  dragging = true
  moved = false
  lastX = e.clientX
  lastY = e.clientY
}
function onPointerMove(e: PointerEvent) {
  if (!dragging) return
  const dx = e.clientX - lastX
  const dy = e.clientY - lastY
  if (!moved && Math.abs(dx) + Math.abs(dy) > 3) {
    moved = true
    viewport.value?.setPointerCapture(e.pointerId)
  }
  if (!moved) return
  smooth.value = false
  panX.value += dx
  panY.value += dy
  lastX = e.clientX
  lastY = e.clientY
}
function onPointerUp(e: PointerEvent) {
  dragging = false
  if (viewport.value?.hasPointerCapture(e.pointerId)) {
    viewport.value.releasePointerCapture(e.pointerId)
  }
}
function onBackgroundClick() {
  if (!moved) family.selectPerson(null)
}

watch(
  () => family.fitTick,
  () => requestAnimationFrame(() => fitView(true)),
)

watch(
  () => family.focusTick,
  () => {
    const id = family.focusId
    if (!id) return
    // wait for the profile drawer to finish resizing the viewport
    setTimeout(() => {
      const el = viewport.value
      // pan to the person's real card, never a ghost mirror of them
      const card = layout.value.cards.find((c) => c.person.id === id && !c.ghost)
      if (!el || !card) return
      smooth.value = true
      const s = Math.min(Math.max(scale.value, 0.9), MAX_SCALE)
      scale.value = s
      panX.value = el.clientWidth / 2 - (card.x + CARD_W / 2) * s
      panY.value = el.clientHeight / 2 - (card.y + CARD_H / 2) * s
    }, 320)
  },
)

onMounted(() => {
  requestAnimationFrame(() => fitView(false))
})

const zoomPercent = computed(() => `${Math.round(scale.value * 100)}%`)
</script>

<template>
  <div
    ref="viewport"
    class="ft-viewport"
    :class="{ 'cursor-grab': family.personCount > 0 }"
    @wheel="onWheel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @click="onBackgroundClick"
  >
    <EmptyState v-if="family.personCount === 0" />

    <div v-else class="ft-stage" :style="stageStyle">
      <svg
        class="absolute inset-0 overflow-visible"
        :width="layout.width"
        :height="layout.height"
        aria-hidden="true"
      >
        <!-- generation rail: the ledger margin counting each row -->
        <g v-if="layout.generationCount > 1">
          <text v-for="g in layout.generationCount" :key="g" class="ft-rail" x="-40" :y="railY(g - 1)">
            {{ toRoman(g) }}
          </text>
        </g>

        <g fill="none" stroke-linecap="round">
          <path
            v-for="p in layout.drops"
            :key="p.id"
            class="ft-branch"
            :class="{ 'ft-branch--lineage': lineage.drops.has(p.id) }"
            :d="p.d"
            :stroke-width="p.w"
          />
          <path
            v-for="p in layout.bars"
            :key="p.id"
            class="ft-branch"
            :class="{ 'ft-branch--lineage': lineage.unions.has(p.id.slice(4)) }"
            :d="p.d"
            :stroke-width="p.w"
          />
        </g>

        <!-- the brass ring: a union, with descendants growing from it -->
        <g>
          <circle
            v-for="r in layout.rings"
            :key="r.unionId"
            class="ft-ring"
            :class="{ 'ft-ring--lineage': lineage.unions.has(r.unionId) }"
            :cx="r.x"
            :cy="r.y"
            :r="RING_R"
          />
        </g>
      </svg>

      <PersonCard v-for="c in layout.cards" :key="c.key" :placed="c" />
    </div>

    <!-- zoom controls -->
    <div v-if="family.personCount > 0" class="ft-zoom" @pointerdown.stop @click.stop>
      <v-btn
        variant="text"
        size="small"
        :icon="mdiMinus"
        aria-label="Zoom out"
        @click="zoomButtons(1 / 1.25)"
      />
      <span class="font-mono text-[11px] w-11 text-center select-none">{{ zoomPercent }}</span>
      <v-btn
        variant="text"
        size="small"
        :icon="mdiPlus"
        aria-label="Zoom in"
        @click="zoomButtons(1.25)"
      />
      <v-divider vertical class="mx-1 my-2" />
      <v-btn
        variant="text"
        size="small"
        :icon="mdiCropFree"
        aria-label="Fit tree to view"
        @click="fitView(true)"
      />
    </div>
  </div>
</template>

<style scoped>
.ft-viewport {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--color-parchment);
  /* canopy light from above, over the quiet planting grid */
  background-image:
    radial-gradient(1100px 480px at 50% -160px, rgba(253, 252, 244, 0.95), rgba(253, 252, 244, 0) 70%),
    radial-gradient(circle, rgba(169, 188, 164, 0.3) 1px, transparent 1px);
  background-size:
    100% 100%,
    26px 26px;
  touch-action: none;
}
.ft-viewport:active {
  cursor: grabbing;
}

.ft-stage {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
}

.ft-branch {
  stroke: var(--color-bark);
  transition: stroke 240ms ease;
}
.ft-branch--lineage {
  stroke: var(--color-brass);
}

.ft-ring {
  fill: var(--color-parchment);
  stroke: var(--color-brass);
  stroke-width: 2;
  transition: fill 240ms ease;
}
.ft-ring--lineage {
  fill: var(--color-brass);
}

.ft-rail {
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.08em;
  fill: var(--color-sage-deep);
  text-anchor: end;
  user-select: none;
}

.ft-zoom {
  position: absolute;
  right: 16px;
  bottom: 16px;
  display: flex;
  align-items: center;
  background: var(--color-card);
  border: 1px solid #ddd8c8;
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(31, 42, 33, 0.1);
  padding: 2px 4px;
}
</style>
