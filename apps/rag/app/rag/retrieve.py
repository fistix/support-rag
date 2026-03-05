from __future__ import annotations

from typing import List, Dict, Any

from .retrievers import DefaultRetriever


def retrieve(query: str, namespace: str | None = None) -> List[Dict[str, Any]]:
    return DefaultRetriever().retrieve(query, namespace)
