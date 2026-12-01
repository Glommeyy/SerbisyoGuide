const icons = {
  hall: <path d="M2 9 12 3l10 6v2H2zM3 21h18M5 18v-7m5 7v-7m4 7v-7m5 7v-7M4 18h16v3H4zM12 7h.01" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  document: <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6" />,
  shield: <path d="M12 22s7-3 7-10V6l-7-3-7 3v6c0 7 7 10 7 10Zm-3-10 2 2 4-4" />,
  clipboard: <path d="M9 5H5v16h14V5h-4M9 3h6v5H9zM8.5 14l2.5 2.5 4.5-5" />,
  person: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 5 0 0 1 16 0v2Z" /></>,
  house: <path d="m2 11 10-8 10 8M5 10v11h5v-6h4v6h5V10" />,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5 5-5" /></>,
}

export function HomeIcon({name}: {name: keyof typeof icons}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {icons[name]}
  </svg>
}

export function serviceIcon(name: string) {
  const normalized = name.trim().toLowerCase()
  if (normalized === 'certificate of residency') return 'house'
  if (normalized === 'certificate of indigency') return 'person'
  return 'document'
}
