/**
 * Jewellery photography served from `public/images` (Pexels License, see
 * `public/images/CREDITS.md`). The backend stores no product photos, so a
 * product's category picks a representative photo.
 */

export const BRIDE_PORTRAIT = '/images/bride-portrait.jpg'
export const MODEL_TEAL_SAREE = '/images/model-teal-saree.jpg'
export const MODEL_GOLD_SAREE = '/images/model-gold-saree.jpg'
export const MODEL_TEMPLE_CLOSEUP = '/images/model-temple-closeup.jpg'

export const PRODUCT_PHOTOS = {
  necklace: '/images/necklace-set.jpg',
  necklaceAlt: '/images/necklace-set-2.jpg',
  earrings: '/images/earrings-jhumka.jpg',
  bangles: '/images/bangles.jpg',
  rings: '/images/rings.jpg',
  ringsAlt: '/images/rings-box.jpg',
  chain: '/images/chain.jpg',
  pendant: '/images/pendant.jpg',
} as const

// Order matters: earrings before rings, because 'earrings' contains 'ring'.
const MATCHERS: [RegExp, string][] = [
  [/ear|jhumk|stud|bali/i, PRODUCT_PHOTOS.earrings],
  [/necklace|haar|mangal|choker|set/i, PRODUCT_PHOTOS.necklace],
  [/chain/i, PRODUCT_PHOTOS.chain],
  [/bangle|kada|bracelet|kangan/i, PRODUCT_PHOTOS.bangles],
  [/ring|band|solitaire/i, PRODUCT_PHOTOS.rings],
  [/pendant|locket/i, PRODUCT_PHOTOS.pendant],
]

/** Photo for a product category name, or `null` when there is no suitable photo. */
export function photoForCategory(category: string | null | undefined): string | null {
  if (!category) return null
  for (const [re, photo] of MATCHERS) if (re.test(category)) return photo
  return null
}
