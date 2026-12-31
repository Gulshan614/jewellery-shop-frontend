import type { Stone } from './gem'

/* What can be chosen for the solitaire. Kept apart from the 3D code, which loads later. */

export const METALS = {
  gold: { text: 'Yellow gold', colour: '#FFD79B', swatch: 'linear-gradient(135deg,#fbeab9,#d9a648 55%,#a8742a)' },
  rose: { text: 'Rose gold', colour: '#F6BCA4', swatch: 'linear-gradient(135deg,#fadccf,#d5917a 55%,#a5614c)' },
  platinum: { text: 'Platinum', colour: '#E4E5E6', swatch: 'linear-gradient(135deg,#ffffff,#b9c1c7 55%,#7f8a93)' },
} as const
export type MetalId = keyof typeof METALS

export const STONES = {
  diamond: {
    text: 'Diamond',
    swatch: 'conic-gradient(from 20deg,#fff,#b9cbd6,#fff,#8fa7b5,#f4fbff,#c5d6e0,#fff,#9db3c0,#fff)',
    optics: { index: 2.42, fire: 0.016, absorb: [0.016, 0.01, 0.004] },
  },
  emerald: {
    text: 'Emerald',
    swatch: 'conic-gradient(from 20deg,#8ff0bf,#0c7a49,#35c486,#045232,#6fe0aa,#0f8a55,#2bb57a,#064a2e,#8ff0bf)',
    optics: { index: 1.6, fire: 0.012, absorb: [1.7, 0.24, 0.82] },
  },
  sapphire: {
    text: 'Sapphire',
    swatch: 'conic-gradient(from 20deg,#9cc0ff,#123c9c,#4479e6,#0a2468,#7fa9fb,#1a4ab4,#3a6ddb,#0b2a75,#9cc0ff)',
    optics: { index: 1.77, fire: 0.014, absorb: [1.9, 1.05, 0.16] },
  },
  ruby: {
    text: 'Ruby',
    swatch: 'conic-gradient(from 20deg,#ffa3b0,#a3112c,#e8405c,#6d0a1d,#fb8495,#b81835,#dc3350,#790c22,#ffa3b0)',
    optics: { index: 1.77, fire: 0.014, absorb: [0.14, 2.1, 1.35] },
  },
} as const satisfies Record<string, { text: string; swatch: string; optics: Stone }>
export type StoneId = keyof typeof STONES

export const CARATS = { min: 1, max: 4, step: 0.5 }
