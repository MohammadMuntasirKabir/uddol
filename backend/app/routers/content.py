"""Home merchandising and offer listing endpoints (Uddol-owned sample content)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query

from ..content_data import content_home, list_offers
from ..responses import ok

router = APIRouter(prefix="/api", tags=["content"])

MAX_LIMIT = 100
OFFER_TYPE_PATTERN = r"^(|flight|hotel|tour|visa|bank)$"


@router.get("/content/home")
async def home():
    return ok(content_home())


@router.get("/content/offers")
async def offers(
    offer_type: Annotated[
        str | None,
        Query(alias="type", pattern=OFFER_TYPE_PATTERN),
    ] = None,
    page: Annotated[int, Query(ge=1, le=1000)] = 1,
    limit: Annotated[int, Query(ge=1, le=MAX_LIMIT)] = 20,
):
    items, total = list_offers(offer_type=offer_type or None, page=page, limit=limit)
    return ok(
        {
            "offers": items,
            "total": total,
            "page": page,
            "limit": limit,
            "sampleData": True,
        }
    )
