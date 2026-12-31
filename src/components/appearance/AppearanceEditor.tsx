import { Check } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import toast from 'react-hot-toast'
import { shownLook, useUi } from '../../stores/ui'
import { customLook, DEFAULT_LOOK, HEX, PRESETS, type Appearance, type ColourKey } from '../../theme/appearance'

const COLOURS: { key: ColourKey; text: string; note?: string }[] = [
  { key: 'sidebar', text: 'Sidebar' },
  { key: 'header', text: 'Header' },
  { key: 'background', text: 'Main background' },
  { key: 'gold', text: 'Gold accent' },
  { key: 'navIcons', text: 'Navigation icons' },
  { key: 'active', text: 'Active menu' },
  { key: 'buttons', text: 'Buttons', note: 'also headings and charts' },
  { key: 'cards', text: 'Financial cards' },
]

const same = (a: Appearance, b: Appearance) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Themes, colours and silk. Every change is painted on the page straight away as a draft in the ui
 * store; leaving the editor without applying puts the saved look back.
 */
export function AppearanceEditor({ wide = false }: { wide?: boolean }) {
  const look = useUi(shownLook)
  const preview = useUi((s) => s.preview)
  const set = (patch: Partial<Appearance>) => preview({ ...look, ...patch })
  const [seed, setSeed] = useState(look.theme === 'custom' ? look.buttons : '#3E5C76')
  const custom = customLook(seed)
  useEffect(() => () => useUi.getState().cancelPreview(), [])

  return (
    <div className="space-y-8">
      <section>
        <h3 className="mb-3 text-lg text-brand">Themes</h3>
        <ul className={`grid gap-3 ${wide ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6' : 'grid-cols-2'}`}>
          {PRESETS.map((p) => (
            <li key={p.id}>
              <ThemeCard name={p.name} look={p.look} on={look.theme === p.id} edited={!same(look, p.look)} onPick={() => preview(p.look)} />
            </li>
          ))}
          <li>
            <ThemeCard name="Custom colour" look={custom} on={look.theme === 'custom'} edited={!same(look, custom)} onPick={() => preview(custom)} />
            <div className="mt-2">
              <ColourField
                label="Custom colour"
                hideLabel
                value={seed}
                onChange={(c) => {
                  setSeed(c)
                  preview(customLook(c))
                }}
              />
            </div>
          </li>
        </ul>
      </section>

      <section>
        <h3 className="mb-3 text-lg text-brand">Colours</h3>
        <div className={`grid gap-x-8 gap-y-4 ${wide ? 'sm:grid-cols-2 xl:grid-cols-3' : ''}`}>
          {COLOURS.map((c) => {
            if (c.key !== 'header') return <ColourField key={c.key} label={c.text} note={c.note} value={look[c.key]} onChange={(v) => set({ [c.key]: v })} />
            const blend = look.header === 'blend'
            return (
              <div key={c.key}>
                <ColourField label={c.text} value={look.sync ? look.sidebar : blend ? look.background : look.header} disabled={look.sync || blend} onChange={(v) => set({ header: v })} />
                <Toggle className="mt-2" label="Blend header into the background" on={blend && !look.sync} disabled={look.sync} onChange={(on) => set({ header: on ? 'blend' : '#FFFCF8' })} />
              </div>
            )
          })}
        </div>
        <Toggle className="mt-5" label="Sync sidebar and header" note="Paints the header in the sidebar's colour." on={look.sync} onChange={(sync) => set({ sync })} />
      </section>

      <section>
        <h3 className="mb-3 text-lg text-brand">Silk texture</h3>
        <Toggle label="Show silk texture" on={look.silkOn} onChange={(silkOn) => set({ silkOn })} />
        <div className={`mt-4 grid gap-x-8 gap-y-4 ${wide ? 'sm:grid-cols-2 xl:grid-cols-3' : ''}`}>
          <ColourField label="Silk colour" note="also tints the background" value={look.silk} onChange={(silk) => set({ silk })} />
          <label className="block text-sm">
            <span className="flex justify-between">
              Intensity <span className="text-ink-soft tabular-nums">{look.silkIntensity}%</span>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              disabled={!look.silkOn}
              value={look.silkIntensity}
              onChange={(e) => set({ silkIntensity: Number(e.target.value) })}
              className="mt-3 w-full accent-brand-solid disabled:opacity-50"
            />
          </label>
        </div>
      </section>
    </div>
  )
}

export function AppearanceActions({ onDone }: { onDone?: () => void }) {
  const { look, draft, preview, cancelPreview, saveLook } = useUi()
  const dirty = !!draft && !same(draft, look)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="btn btn-primary"
        disabled={!dirty}
        onClick={() => {
          saveLook()
          toast.success('Appearance saved')
          onDone?.()
        }}
      >
        Apply changes
      </button>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={!dirty && !onDone}
        onClick={() => {
          cancelPreview()
          onDone?.()
        }}
      >
        Cancel
      </button>
      <button type="button" className="btn btn-ghost ml-auto" disabled={same(draft ?? look, DEFAULT_LOOK)} onClick={() => preview(DEFAULT_LOOK)}>
        Reset to default
      </button>
    </div>
  )
}

