'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const SHOW_MS = 4000;

export default function Toast() {
  const [note, setNote] = useState(null);

  useEffect(() => {
    const show = (event) => setNote({ ...event.detail, at: Date.now() });
    addEventListener('dealhunter:bilgi', show);
    return () => removeEventListener('dealhunter:bilgi', show);
  }, []);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [note]);

  return (
    <div className="toast-area" role="status">
      {note && (
        <p className="toast" key={note.at}>
          {note.message}
          {note.link && (
            <Link href={note.link.href} onClick={() => setNote(null)}>
              {note.link.label}
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
