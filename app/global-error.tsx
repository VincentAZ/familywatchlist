"use client";

// Fallback of last resort — replaces the root layout, so it ships its own
// <html>/<body> and inline styles (globals.css may not have loaded).
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          background: "#0b0d12",
          color: "#e4e4e7",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <div style={{ fontSize: 48 }}>📺</div>
        <h1 style={{ margin: 0, fontSize: 24 }}>Watch List crashed</h1>
        <p style={{ margin: 0, maxWidth: 420, color: "#a1a1aa", fontSize: 14 }}>
          Something broke at the root of the app. Reload to recover.
        </p>
        <button
          onClick={reset}
          style={{
            padding: "10px 20px",
            borderRadius: 10,
            border: "1px solid #3f3f46",
            background: "#8b5cf6",
            color: "white",
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          Reload
        </button>
      </body>
    </html>
  );
}
