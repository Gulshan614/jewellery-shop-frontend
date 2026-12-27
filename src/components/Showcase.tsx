import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MODEL_TEAL_SAREE, photoForCategory } from '../utils/photos'
import { JewelBadge } from './Jewel'

/** Wide editorial banner in the manner of a jewellery-store home page. */
export function CollectionBanner() {
  return (
    <section className="group relative grid overflow-hidden rounded-3xl bg-[radial-gradient(90%_140%_at_0%_0%,#a1403f_0%,#832729_25%,#5a1719_55%)] text-white shadow-lift md:grid-cols-[1.05fr_1fr]">
      <div className="relative h-64 overflow-hidden sm:h-80 md:order-2 md:h-auto md:min-h-[22rem]">
        <img
          src={MODEL_TEAL_SAREE}
          alt="A woman in a teal silk saree wearing a ruby choker and a long layered gold haar"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-[50%_30%] transition-transform duration-[1600ms] ease-silk motion-safe:group-hover:scale-[1.04]"
        />
        {/* Blend the photo into the velvet panel */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-maroon-deep/70 via-transparent to-transparent md:bg-gradient-to-r md:from-maroon-deep md:via-maroon-deep/10 md:to-transparent"
          aria-hidden="true"
        />
      </div>

      <div className="relative flex flex-col justify-center px-7 py-10 sm:px-12 sm:py-14 md:order-1 lg:px-16">
        <div className="pointer-events-none absolute inset-4 rounded-[1.25rem] border border-gold-light/20" aria-hidden="true" />
        <p className="flex items-center gap-3 font-brand text-[11px] font-medium uppercase tracking-[0.34em] text-gold-light">
          <span className="h-px w-8 bg-gold-light/70" aria-hidden="true" />
          New season
        </p>
        <h2 className="mt-5 font-display text-4xl font-semibold leading-[1.05] sm:text-5xl">
          The bridal <span className="italic text-gold-light">edit</span>
        </h2>
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/75">
          Temple haars, kundan chokers and heirloom jhumkas, priced today at the live gold rate.
        </p>
        <div className="mt-8 flex items-center gap-5">
          <Link to="/products" className="btn btn-gold px-6 py-3">
            Explore the collection
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}

export interface CategoryPhotoGridProps {
  categories: { name: string; count: number }[]
}

/** Photo tiles linking to each category's product list. Shows at most six. */
export function CategoryPhotoGrid({ categories }: CategoryPhotoGridProps) {
  const tiles = categories.slice(0, 6)
  if (tiles.length === 0) return null

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
      {tiles.map(({ name, count }) => {
        const photo = photoForCategory(name)
        const designs = `${count} ${count === 1 ? 'design' : 'designs'}`
        return (
          <li key={name}>
            <Link
              to={`/products?category=${encodeURIComponent(name)}`}
              className="group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-paper shadow-card ring-1 ring-gold/15 transition-shadow duration-300 hover:shadow-lift focus-visible:shadow-lift"
            >
              {photo ? (
                <>
                  <img
                    src={photo}
                    alt={`${name} from the collection`}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-silk motion-safe:group-hover:scale-[1.06]"
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-onyx/85 via-onyx/35 to-transparent"
                    aria-hidden="true"
                  />
                  <TileCaption name={name} designs={designs} light />
                </>
              ) : (
                <>
                  <div
                    className="absolute inset-0 bg-gradient-to-b from-gold-wash/70 via-paper to-maroon-wash/60"
                    aria-hidden="true"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pb-10">
                    <JewelBadge category={name} size="lg" />
                  </div>
                  <TileCaption name={name} designs={designs} />
                </>
              )}
              <span
                className="pointer-events-none absolute inset-2 rounded-xl border border-gold-light/0 transition-colors duration-300 group-hover:border-gold-light/50"
                aria-hidden="true"
              />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function TileCaption({ name, designs, light = false }: { name: string; designs: string; light?: boolean }) {
  return (
    <div className="absolute inset-x-0 bottom-0 p-4 text-center">
      <p
        className={`truncate font-display text-xl font-semibold leading-tight sm:text-[1.35rem] ${
          light ? 'text-white' : 'text-maroon'
        }`}
      >
        {name}
      </p>
      <span
        className={`mx-auto mt-1.5 block h-px w-8 ${light ? 'bg-gold-light/70' : 'bg-gold/50'}`}
        aria-hidden="true"
      />
      <p
        className={`mt-1.5 text-[11px] uppercase tracking-[0.2em] ${light ? 'text-white/75' : 'text-ink-soft'}`}
      >
        {designs}
      </p>
    </div>
  )
}
