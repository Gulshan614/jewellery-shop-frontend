import type { MetalType } from '../types/enums'

/**
 * Jewellery photography served from `public/images` (Pexels License, see
 * `public/images/CREDITS.md`). The backend stores no product photos, so a piece gets the picture
 * that best fits its name, then its category. They are representative, not the exact piece.
 * `index.css` sets a focal point for the few whose jewel is not in the middle.
 */

export const PRODUCT_PHOTOS = {
  necklace: '/images/necklace-set.jpg',
  haar: '/images/necklace-set-2.jpg',
  choker: '/images/products/kundan-choker.webp',
  emerald: '/images/products/emerald-necklace.webp',
  earrings: '/images/earrings-jhumka.jpg',
  studs: '/images/products/diamond-studs.webp',
  bangles: '/images/bangles.jpg',
  kada: '/images/products/kada.webp',
  rings: '/images/rings.jpg',
  bands: '/images/rings-box.jpg',
  solitaire: '/images/products/solitaire.webp',
  gemRing: '/images/products/gemstone-ring.webp',
  navratna: '/images/products/navratna-ring.webp',
  mensRing: '/images/products/mens-ring.webp',
  chain: '/images/chain.jpg',
  curbChain: '/images/products/curb-chain.webp',
  pendant: '/images/pendant.jpg',
  anklet: '/images/products/anklet.webp',
  coins: '/images/products/gold-coins.webp',
} as const

// Particular kinds first, then the general one. Earrings come before rings ('earrings' contains
// 'ring'), and words are matched whole where a longer word hides them ('pearl' contains 'ear').
const MATCHERS: [RegExp, string][] = [
  [/\bcoins?\b|bullion/i, PRODUCT_PHOTOS.coins],
  [/anklet|payal|ghungroo/i, PRODUCT_PHOTOS.anklet],
  [/\bstuds?\b|(diamond|solitaire).*\bear/i, PRODUCT_PHOTOS.studs],
  [/\bear|jhumk|\bbali\b/i, PRODUCT_PHOTOS.earrings],
  [/kundan|choker|polki/i, PRODUCT_PHOTOS.choker],
  [/emerald.*(necklace|haar|pendant|\bset\b)/i, PRODUCT_PHOTOS.emerald],
  [/haar|mangal/i, PRODUCT_PHOTOS.haar],
  [/necklace|\bset\b/i, PRODUCT_PHOTOS.necklace],
  [/(box|curb|cuban|italian|figaro|link).*chain/i, PRODUCT_PHOTOS.curbChain],
  [/chain/i, PRODUCT_PHOTOS.chain],
  [/kada|cuff/i, PRODUCT_PHOTOS.kada],
  [/bangle|bracelet|kangan/i, PRODUCT_PHOTOS.bangles],
  [/navratna/i, PRODUCT_PHOTOS.navratna],
  [/(cocktail|ruby|sapphire|emerald|gemstone).*\bring/i, PRODUCT_PHOTOS.gemRing],
  [/solitaire|engagement/i, PRODUCT_PHOTOS.solitaire],
  [/\bbands?\b|wedding/i, PRODUCT_PHOTOS.bands],
  [/signet|(\bmen'?s|\bgents).*\b(ring|band)/i, PRODUCT_PHOTOS.mensRing],
  [/\brings?\b/i, PRODUCT_PHOTOS.rings],
  [/pendant|locket/i, PRODUCT_PHOTOS.pendant],
]

interface Pictured {
  name?: string | null
  category?: string | null
  metalType?: MetalType | null
}

/** A photo for a piece, or `null` when none fits (the line-art badge is used instead). */
export function photoFor({ name, category, metalType }: Pictured): string | null {
  const text = `${name ?? ''} ${category ?? ''}`
  // The coins in the picture are plainly gold.
  if (/\bcoins?\b/i.test(text) && (metalType === 'SILVER' || /silver/i.test(text))) return null
  for (const [re, photo] of MATCHERS) if (re.test(text)) return photo
  return null
}
