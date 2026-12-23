import Link from 'next/link';

export default function Logo() {
  return (
    <Link href="/" className="logo" aria-label="dealhunter ana sayfa">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="9.5" />
        <path d="M16 2v7M16 23v7M2 16h7M23 16h7" />
        <circle className="logo-dot" cx="16" cy="16" r="2.6" />
      </svg>
      <span>dealhunter</span>
    </Link>
  );
}
