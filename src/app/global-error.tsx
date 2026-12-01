'use client';

// Global errors replace the root layout, so this component must not depend on
// Auth, Redux, Query or other providers from that layout (including at build time).
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="en"><body style={{ margin: 0, background: '#09090b', color: '#f4f4f5', fontFamily: 'system-ui, sans-serif' }}>
    <main style={{ maxWidth: 560, margin: '15vh auto', padding: 32 }}>
      <h1>Unable to load Nexus</h1>
      <p>Please retry. If this is the local sandbox, check that its Firebase emulators are running.</p>
      <button onClick={reset} style={{ padding: '10px 18px', marginTop: 16 }}>Try again</button>
      <p><a href="/login" style={{ color: '#fed7aa' }}>Return to sign in</a></p>
    </main>
  </body></html>;
}
