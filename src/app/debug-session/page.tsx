import { notFound } from 'next/navigation';

// The inherited diagnostics page serialized session/cookie details into HTML.
// It is retired in all modes; use safe tests and server-side diagnostics instead.
export default function DebugSession() { notFound(); }
