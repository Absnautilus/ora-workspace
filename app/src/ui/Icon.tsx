// Set di icone a tratto, 24px, ereditano currentColor. Sempre decorative:
// il significato è affidato al testo adiacente (aria-hidden).
const P: Record<string, string> = {
  oggi: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  messaggi: 'M4 5h16v11H9l-5 4V5Z',
  agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  spazi: 'M12 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM5 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM19 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM10.8 8.6 6.2 15.4M13.2 8.6l4.6 6.8M7.5 17.5h9',
  piu: 'M12 5v14M5 12h14',
  cerca: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20',
  chiudi: 'M6 6l12 12M18 6 6 18',
  indietro: 'M15 5l-7 7 7 7',
  avanti: 'M9 5l7 7-7 7',
  giu: 'M6 9l6 6 6-6',
  spunta: 'M5 12.5l4.5 4.5L19 7',
  evento: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3v3H8z',
  attivita: 'M5 12.5l3 3L14 9M4 4h16v16H4z',
  richiesta: 'M12 3l8 4v5c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V7l8-4ZM9 12l2 2 4-4',
  avviso: 'M4 10v4h3l6 4V6L7 10H4ZM16.5 9a4 4 0 0 1 0 6',
  documento: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  decisione: 'M4 20h10M6 16l7-7M10 6l3-3 6 6-3 3zM12.5 9.5 7 4',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  campana: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2ZM10 20a2 2 0 0 0 4 0',
  impostazioni: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM19 12l2-1-1-3-2 .3-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 2L6 8.3 4 8l-1 3 2 1v0l-2 1 1 3 2-.3L7.3 17 7 19l3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .3 1-3-2-1Z',
  persona: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21a8 8 0 0 1 16 0',
  lucchetto: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3',
  occhio: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  allerta: 'M12 3 2 20h20L12 3ZM12 10v4M12 17v.5',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v6M12 7.5V8',
  luogo: 'M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11ZM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  orologio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2',
  invia: 'M4 12 20 4l-6 16-3-7-7-1Z',
  carica: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  esci: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  tastiera: 'M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8',
  aiuto: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.5',
}
export type IconName = keyof typeof P

export function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      <path d={P[name]} />
    </svg>
  )
}
