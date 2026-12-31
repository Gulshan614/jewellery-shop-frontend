/**
 * One appearance = the colours a person can choose. `toCssVars` turns it into every CSS variable
 * the app uses, working out readable text colours, so no choice can make text disappear.
 */
export interface Appearance {
  theme: string
  sidebar: string
  /** 'blend' lets the page background show through. */
  header: string
  background: string
  silk: string
  silkOn: boolean
  /** 0 to 100 */
  silkIntensity: number
  gold: string
  navIcons: string
  active: string
  buttons: string
  cards: string
  /** Paint the header in the sidebar's colour. */
  sync: boolean
}

export const COLOUR_KEYS = ['sidebar', 'header', 'background', 'silk', 'gold', 'navIcons', 'active', 'buttons', 'cards'] as const
export type ColourKey = (typeof COLOUR_KEYS)[number]

const base: Appearance = {
  theme: 'emerald',
  sidebar: '#00261B',
  header: 'blend',
  background: '#F7F5EC',
  silk: '#D5DECA',
  silkOn: true,
  silkIntensity: 70,
  gold: '#E4C17B',
  navIcons: '#E4C17B',
  active: '#E8C581',
  buttons: '#064536',
  cards: '#FFFCF8',
  sync: false,
}
const preset = (theme: string, name: string, patch: Partial<Appearance>) => ({ id: theme, name, look: { ...base, ...patch, theme } })

export const PRESETS = [
  preset('emerald', 'Royal Emerald & Silk Ivory', {}),
  preset('maroon', 'Royal Maroon', { sidebar: '#430D14', background: '#FAF5EE', silk: '#EAD9CC', buttons: '#7A1F2B' }),
  preset('burgundy', 'Imperial Burgundy', { sidebar: '#360A1C', background: '#FAF4F2', silk: '#E8D3D6', buttons: '#6B1636' }),
  preset('navy', 'Midnight Navy', { sidebar: '#0A1A33', background: '#F5F6F7', silk: '#D3DAE4', buttons: '#17365F' }),
  preset('obsidian', 'Obsidian Black', { sidebar: '#0A0C0B', background: '#121614', silk: '#2C3430', buttons: '#7A5C26', cards: '#1B201E', silkIntensity: 45 }),
  preset('purple', 'Imperial Purple', { sidebar: '#241034', background: '#F8F5F9', silk: '#DED2E6', buttons: '#4D2468' }),
  preset('chocolate', 'Chocolate Brown', { sidebar: '#2B1810', background: '#FAF6F0', silk: '#E3D5C5', buttons: '#5A3623' }),
  preset('peacock', 'Peacock Teal', { sidebar: '#022E38', background: '#F3F7F5', silk: '#C9DEDD', buttons: '#075563' }),
  preset('rosegold', 'Rose Gold', { sidebar: '#4D1F2A', background: '#FCF4F1', silk: '#EFD6CE', gold: '#E0AE9C', navIcons: '#E9BFB0', active: '#E9BBA9', buttons: '#8A3F50' }),
  preset('pearl', 'Pearl White', { sidebar: '#FBF9F4', background: '#F8F7F3', silk: '#E3DFD3', gold: '#CBA45C', navIcons: '#9A742F', buttons: '#5E4B2B', cards: '#FFFFFF' }),
]
export const DEFAULT_LOOK = PRESETS[0].look

/** A whole look built around one colour. */
export function customLook(colour: string): Appearance {
  const deep = darkenTo(colour, 0.12)
  return {
    ...base,
    theme: 'custom',
    sidebar: mix(deep, '#000000', 0.25),
    background: mix(colour, '#FBF9F4', 0.96),
    silk: mix(colour, '#F0EDE4', 0.8),
    buttons: darkenTo(colour, 0.14),
  }
}

// ---------- colour maths ----------

export const HEX = /^#[0-9a-f]{6}$/i
const PEARL = '#F6F2E9'
const NIGHT = '#17201D'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (c: number[]) =>
  '#' +
  c
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')

