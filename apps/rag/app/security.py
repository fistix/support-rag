import hmac

from fastapi import Header, HTTPException
from .config import settings


def verify_internal_token(x_internal_token: str = Header(default="")):
    if not hmac.compare_digest(x_internal_token, settings.INTERNAL_TOKEN):
        raise HTTPException(status_code=401, detail="Unauthorized")
