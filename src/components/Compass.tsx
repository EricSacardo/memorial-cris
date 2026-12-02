export default function Compass({ size = 34 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" fill="none">
    <circle cx="32" cy="32" r="27" stroke="currentColor" strokeWidth="0.8" />
    <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="0.5" opacity="0.5" />
    <path d="m32 8 4.7 19.3L56 32l-19.3 4.7L32 56l-4.7-19.3L8 32l19.3-4.7Z" fill="currentColor" />
    <circle cx="32" cy="32" r="3" fill="var(--night)" />
  </svg>;
}
