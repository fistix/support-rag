from app.rag.sse import format_sse


def test_format_sse():
    payload = format_sse("token", {"token": "hello"})
    assert payload.startswith("event: token")
    assert "data:" in payload
