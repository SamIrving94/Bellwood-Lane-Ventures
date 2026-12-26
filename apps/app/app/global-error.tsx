'use client';

/**
 * The last resort: the frame itself failed, so nothing of the app's own can be
 * counted on here, not even its styles. Plain, and it says what to do.
 */
const GlobalError = ({ reset }: { readonly reset: () => void }) => (
  <html lang="en">
    <body
      style={{
        margin: 0,
        minHeight: '100dvh',
        display: 'grid',
        placeContent: 'center',
        justifyItems: 'center',
        gap: 8,
        padding: 24,
        boxSizing: 'border-box',
        background: '#f7f3ea',
        color: '#1f332b',
        font: '17px/1.5 ui-sans-serif, system-ui, sans-serif',
        textAlign: 'center',
      }}
    >
      <strong style={{ fontSize: 28, letterSpacing: '-0.045em' }}>
        kept<span style={{ color: '#c33f35' }}>.</span>
      </strong>
      <h1 style={{ margin: '16px 0 0', fontSize: 26, lineHeight: 1.2 }}>
        Kept did not open
      </h1>
      <p style={{ margin: 0, color: '#4c5a50' }}>
        Nothing you saved is lost. Please try again.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        style={{
          marginTop: 16,
          minHeight: 48,
          padding: '0 24px',
          border: 0,
          borderRadius: 12,
          background: '#2e7d5b',
          color: '#ffffff',
          font: 'inherit',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Try again
      </button>
    </body>
  </html>
);

export default GlobalError;
