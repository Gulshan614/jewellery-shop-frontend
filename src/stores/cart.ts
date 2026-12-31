import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface CartState {
  /** productId -> quantity */
  lines: Record<number, number>
  add: (productId: number) => void
  setQty: (productId: number, qty: number) => void
  clear: () => void
}

/** The sale being rung up. Survives moving between pages and a refresh. */
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: {},
      add: (id) => set((s) => ({ lines: { ...s.lines, [id]: (s.lines[id] ?? 0) + 1 } })),
      setQty: (id, qty) =>
        set((s) => {
          const lines = { ...s.lines }
          if (qty > 0) lines[id] = qty
          else delete lines[id]
          return { lines }
        }),
      clear: () => set({ lines: {} }),
    }),
    { name: 'aurelle.cart' },
  ),
)
