import type { MetalRate, Product } from '../types/api'
import type { Purity } from '../types/enums'

/** Rough price before tax, using today's rate. The server sets the real price when the order is created. */
export function estimate(p: Product, qty: number, rates: Map<Purity, MetalRate>): number | null {
  const rate = rates.get(p.purity)
  if (!rate || !(qty > 0)) return null
  const metal = p.netWeight * rate.ratePerGram
  const making =
    p.makingChargeType === 'PER_GRAM'
      ? p.netWeight * p.makingChargeValue
      : p.makingChargeType === 'PERCENTAGE'
        ? (metal * p.makingChargeValue) / 100
        : p.makingChargeValue
  return (metal + making) * qty
}

export const COLLECTIONS = ['Bridal', 'Diamond', 'Gemstones', 'Gold', 'Platinum', 'Silver'] as const
export type Collection = (typeof COLLECTIONS)[number]

/** The backend stores a category and a metal, not a collection, so it is read from the product's name. */
export function collectionOf(p: Pick<Product, 'name' | 'category' | 'metalType'>): Collection {
  const text = `${p.name} ${p.category}`
  if (/bridal|kundan|temple|haar|mangalsutra/i.test(text)) return 'Bridal'
  if (/diamond|solitaire|polki/i.test(text)) return 'Diamond'
  if (/emerald|ruby|sapphire|navratna|pearl|gemstone/i.test(text)) return 'Gemstones'
  return p.metalType === 'SILVER' ? 'Silver' : p.metalType === 'PLATINUM' ? 'Platinum' : 'Gold'
}
