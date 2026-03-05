export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui", padding: "2rem" }}>
      <h1>SupportRAG</h1>
      <p>Ask questions about your company knowledge base with citations.</p>
      <div style={{ display: "flex", gap: "1rem" }}>
        <a href="/chat" style={{ color: "#2563eb", textDecoration: "underline" }}>
          Go to Chat
        </a>
        <a href="/admin" style={{ color: "#2563eb", textDecoration: "underline" }}>
          Admin Panel
        </a>
      </div>
    </main>
  );
}
