from app.rag.chunking import chunk_text


def test_chunking_overlap():
    text = "Paragraph one." * 50
    chunks = chunk_text(text, chunk_size=200, overlap=20)
    assert len(chunks) > 1
    assert chunks[1].startswith(chunks[0][-20:])
