from io import BytesIO
from starlette.datastructures import Headers, UploadFile

from app.rag.file_parser import parse_upload


def test_parse_txt():
    content = b"hello world"
    file = UploadFile(
        BytesIO(content),
        filename="test.txt",
        headers=Headers({"content-type": "text/plain"}),
    )
    text, ext = parse_upload(file)
    assert "hello world" in text
    assert ext == "txt"
