from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query, Request

from .. import flights_engine
from ..catalog import SearchError, list_airlines, list_airports
from ..responses import error_response, ok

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
    origin: Annotated[str | None, Query(alias="from")] = None,
    destination: Annotated[str | None, Query(alias="to")] = None,
    depart: Annotated[str | None, Query()] = None,
    return_date: Annotated[str | None, Query(alias="return")] = None,
    trip_type: Annotated[str, Query(alias="tripType")] = "one_way",
    adults: Annotated[str, Query()] = "1",
    children: Annotated[str, Query()] = "0",
    infants: Annotated[str, Query()] = "0",
    cabin: Annotated[str, Query()] = "economy",
    fare_type: Annotated[str, Query(alias="fareType")] = "regular",
    preferred_airline: Annotated[str | None, Query(alias="preferredAirline")] = None,
    sort_by: Annotated[str | None, Query(alias="sortBy")] = None,
    page: Annotated[str, Query()] = "1",
    limit: Annotated[str, Query()] = "20",
    legs: Annotated[list[str] | None, Query(alias="leg")] = None,
    airlines: Annotated[list[str] | None, Query()] = None,
    stops: Annotated[list[str] | None, Query()] = None,
    depart_window: Annotated[list[str] | None, Query(alias="departWindow")] = None,
    arrival_window: Annotated[list[str] | None, Query(alias="arrivalWindow")] = None,
    price_min: Annotated[str | None, Query(alias="priceMin")] = None,
    price_max: Annotated[str | None, Query(alias="priceMax")] = None,
    refundable: Annotated[str | None, Query()] = None,
    baggage_min: Annotated[str | None, Query(alias="baggageMin")] = None,
    layover: Annotated[list[str] | None, Query()] = None,
    aircraft: Annotated[list[str] | None, Query()] = None,
):
    try:
        if str(trip_type).strip().lower() == "multi_city" and legs:
            raw = {
                "tripType": "multi_city",
                "legs": flights_engine.parse_leg_query_tokens(legs),
                "adults": adults,
                "children": children,
                "infants": infants,
                "cabin": cabin,
                "fareType": fare_type,
                "preferredAirline": preferred_airline,
            }
        else:
            if origin is None or not str(origin).strip():
                raise SearchError("from is required.")
            if destination is None or not str(destination).strip():
                raise SearchError("to is required.")
            if depart is None or not str(depart).strip():
                raise SearchError("depart is required.")
            raw = {
                "tripType": trip_type,
                "from": origin,
                "to": destination,
                "depart": depart,
                "return": return_date,
                "adults": adults,
                "children": children,
                "infants": infants,
                "cabin": cabin,
                "fareType": fare_type,
                "preferredAirline": preferred_airline,
            }
        parsed = flights_engine.normalize_criteria(raw)
        data = flights_engine.build_search_data(parsed)
        store = flights_engine.get_store(request.app)
        criteria = flights_engine.public_criteria(parsed)
        store.create(criteria, data)
        filters = flights_engine.parse_filter_params(
            airlines=airlines,
            stops=stops,
            depart_window=depart_window,
            arrival_window=arrival_window,
            price_min=price_min,
            price_max=price_max,
            refundable=refundable,
            baggage_min=baggage_min,
            layover=layover,
            aircraft=aircraft,
        )
        result = flights_engine.filter_sort_page(
            data,
            sort_by=sort_by,
            page=page,
            limit=limit,
            filters=filters,
            max_limit=50,
        )
    except SearchError as exc:
        return error_response(request, 422, str(exc), error_code="VALIDATION_FAILED")
    return ok(result)
