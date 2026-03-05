from __future__ import annotations

import json
from typing import Any


def format_sse(event: str, data: Any) -> str:
    payload = data
    if not isinstance(data, str):
        payload = json.dumps(data)
    return f"event: {event}\ndata: {payload}\n\n"