/** A small drawing of the app in the theme's own colours. */
function ThemeCard({ name, look, on, edited, onPick }: { name: string; look: Appearance; on: boolean; edited: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={`block w-full overflow-hidden rounded-2xl border-2 bg-surface text-left transition-colors duration-200 ${on ? 'border-gold-bright' : 'border-line hover:border-gold/50'}`}
    >
      <span className="flex h-20 gap-1.5 p-2" style={{ background: `linear-gradient(135deg, ${look.silk}, ${look.background} 55%)` }} aria-hidden="true">
        <span className="flex w-[26%] flex-col gap-1 rounded-lg p-1.5" style={{ background: look.sidebar }}>
          <span className="h-1.5 rounded-full" style={{ background: look.active }} />
          <span className="h-1 w-3/4 rounded-full opacity-60" style={{ background: look.navIcons }} />
          <span className="h-1 w-2/3 rounded-full opacity-60" style={{ background: look.navIcons }} />
        </span>
        <span className="flex flex-1 flex-col gap-1.5">
          <span className="flex justify-end">
            <span className="h-2 w-6 rounded-full" style={{ background: look.buttons }} />
          </span>
          <span className="flex-1 rounded-md bg-[#0b0c0d] p-1.5">
            <span className="block h-1.5 w-5 rounded-full" style={{ background: look.gold }} />
          </span>
          <span className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2.5 flex-1 rounded-sm" style={{ background: look.cards, boxShadow: `0 0 0 1px ${look.gold}55` }} />
            ))}
          </span>
        </span>
      </span>
      <span className="flex min-h-11 items-center justify-between gap-1.5 px-3 py-2 text-xs leading-tight">
        <span>
          {name}
          {on && edited && <span className="text-ink-soft"> (edited)</span>}
        </span>
        {on && <Check className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />}
      </span>
    </button>
  )
}

function ColourField({
  label,
  note,
  value,
  onChange,
  disabled = false,
  hideLabel = false,
}: {
  label: string
  note?: string
  value: string
  onChange: (hex: string) => void
  disabled?: boolean
  hideLabel?: boolean
}) {
  const id = useId()
  const [text, setText] = useState(value)
  const [from, setFrom] = useState(value)
  if (from !== value) {
    setFrom(value)
    setText(value)
  }
  const bad = !HEX.test(text)
  return (
    <div className={disabled ? 'opacity-55' : ''}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm'}>
        {label}
        {note && <span className="text-xs text-ink-soft"> ({note})</span>}
      </label>
      <div className="flex items-center gap-2">
        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl ring-1 ring-line focus-within:ring-2 focus-within:ring-gold-bright" style={{ background: value }}>
          <input
            type="color"
            aria-label={`Pick ${label.toLowerCase()}`}
            disabled={disabled}
            value={value.toLowerCase()}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute -inset-2 h-16 w-16 cursor-pointer opacity-0 disabled:cursor-default"
          />
        </span>
        <input
          id={id}
          className="input py-2 font-mono text-xs uppercase"
          maxLength={7}
          spellCheck={false}
          disabled={disabled}
          aria-invalid={bad}
          aria-describedby={bad ? `${id}-bad` : undefined}
          value={text}
          onBlur={() => setText(value)}
          onChange={(e) => {
            const v = e.target.value.trim()
            const hex = v && !v.startsWith('#') ? `#${v}`.slice(0, 7) : v
            setText(hex)
            if (HEX.test(hex)) onChange(hex.toUpperCase())
          }}
        />
      </div>
      {bad && (
        <p id={`${id}-bad`} className="mt-1 text-xs text-ruby">
          Enter six digits, like #064536.
        </p>
      )}
    </div>
  )
}

function Toggle({ label, note, on, onChange, disabled = false, className = '' }: { label: string; note?: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean; className?: string }) {
  return (
    <label className={`flex items-center gap-3 text-sm ${disabled ? 'opacity-55' : 'cursor-pointer'} ${className}`}>
      <input type="checkbox" role="switch" className="peer sr-only" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden="true"
        className="relative h-6 w-11 shrink-0 rounded-full bg-ink-soft/35 transition-colors duration-200 peer-checked:bg-brand-solid peer-focus-visible:ring-2 peer-focus-visible:ring-gold-bright peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-200 peer-checked:after:translate-x-5"
      />
      <span>
        {label}
        {note && <span className="block text-xs text-ink-soft">{note}</span>}
      </span>
    </label>
  )
}
