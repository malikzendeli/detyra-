// The awning + counter mark from docs/brand/logo-light.svg. The awning keeps its own colours (brand book);
// the rod and the counter take the colour of the text around them, so the logo works on ink and on concrete.
export function StallMark({ size = 56 }) {
  return (
    <svg className="stall-mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect x="6" y="6" width="52" height="6" rx="3" fill="currentColor" />
      <path d="M8 10H20V26A6 6 0 0 1 8 26Z" fill="var(--logo-terracotta)" />
      <path d="M20 10H32V26A6 6 0 0 1 20 26Z" fill="var(--logo-amber)" />
      <path d="M32 10H44V26A6 6 0 0 1 32 26Z" fill="var(--logo-terracotta)" />
      <path d="M44 10H56V26A6 6 0 0 1 44 26Z" fill="var(--logo-amber)" />
      <rect x="12" y="36" width="40" height="18" rx="3" fill="currentColor" />
    </svg>
  )
}

export function Logo({ size = 34 }) {
  return (
    <span className="logo" role="img" aria-label="Tezga">
      <StallMark size={size} />
      <span className="wordmark" aria-hidden="true">
        tezga
      </span>
    </span>
  )
}
