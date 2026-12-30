"""Catalog master-data endpoints (airports detail/snapshot, cities, countries, geo).

These paths deliberately avoid re-declaring ``GET /api/catalog/airports`` and
``GET /api/catalog/airlines`` (the legacy router owns those exact paths).
"""

from __future__ import annotations

import gzip
import json
from typing import Annotated

from fastapi import APIRouter, Path, Query, Request
from fastapi.responses import Response

from ..catalog_data import (
    catalog_etag,
    catalog_snapshot,
    get_airport,
    list_cities,
    list_countries,
    list_geo_cities,
    list_geo_countries,
)
from ..responses import error_response, ok

router = APIRouter(prefix="/api", tags=["catalog"])

MAX_QUERY_LENGTH = 60
MAX_LIMIT = 100


def _etag_matches(header_value: str, etag: str) -> bool:
    for raw in header_value.split(","):
        candidate = raw.strip()
        if not candidate:
            continue
        if candidate == "*":
            return True
        if candidate[:2].lower() == "w/":
            candidate = candidate[2:].strip()
        if candidate == etag:
            return True
    return False


@router.get("/catalog/cities")
async def cities(
    q: Annotated[str, Query(max_length=MAX_QUERY_LENGTH)] = "",
    country: Annotated[str, Query(max_length=MAX_QUERY_LENGTH)] = "",
    limit: Annotated[int, Query(ge=1, le=MAX_LIMIT)] = 50,
):
    items, total = list_cities(q, country or None, limit=limit)
    return ok({"cities": items, "total": total})


@router.get("/catalog/countries")
async def countries():
    return ok({"countries": list_countries()})


# Registered before /catalog/airports/{code} so "snapshot" is never read as a code.
@router.get("/catalog/airports/snapshot")
async def airports_snapshot(
    request: Request,
    since: Annotated[str, Query(max_length=40)] = "",
):
    etag = catalog_etag()
    base_headers = {"ETag": etag, "Vary": "Accept-Encoding"}
    if_none_match = request.headers.get("if-none-match", "")
    if if_none_match and _etag_matches(if_none_match, etag):
        return Response(status_code=304, headers=base_headers)
    payload = ok(catalog_snapshot(since or None))
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if "gzip" in request.headers.get("accept-encoding", "").lower():
        return Response(
            content=gzip.compress(raw),
            media_type="application/json",
            headers={**base_headers, "Content-Encoding": "gzip"},
        )
    return Response(content=raw, media_type="application/json", headers=base_headers)


@router.get("/catalog/airports/{code}")
async def airport_detail(
    request: Request,
    code: Annotated[str, Path(min_length=3, max_length=3)],
):
    airport = get_airport(code)
    if airport is None:
        return error_response(request, 404, "Airport not found.")
    return ok(airport)


@router.get("/catalog/geo/countries")
async def geo_countries(
    q: Annotated[str, Query(max_length=MAX_QUERY_LENGTH)] = "",
):
    return ok({"countries": list_geo_countries(q)})


@router.get("/catalog/geo/cities")
async def geo_cities(
    countryCode: Annotated[str, Query(pattern=r"^([A-Za-z]{2})?$")] = "BD",
    q: Annotated[str, Query(max_length=MAX_QUERY_LENGTH)] = "",
):
    return ok({"cities": list_geo_cities(countryCode or "BD", q)})
