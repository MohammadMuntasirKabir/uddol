from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Query
from fastapi.responses import JSONResponse

from ..catalog import SearchError, list_airlines, list_airports, search_flights

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/catalog/airports")
async def airports(q: str = Query(default="", max_length=60)):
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
    origin: str = Query(alias="from", min_length=3, max_length=3),
    destination: str = Query(alias="to", min_length=3, max_length=3),
    depart: date = Query(),
    return_date: date | None = Query(default=None, alias="return"),
    trip_type: str = Query(default="one_way", alias="tripType"),
    adults: int = Query(default=1, ge=1, le=9),
    children: int = Query(default=0, ge=0, le=8),
    infants: int = Query(default=0, ge=0, le=4),
    cabin: str = Query(default="economy"),
):
    try:
        data = search_flights(
            origin, destination, depart, return_date, trip_type, adults, children, infants, cabin
        )
    except SearchError as exc:
        return JSONResponse(
            status_code=422,
            content={"status": False, "status_code": 422, "message": str(exc)},
        )
    return data
