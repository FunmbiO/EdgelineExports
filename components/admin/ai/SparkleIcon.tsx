export default function SparkleIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path
        strokeLinejoin="round"
        d="M12 3.5 13.6 8.4a2 2 0 0 0 1.3 1.3L19.8 11.3l-4.9 1.6a2 2 0 0 0-1.3 1.3L12 19.1l-1.6-4.9a2 2 0 0 0-1.3-1.3L4.2 11.3l4.9-1.6a2 2 0 0 0 1.3-1.3L12 3.5Z"
      />
      <path strokeLinecap="round" d="M19 3v3M17.5 4.5h3M5 17v2.5M3.75 18.25h2.5" />
    </svg>
  );
}
