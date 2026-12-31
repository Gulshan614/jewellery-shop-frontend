import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { applyAppearance, COLOUR_KEYS, DEFAULT_LOOK, HEX, PRESETS, type Appearance } from '../theme/appearance'

interface UiState {
  /** The saved look. */
  look: Appearance
  /** A look being tried out. It is painted but never stored until it is saved. */
  draft: Appearance | null
  /** Desktop sidebar shown as icons only. */
  collapsed: boolean
  preview: (look: Appearance) => void
  cancelPreview: () => void
  saveLook: () => void
  toggleSidebar: () => void
}

const presetFor = (theme: unknown) => PRESETS.find((p) => p.id === theme)?.look ?? DEFAULT_LOOK

/** Only what differs from the theme is stored, so later improvements to a theme reach its users. */
function changesOnly(look: Appearance): Partial<Appearance> {
  const from = presetFor(look.theme)
  return Object.fromEntries(Object.entries(look).filter(([k, v]) => k === 'theme' || v !== from[k as keyof Appearance]))
}

/** Rebuilds a stored look and drops anything unreadable, so a damaged entry cannot break the page. */
function restore(saved: unknown): Appearance {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<Appearance>
  const from = presetFor(s.theme)
  const look = { ...from, ...s }
  for (const k of COLOUR_KEYS) if (!(HEX.test(look[k]) || (k === 'header' && look[k] === 'blend'))) look[k] = from[k]
  if (!(look.silkIntensity >= 0 && look.silkIntensity <= 100)) look.silkIntensity = from.silkIntensity
  return look
}

/** Names of the first four themes, before looks could be customised. */
const RENAMED: Record<string, string> = { midnight: 'obsidian', rose: 'rosegold' }

/** Per-viewer interface preferences, remembered in localStorage. */
export const useUi = create<UiState>()(
  persist(
    (set) => ({
      look: DEFAULT_LOOK,
      draft: null,
      collapsed: false,
      preview: (draft) => set({ draft }),
      cancelPreview: () => set({ draft: null }),
      saveLook: () => set((s) => ({ look: s.draft ?? s.look, draft: null })),
      toggleSidebar: () => set((s) => ({ collapsed: !s.collapsed })),
    }),
    {
      name: 'aurelle.ui',
      version: 3,
      partialize: ({ look, collapsed }) => ({ look: changesOnly(look), collapsed }),
      migrate: (old) => {
        const o = (old ?? {}) as { theme?: string; look?: Partial<Appearance>; collapsed?: boolean }
        const theme = o.look?.theme ?? o.theme ?? ''
        return { look: theme === 'custom' && o.look ? o.look : { theme: RENAMED[theme] ?? theme }, collapsed: !!o.collapsed }
      },
      merge: (saved, now) => {
        const s = (saved ?? {}) as { look?: unknown; collapsed?: boolean }
        return { ...now, collapsed: !!s.collapsed, look: restore(s.look) }
      },
    },
  ),
)

/** The look on screen: the one being tried out, otherwise the saved one. */
export const shownLook = (s: UiState) => s.draft ?? s.look

applyAppearance(shownLook(useUi.getState()))
useUi.subscribe((state, prev) => {
  const [now, before] = [shownLook(state), shownLook(prev)]
  // Fade between whole looks, but follow a colour picker or slider without lag.
  if (now !== before) applyAppearance(now, now.theme !== before.theme || !state.draft)
})