/** `amount` 0 gives a, 1 gives b. */
function mix(a: string, b: string, amount: number): string {
  const [x, y] = [rgb(a), rgb(b)]
  return toHex(x.map((v, i) => v + (y[i] - v) * amount))
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
function darkenTo(hex: string, target: number): string {
  let c = hex
  for (let i = 0; i < 24 && luminance(c) > target; i++) c = mix(c, '#000000', 0.1)
  return c
}
/** The colour itself if it reads on `on`, otherwise the nearest shade of it that does. */
function readable(colour: string, on: string, ratio = 4.5): string {
  const end = contrast('#ffffff', on) >= contrast('#000000', on) ? '#ffffff' : '#000000'
  let c = colour
  for (let i = 0; i < 40 && contrast(c, on) < ratio; i++) c = mix(c, end, 0.07)
  return c
}
/** Whichever of the two reads better on `bg`. */
const textOn = (bg: string, dark = NIGHT, light = '#FFFFFF') => readable(contrast(light, bg) >= contrast(dark, bg) ? light : dark, bg, 7)

/** A light tint of `colour` over `ground`, held back until `text` still reads on it. */
function washed(ground: string, colour: string, amount: number, text: string): string {
  let k = amount
  while (k > 0.02 && contrast(text, mix(ground, colour, k)) < 4.6) k -= 0.02
  return mix(ground, colour, Math.max(0, k))
}

/** The shaded side of a fold: darker, and a little richer, in the same hue. */
function foldShade(hex: string): string {
  const c = rgb(hex).map((v) => v * 0.75)
  const mean = (c[0] + c[1] + c[2]) / 3
  return toHex(c.map((v) => mean + (v - mean) * 1.9))
}
/** The light catching a dark cloth: a bright version of its colour. */
function foldLight(hex: string): string {
  const c = rgb(hex)
  const top = Math.max(...c, 1)
  return mix(toHex(c.map((v) => (v / top) * 150)), '#A9B8AE', 0.38)
}

/** The logo's six shades of gold, from shadow to highlight. On a light sidebar the highlights stay deeper, so they show. */
function gemShades(gold: string, onDark: boolean): string[] {
  const deep = toHex(rgb(gold).map((v) => 158 * (v / 255) ** 3.2))
  const [shadows, lights] = onDark ? [[0.72, 0.5, 0.24, 0.07], [0.28, 0.82]] : [[0.62, 0.42, 0.2, 0], [0.2, 0.45]]
  return [...shadows.map((k) => mix(gold, deep, k)), ...lights.map((k) => mix(gold, '#FFF8E2', k))]
}

export function toCssVars(a: Appearance): Record<string, string> {
  // The scheme follows whichever text colour reads better on the background.
  const dark = contrast(PEARL, a.background) >= contrast(NIGHT, a.background)
  const deepGround = luminance(a.background) < 0.06
  const same = (key: ColourKey) => a[key].toUpperCase() === base[key].toUpperCase()

  const surface = dark ? mix(a.background, deepGround ? '#ffffff' : '#000000', deepGround ? 0.05 : 0.28) : same('background') ? '#FFFCF8' : mix(a.background, '#ffffff', 0.8)
  const ink = readable(dark ? PEARL : luminance(a.sidebar) > 0.18 ? '#1B1B1B' : mix(a.sidebar, '#1B1B1B', 0.55), a.background, 9)
  // The silk colour tints the page's corners. Pull it towards the background until text reads on it.
  let tint = a.silk
  for (let i = 0; i < 24 && contrast(ink, tint) < 9; i++) tint = mix(tint, a.background, 0.15)
  const shade = dark ? '#000000' : foldShade(tint)
  const corner = dark ? a.background : mix(tint, shade, 0.22)

  // Page text has to read on the plainest and the most tinted part of the page, and on panels.
  const onPage = (colour: string, ratio: number) => [corner, a.background, surface].reduce((c, ground) => readable(c, ground, ratio), colour)

  const inkSoft = onPage(mix(ink, a.background, 0.32), 5)
  const heading = onPage(dark ? a.gold : same('buttons') ? '#073A2B' : a.buttons, 5.5)
  const goldWash = washed(surface, a.gold, dark ? 0.14 : 0.2, ink)
  const gold = readable(onPage(a.gold, 4.5), goldWash)
  const [rubyWash, leafWash, amberWash] = ['#C0392B', '#23744A', '#D9A036'].map((c, i) => mix(surface, c, dark ? 0.2 : [0.1, 0.12, 0.16][i]))

  const sideDark = luminance(a.sidebar) < 0.18
  // Deep panels with white text on them, whatever the button colour.
  const velvet = contrast('#ffffff', a.buttons) >= 7 ? a.buttons : luminance(a.sidebar) < 0.1 ? a.sidebar : darkenTo(a.buttons, 0.08)
  const sale = mix(a.buttons, '#000000', 0.28)
  const onBrand = textOn(a.buttons)
  const hover = mix(a.buttons, luminance(onBrand) > 0.5 ? '#ffffff' : '#000000', 0.12)
  // Metal catches light at one end; a dark metal under light text must not brighten as far.
  const onGold = textOn(a.gold, mix(sideDark ? a.sidebar : NIGHT, '#000000', 0.1))
  const onActive = textOn(a.active, sideDark ? a.sidebar : NIGHT)
  const shine = (metal: string, text: string, towards: string, amount: number) => mix(metal, towards, luminance(text) > 0.3 ? amount * 0.12 : amount)

  const sideLit = foldLight(a.sidebar)
  const side1 = sideDark ? mix(a.sidebar, sideLit, 0.05) : mix(a.sidebar, '#ffffff', 0.5)
  const side3 = mix(a.sidebar, '#000000', sideDark ? 0.3 : 0.04)
  const sideText = textOn(a.sidebar, '#2B2620', '#F7F5EC')
  const gem = gemShades(a.gold, sideDark)

  const solidHeader = a.sync || a.header !== 'blend'
  const headerGround = a.sync ? a.sidebar : solidHeader ? a.header : a.background
  const headerInk = solidHeader ? textOn(headerGround, NIGHT, '#F7F5EC') : ink

  const cardInk = readable(heading, a.cards, 7)
  const cardText = readable(mix(textOn(a.cards, NIGHT, PEARL), a.cards, 0.1), a.cards, 7)

  return {
    '--color-brand': heading,
    '--color-brand-solid': a.buttons,
    '--color-brand-deep': mix(velvet, '#000000', 0.42),
    '--color-brand-soft': contrast(onBrand, hover) >= 4.5 ? hover : mix(a.buttons, luminance(onBrand) > 0.5 ? '#000000' : '#ffffff', 0.12),
    '--color-brand-wash': washed(surface, a.buttons, dark ? 0.3 : 0.09, heading),
    '--on-brand': onBrand,
    '--sale': sale,
    '--on-sale': textOn(sale),
    '--velvet-1': mix(velvet, '#ffffff', 0.1),
    '--velvet-2': velvet,
    '--color-surface': surface,
    '--color-paper': a.background,
    '--color-ivory': dark ? mix(surface, '#ffffff', 0.04) : mix(a.background, tint, 0.32),
    '--color-gold': gold,
    '--color-gold-light': readable(mix(a.gold, '#FFF6DC', 0.45), mix(velvet, '#ffffff', 0.1)),
    '--color-gold-bright': a.gold,
    '--color-gold-wash': goldWash,
    '--color-gold-deep': mix(a.gold, '#8A5210', 0.5),
    '--sheen-1': shine(a.gold, onGold, '#FFF1CC', 0.52),
    '--sheen-2': shine(a.gold, onGold, '#FFF1CC', 0.2),
    '--sheen-3': mix(a.gold, '#A8641A', luminance(onGold) > 0.3 ? 0.05 : 0.14),
    '--on-gold': onGold,
    '--color-ink': ink,
    '--color-ink-soft': inkSoft,
    '--page-ink': ink,
    '--page-soft': inkSoft,
    '--page-brand': heading,
    '--color-line': dark ? mix(surface, '#ffffff', 0.12) : mix(mix(a.background, a.gold, 0.22), '#B9B4A4', 0.16),
    '--color-ruby': readable(readable(dark ? '#F08A7C' : '#A8332A', rubyWash), surface),
    '--color-ruby-wash': rubyWash,
    '--color-leaf': readable(readable(dark ? '#7FCF9F' : '#1F6B44', leafWash), surface),
    '--color-leaf-wash': leafWash,
    '--color-amber': readable(readable(dark ? '#E8B75C' : '#80560C', amberWash), surface),
    '--color-amber-wash': amberWash,
    '--shade-rgb': dark ? '0, 0, 0' : rgb(mix(a.buttons, '#242C1B', 0.6)).join(', '),
    '--chart-1': dark ? a.gold : readable(a.buttons, surface, 4),
    '--chart-2': dark ? '#7FB8A4' : mix(a.gold, '#7A4E12', 0.35),
    '--chart-3': '#C99688',
    '--chart-4': dark ? '#8D9A94' : '#7D9A90',
    '--chart-5': mix(a.gold, '#ffffff', 0.25),
    '--chart-6': dark ? '#A68FC0' : '#5D4A6B',

    '--side-1': side1,
    '--side-2': a.sidebar,
    '--side-3': side3,
    '--side-silk': sideDark ? sideLit : '#ffffff',
    '--side-silk-shade': sideDark ? '#000000' : foldShade(a.silk),
    '--side-text': sideText,
    '--side-soft': readable(mix(sideText, a.sidebar, 0.2), a.sidebar, 5.5),
    '--side-gold': readable(a.gold, a.sidebar),
    ...Object.fromEntries(gem.map((shade, i) => [`--gem-${i}`, shade])),
    '--gem-spark': sideDark ? gem[5] : gem[2],
    '--side-icon': readable(a.navIcons, a.sidebar, 3.5),
    '--active-1': shine(a.active, onActive, '#FFFAEA', 0.7),
    '--active-2': shine(a.active, onActive, '#FFF6DC', 0.42),
    '--active-3': a.active,
    '--active-4': mix(a.active, '#A8641A', luminance(onActive) > 0.3 ? 0.05 : 0.24),
    '--on-active': onActive,

    '--head-bg': a.sync ? `linear-gradient(100deg, ${side1}, ${a.sidebar} 55%, ${side3})` : solidHeader ? a.header : 'transparent',
    '--head-solid': headerGround,
    '--head-ink': headerInk,
    '--head-soft': solidHeader ? readable(mix(headerInk, headerGround, 0.2), headerGround, 5.5) : inkSoft,
    '--head-title': solidHeader ? headerInk : heading,
    '--head-tick': contrast(a.gold, headerGround) > 3 ? a.gold : mix(a.gold, '#A8641A', 0.55),
    /* Header, gaps and cards, so the banner can fill what is left of the window. */
    // What shows through the scrolled header's silk: blurred, with darks lifted (or lights lowered on a
    // dark page) while the page's own colour stays as it is, so the text on top always reads.
    '--sheer': `blur(18px) ${dark ? 'contrast(0.6) brightness(0.6) saturate(1.5)' : 'contrast(0.5) brightness(1.3) saturate(1.8)'}`,
    '--head-room': solidHeader ? '16.75rem' : '15.25rem',

    '--card': a.cards,
    '--card-text': cardText,
    '--card-ink': cardInk,
    '--card-soft': readable(mix(cardText, a.cards, 0.22), a.cards, 5),
    '--card-icon': readable(mix(a.gold, '#9A5B0C', 0.64), a.cards, 3),

    '--pearl-top': mix(surface, '#ffffff', dark ? 0.1 : 0.45),
    '--silk': tint,
    '--silk-corner': corner,
    '--silk-shade': shade,
    '--silk-light': dark ? mix(tint, '#ffffff', 0.18) : '#ffffff',
    '--silk-opacity': a.silkOn ? String(a.silkIntensity / 100) : '0',
    '--scheme': dark ? 'dark' : 'light',
  }
}

/** Paints an appearance onto the page. `fade` is for deliberate changes, not for dragging a picker. */
let timer = 0
export function applyAppearance(a: Appearance, fade = false) {
  const root = document.documentElement
  if (fade) {
    root.dataset.themeFade = ''
    window.clearTimeout(timer)
    timer = window.setTimeout(() => delete root.dataset.themeFade, 380)
  }
  for (const [k, v] of Object.entries(toCssVars(a))) root.style.setProperty(k, v)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', a.sidebar)
}
