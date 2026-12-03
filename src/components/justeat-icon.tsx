export function JustEatIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" className={className} aria-hidden="true">
      <path fillRule="evenodd" d="M12 2.4L2.5 10.6a1 1 0 0 0 .65 1.75H5v8.15a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-8.15h1.85a1 1 0 0 0 .65-1.75L12 2.4ZM9.1 9.5a.6.6 0 0 1 .6.6v2.1h.6v-2.1a.6.6 0 1 1 1.2 0v2.85a1.5 1.5 0 0 1-1.15 1.46V19a.75.75 0 0 1-1.5 0v-4.59a1.5 1.5 0 0 1-1.15-1.46V10.1a.6.6 0 0 1 .6-.6h.8Zm5.65 0c.95 0 1.75 1.15 1.75 2.75 0 1.12-.42 2.02-1 2.42V19a.75.75 0 0 1-1.5 0v-4.33c-.58-.4-1-1.3-1-2.42 0-1.6.8-2.75 1.75-2.75Z" />
    </svg>
  );
}