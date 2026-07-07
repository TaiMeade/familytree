# FamilyTree

A private, living family archive — this is the front-end prototype: build and
explore a family tree on an interactive canvas. The idea note lives in the
Obsidian vault at `projects/Web Apps/FamilyTree.md`.

**Current scope:** front end only. The tree lives in memory — nothing is
persisted yet. Refreshing the page starts over.

## Stack

- Vue 3 + TypeScript (Vite)
- Vuetify 3 (app shell, dialogs, drawer) — custom "Family Ledger" theme
- Tailwind CSS v4 (utilities only; preflight off so it can't clash with Vuetify)
- Pinia (in-memory tree state)
- Custom pure-TS tidy-tree layout engine (`src/lib/treeLayout.ts`)

## Develop

```sh
npm install
npm run dev      # dev server
npm run build    # typecheck (vue-tsc) + production build
```

## How the tree works

People and **unions** (partnerships with up to two partners and any number of
children) form the graph. The layout engine places every person exactly once:
roots at the top, children beneath the brass ring that marks their parents'
union. Partners without recorded parents sit in the same row as their spouse;
remarriages read as `[partner] — [person] — [partner]` with a ring per union.

Grow the tree from any card's **+** button or the profile drawer: add a
partner, a child (choosing which partnership it belongs to), or parents.
"Add parents" is available while the person has none recorded and no partner
of theirs is already placed under parents — one family line per couple keeps
the chart a tree.

## Deferred (per the vault note)

Persistence, document vault, stories/oral history, collaboration and
permissions, timeline view, medical history, reminders.
