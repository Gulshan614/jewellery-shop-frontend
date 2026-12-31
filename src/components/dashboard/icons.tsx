import type { SVGProps } from 'react'

/* Card icons Lucide has no match for, drawn to its 24-unit grid and stroke style. */

function Icon(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props} />
}

export function CoinStacks(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <ellipse cx="15.8" cy="4.6" rx="4.7" ry="1.9" />
      <path d="M11.1 4.6v6M20.5 4.6v11.1c0 1.05-2.1 1.9-4.7 1.9-1.2 0-2.3-.18-3.1-.48" />
      <path d="M11.1 8.3c0 1.05 2.1 1.9 4.7 1.9s4.7-.85 4.7-1.9M12.6 13.5c.85.26 1.95.4 3.2.4 2.6 0 4.7-.85 4.7-1.9" />
      <ellipse cx="8" cy="13" rx="4.7" ry="1.9" />
      <path d="M3.3 13v6.9c0 1.05 2.1 1.9 4.7 1.9s4.7-.85 4.7-1.9V13" />
      <path d="M3.3 16.45c0 1.05 2.1 1.9 4.7 1.9s4.7-.85 4.7-1.9" />
    </Icon>
  )
}

export function PayCard(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="2" y="4.5" width="20" height="15" rx="2.6" />
      <path d="M2 9.4h20" />
      <path d="M15.6 15.6h.01M18.4 15.6h.01" strokeWidth="1.9" />
    </Icon>
  )
}

/** Spanner over a screwdriver. The spanner is filled with the card's colour to hide the crossing. */
export function CrossedTools(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="m20.6 3.4-7.4 7.4M19.1 2.6l2.3 2.3" />
      <path d="m10.9 11.3-7.3 7.3a1.55 1.55 0 0 0 0 2.2 1.55 1.55 0 0 0 2.2 0l7.3-7.3z" />
      <path
        fill="var(--card)"
        d="M9.3 6.3a1 1 0 0 1 0 1.4L7.7 9.3a1 1 0 0 1-1.4 0L3.19 6.2c-.32-.32-.86-.22-.98.22a5.9 5.9 0 0 0 7.96 7.06l7.23 7.23a2.1 2.1 0 0 0 2.97 0 2.1 2.1 0 0 0 0-2.97l-7.23-7.23A5.9 5.9 0 0 0 6.08 2.55c-.44.12-.54.66-.22.98z"
      />
      <path d="M18.4 18.7h.01" strokeWidth="1.8" />
    </Icon>
  )
}
