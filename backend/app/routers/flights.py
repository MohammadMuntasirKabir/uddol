from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Body, Query, Request

from .. import flights_engine
from ..catalog import SearchError
from ..responses import error_response, ok

router = APIRouter(prefix="/api", tags=["flights"])


def _session_or_error(request: Request, search_id: str):
    store = flights_engine.get_store(request.app)
    record = store.get(search_id)
    if record is not None:
        return store, record, None
    if store.was_expired(search_id):
        return (
            store,
            None,
            error_response(
                request,
                410,
                "Search session has expired.",
                error_code="SEARCH_EXPIRED",
            ),
        )
    return (
        store,
        None,
        error_response(
            request,
            404,
            "Search session not found.",
            error_code="NOT_FOUND",
        ),
    )


@router.post("/flights/search/sessions")
async def create_search_session(
    request: Request,
    payload: Annotated[Any, Body()],
):
    try:
        parsed = flights_engine.normalize_criteria(payload)
        data = flights_engine.build_search_data(parsed)
    except SearchError as exc:
        return error_response(request, 422, str(exc), error_code="VALIDATION_FAILED")

    criteria = flights_engine.public_criteria(parsed)
    store = flights_engine.get_store(request.app)
    search_id = store.create(criteria, data)
    record = store.get(search_id)
    expires_at = record["expiresAt"] if record is not None else data.get("expiresAt")
    return ok(
        {
            "searchId": search_id,
            "status": "complete",
            "progress": 100,
            "expiresAt": expires_at,
            "criteria": criteria,
        }
    )


@router.get("/flights/search/sessions/{search_id}")
async def get_search_session(
    request: Request,
    search_id: str,
    page: Annotated[str, Query()] = "1",
    limit: Annotated[str, Query()] = "20",
    sort_by: Annotated[str | None, Query(alias="sortBy")] = None,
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
    _, record, error = _session_or_error(request, search_id)
    if error is not None:
        return error
    try:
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
        data = flights_engine.filter_sort_page(
            record["results"],
            sort_by=sort_by,
            page=page,
            limit=limit,
            filters=filters,
            max_limit=50,
        )
    except SearchError as exc:
        return error_response(request, 422, str(exc), error_code="VALIDATION_FAILED")
    data["searchId"] = record["searchId"]
    data["expiresAt"] = record["expiresAt"]
    data["progress"] = 100
    data["criteria"] = record["criteria"]
    return ok(data)


@router.delete("/flights/search/sessions/{search_id}")
async def delete_search_session(request: Request, search_id: str):
    store, _, error = _session_or_error(request, search_id)
    if error is not None:
        return error
    if not store.delete(search_id):
        return error_response(request, 404, "Search session not found.", error_code="NOT_FOUND")
    return ok({})


@router.get("/flights/search/sessions/{search_id}/itineraries/{itinerary_id}/fares")
async def get_itinerary_fares(request: Request, search_id: str, itinerary_id: str):
    _, record, error = _session_or_error(request, search_id)
    if error is not None:
        return error
    itinerary = flights_engine.find_itinerary(record["results"], itinerary_id)
    if itinerary is None:
        return error_response(request, 404, "Itinerary not found.", error_code="NOT_FOUND")
    return ok(
        {
            "itineraryId": itinerary_id,
            "fareFamilies": itinerary.get("fareFamilies") or [],
            "expiresAt": record["expiresAt"],
        }
    )


@router.get("/flights/search/sessions/{search_id}/fares/{fare_id}/rules")
async def get_fare_rules(request: Request, search_id: str, fare_id: str):
    _, record, error = _session_or_error(request, search_id)
    if error is not None:
        return error
    itinerary, fare = flights_engine.find_fare(record["results"], fare_id)
    if itinerary is None or fare is None:
        return error_response(request, 404, "Fare not found.", error_code="NOT_FOUND")
    rules = flights_engine.build_fare_rules(itinerary, fare, expires_at=record["expiresAt"])
    return ok(rules)


@router.post("/flights/search/sessions/{search_id}/fares/{fare_id}/revalidate")
async def revalidate_fare(
    request: Request,
    search_id: str,
    fare_id: str,
    payload: Annotated[Any | None, Body()] = None,
):
    _, record, error = _session_or_error(request, search_id)
    if error is not None:
        return error
    itinerary, fare = flights_engine.find_fare(record["results"], fare_id)
    if itinerary is None or fare is None:
        return error_response(request, 404, "Fare not found.", error_code="NOT_FOUND")
    expected = payload.get("expectedTotal") if isinstance(payload, dict) else None
    result = flights_engine.revalidate_fare(fare, expected, expires_at=record["expiresAt"])
    return ok(result)


@router.get("/flights/calendar")
async def flight_calendar(
    request: Request,
    origin: Annotated[str, Query(alias="from")],
    destination: Annotated[str, Query(alias="to")],
    depart_start: Annotated[str, Query(alias="departStart")],
    depart_end: Annotated[str, Query(alias="departEnd")],
    trip_type: Annotated[str, Query(alias="tripType")] = "one_way",
    return_nights: Annotated[str, Query(alias="returnNights")] = "3",
    adults: Annotated[str, Query()] = "1",
    children: Annotated[str, Query()] = "0",
    infants: Annotated[str, Query()] = "0",
    cabin: Annotated[str, Query()] = "economy",
    fare_type: Annotated[str, Query(alias="fareType")] = "regular",
):
    try:
        data = flights_engine.build_calendar_data(
            origin=origin,
            destination=destination,
            depart_start=depart_start,
            depart_end=depart_end,
            trip_type=trip_type,
            return_nights=return_nights,
            adults_raw=adults,
            children_raw=children,
            infants_raw=infants,
            cabin_raw=cabin,
            fare_type_raw=fare_type,
        )
    except SearchError as exc:
        return error_response(request, 422, str(exc), error_code="VALIDATION_FAILED")
    return ok(data)
