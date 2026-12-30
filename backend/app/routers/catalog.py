from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from ..catalog import SearchError, list_airlines, list_airports, search_flights

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/catalog/airports")
async def airports(q: Annotated[str, Query(max_length=60)] = ""):
    return {
        "status": True,
        "status_code": 200,
        "message": "OK",
        "data": {"airports": list_airports(q)},
    }


@router.get("/catalog/airlines")
async def airlines():
    return {
        "status": True,
        "status_code": 200,
        "message": "OK",
        "data": {"airlines": list_airlines()},
    }


@router.get("/flights/search")
async def flight_search(
    request: Request,
    origin: Annotated[str, Query(alias="from")],
    destination: Annotated[str, Query(alias="to")],
    depart: Annotated[date, Query()],
    return_date: Annotated[date | None, Query(alias="return")] = None,
    trip_type: Annotated[str, Query(alias="tripType")] = "one_way",
    adults: Annotated[int, Query()] = 1,
    children: Annotated[int, Query()] = 0,
    infants: Annotated[int, Query()] = 0,
    cabin: Annotated[str, Query()] = "economy",
):
    try:
        data = search_flights(
            origin, destination, depart, return_date, trip_type, adults, children, infants, cabin
        )
    except SearchError as exc:
        rid = getattr(request.state, "request_id", None)
        return JSONResponse(
            status_code=422,
            content={
                "status": False,
                "status_code": 422,
                "message": str(exc),
                "request_id": rid,
            },
        )
    return data
