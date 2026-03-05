from app.rag.llm import parse_json_response


def test_json_repair_strip_fences():
    text = "```json\n{\"answer\": \"ok\", \"citation_ids\": []}\n```"
    parsed = parse_json_response(text)
    assert parsed["answer"] == "ok"
