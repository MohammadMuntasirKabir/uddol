from __future__ import annotations

import re

from helpers import future_day, mock_client

from app.vertical_data import (
    HOTELS,
    TOURS,
    VISAS,
    stored_inquiry_count,
)

PUBLIC_CACHE = "public, max-age=300, stale-while-revalidate=600"
INQUIRY_RE = re.compile(r"^VINQ-\d{8}-\d{4}$")


def assert_error(res, status: int, code: str):
    assert res.status_code == status, res.text
    body = res.json()
    assert body["status"] is False
    assert body["status_code"] == status
    assert body["error_code"] == code
    assert body["request_id"] == res.headers["x-request-id"]
    return body


def test_hotels_listing_filters_sort_and_pagination():
    client = mock_client()
    res = client.get("/api/hotels")
    assert res.status_code == 200
    data = res.json()["data"]
    assert set(data) == {"items", "total", "page", "limit", "currency", "sampleData"}
    assert data["total"] == len(HOTELS)
    assert data["page"] == 1 and data["limit"] == 20
    assert data["currency"] == "BDT" and data["sampleData"] is True
    items = data["items"]
    assert len(items) == len(HOTELS)
    for item in items:
        assert set(item) == {
            "id",
            "kind",
            "title",
            "city",
            "country",
            "rating",
            "priceFrom",
            "imageUrl",
            "href",
            "tags",
        }
        assert item["kind"] == "hotel"
        assert item["country"] == "Bangladesh"
        assert item["href"] == f"/stays/{item['id']}"
        assert item["priceFrom"]["currency"] == "BDT"
        assert item["priceFrom"]["amount"] > 0
    ratings = [item["rating"] for item in items]
    assert ratings == sorted(ratings, reverse=True)

    # City filter is case/punctuation insensitive.
    cox = client.get("/api/hotels", params={"city": "COX'S BAZAR"}).json()["data"]
    assert cox["total"] == 4
    assert all(item["city"] == "Cox's Bazar" for item in cox["items"])
    dhaka = client.get("/api/hotels", params={"city": "Dhaka"}).json()["data"]
    assert dhaka["total"] == 3
    none = client.get("/api/hotels", params={"city": "Atlantis"}).json()["data"]
    assert none["total"] == 0 and none["items"] == []

    # Guest capacity filter.
    guests4 = client.get("/api/hotels", params={"guests": 4}).json()["data"]
    assert 0 < guests4["total"] < data["total"]
    guest_ids = {item["id"] for item in guests4["items"]}
    assert "hotel-sagar-nirmal-bay" in guest_ids
    assert "hotel-sreemangal-canopy" not in guest_ids

    # Night calculation from check-in/check-out.
    check_in = future_day(10).isoformat()
    check_out = future_day(13).isoformat()
    stayed = client.get("/api/hotels", params={"checkIn": check_in, "checkOut": check_out}).json()[
        "data"
    ]
    assert stayed["items"]
    assert all(item["nights"] == 3 for item in stayed["items"])
    same_day = client.get("/api/hotels", params={"checkIn": check_in, "checkOut": check_in})
    assert_error(same_day, 422, "VALIDATION_FAILED")
    assert "after checkIn" in same_day.json()["message"]

    # Sorting.
    by_price = client.get("/api/hotels", params={"sort": "price"}).json()["data"]["items"]
    amounts = [item["priceFrom"]["amount"] for item in by_price]
    assert amounts == sorted(amounts)

    # Pagination.
    paged = client.get("/api/hotels", params={"limit": 5, "page": 2}).json()["data"]
    assert len(paged["items"]) == 5 and paged["page"] == 2
    assert paged["total"] == len(HOTELS)

    # Validation of query params.
    for params in (
        {"guests": 0},
        {"guests": 21},
        {"guests": "many"},
        {"page": 0},
        {"page": "x"},
        {"limit": 0},
        {"limit": 101},
        {"limit": "x"},
        {"checkIn": "not-a-date"},
        {"checkOut": "2026-02-31"},
    ):
        bad = client.get("/api/hotels", params=params)
        assert_error(bad, 422, "VALIDATION_FAILED")


def test_hotel_detail_and_404():
    client = mock_client()
    res = client.get("/api/hotels/hotel-sagar-nirmal-bay")
    assert res.status_code == 200
    data = res.json()["data"]
    assert set(data) == {
        "id",
        "kind",
        "title",
        "city",
        "country",
        "address",
        "rating",
        "reviewCount",
        "amenities",
        "description",
        "policies",
        "rooms",
        "sampleData",
    }
    assert data["id"] == "hotel-sagar-nirmal-bay"
    assert data["kind"] == "hotel"
    assert data["city"] == "Cox's Bazar"
    assert set(data["policies"]) == {"checkIn", "checkOut", "cancellation"}
    assert len(data["rooms"]) == 3
    for room in data["rooms"]:
        assert set(room) == {
            "id",
            "name",
            "description",
            "maxGuests",
            "price",
            "breakfastIncluded",
            "refundable",
        }
        assert room["price"]["currency"] == "BDT"
        assert isinstance(room["breakfastIncluded"], bool)
    assert data["sampleData"] is True
    assert_error(client.get("/api/hotels/unknown-hotel"), 404, "NOT_FOUND")


def test_tours_listing_filters_sort_and_pagination():
    client = mock_client()
    res = client.get("/api/tours")
    assert res.status_code == 200
    data = res.json()["data"]
    assert set(data) == {"items", "total", "page", "limit", "currency", "sampleData"}
    assert data["total"] == len(TOURS) == 14
    assert data["currency"] == "BDT" and data["sampleData"] is True
    items = data["items"]
    assert len(items) == 14
    for item in items:
        assert set(item) == {
            "id",
            "kind",
            "title",
            "city",
            "country",
            "nights",
            "rating",
            "priceFrom",
            "imageUrl",
            "href",
            "tags",
        }
        assert item["kind"] == "tour"
        assert item["href"] == f"/tours/{item['id']}"
        assert item["priceFrom"]["currency"] == "BDT"
    prices = [item["priceFrom"]["amount"] for item in items]
    assert prices == sorted(prices)

    holidays = client.get("/api/tours", params={"category": "holiday"}).json()["data"]
    assert holidays["total"] == 10
    umrah = client.get("/api/tours", params={"category": "umrah"}).json()["data"]
    assert umrah["total"] == 4
    assert all(item["id"].startswith("umrah-") for item in umrah["items"])
    assert all("Umrah" in item["title"] or "Ramadan" in item["title"] for item in umrah["items"])
    assert client.get("/api/tours", params={"category": "all"}).json()["data"]["total"] == 14

    saudi = client.get("/api/tours", params={"country": "Saudi Arabia"}).json()["data"]
    assert saudi["total"] == 4 and all(item["country"] == "Saudi Arabia" for item in saudi["items"])
    turkey = client.get("/api/tours", params={"country": "Türkiye"}).json()["data"]
    assert turkey["total"] == 1 and turkey["items"][0]["country"] == "Turkey"
    assert client.get("/api/tours", params={"country": "Narnia"}).json()["data"]["total"] == 0

    three_nights = client.get("/api/tours", params={"nights": 3}).json()["data"]
    assert three_nights["total"] == 3
    assert all(item["nights"] == 3 for item in three_nights["items"])

    by_rating = client.get("/api/tours", params={"sort": "rating"}).json()["data"]["items"]
    ratings = [item["rating"] for item in by_rating]
    assert ratings == sorted(ratings, reverse=True)

    paged = client.get("/api/tours", params={"limit": 4, "page": 2}).json()["data"]
    assert len(paged["items"]) == 4 and paged["page"] == 2 and paged["total"] == 14
    beyond = client.get("/api/tours", params={"limit": 4, "page": 9}).json()["data"]
    assert beyond["items"] == [] and beyond["total"] == 14

    for params in (
        {"category": "beach"},
        {"nights": 0},
        {"nights": 61},
        {"nights": "many"},
        {"page": 0},
        {"limit": 101},
    ):
        assert_error(client.get("/api/tours", params=params), 422, "VALIDATION_FAILED")


def test_tour_detail_and_404():
    client = mock_client()
    res = client.get("/api/tours/umrah-economy-9n")
    assert res.status_code == 200
    data = res.json()["data"]
    assert set(data) == {
        "id",
        "kind",
        "category",
        "title",
        "country",
        "city",
        "nights",
        "days",
        "rating",
        "reviewCount",
        "priceFrom",
        "description",
        "tags",
        "itinerary",
        "inclusions",
        "exclusions",
        "departures",
        "sampleData",
    }
    assert data["id"] == "umrah-economy-9n"
    assert data["kind"] == "tour" and data["category"] == "umrah"
    assert data["nights"] == 9 and data["days"] == 10
    assert len(data["itinerary"]) == 10
    assert [day["day"] for day in data["itinerary"]] == list(range(1, 11))
    assert all(
        set(day) == {"day", "title", "description"} and day["title"] and day["description"]
        for day in data["itinerary"]
    )
    assert len(data["departures"]) == 3
    departures = data["departures"]
    assert all(set(dep) == {"date", "price", "seatsLeft"} for dep in departures)
    assert data["priceFrom"] == {
        "amount": min(dep["price"] for dep in departures),
        "currency": "BDT",
    }
    assert data["inclusions"] and data["exclusions"]
    assert data["sampleData"] is True
    assert_error(client.get("/api/tours/unknown-tour"), 404, "NOT_FOUND")


def test_visa_listing_filters_and_detail():
    client = mock_client()
    res = client.get("/api/visa")
    assert res.status_code == 200
    data = res.json()["data"]
    assert set(data) == {"items", "total", "page", "limit", "currency", "sampleData"}
    assert data["total"] == len(VISAS) == 10
    assert data["currency"] == "BDT"
    items = data["items"]
    assert len(items) == 10
    for item in items:
        assert set(item) == {
            "id",
            "kind",
            "title",
            "country",
            "priceFrom",
            "imageUrl",
            "href",
            "tags",
        }
        assert item["kind"] == "visa"
        assert item["href"] == f"/visa/{item['id']}"
        assert item["priceFrom"]["currency"] == "BDT"
    prices = [item["priceFrom"]["amount"] for item in items]
    assert prices == sorted(prices)

    thailand = client.get("/api/visa", params={"country": "Thailand"}).json()["data"]
    assert thailand["total"] == 2
    assert all(item["country"] == "Thailand" for item in thailand["items"])
    business = client.get("/api/visa", params={"type": "Business"}).json()["data"]
    assert business["total"] == 2
    assert all("Business" in item["title"] for item in business["items"])
    tourist = client.get("/api/visa", params={"type": "Tourist"}).json()["data"]
    assert tourist["total"] > 0
    assert all(
        "tourist" in (item["title"] + " " + " ".join(item["tags"])).lower()
        for item in tourist["items"]
    )
    assert client.get("/api/visa", params={"country": "Narnia"}).json()["data"]["total"] == 0
    assert client.get("/api/visa", params={"type": "Diplomatic"}).json()["data"]["total"] == 0

    paged = client.get("/api/visa", params={"limit": 3, "page": 2}).json()["data"]
    assert len(paged["items"]) == 3 and paged["total"] == 10 and paged["page"] == 2
    for params in ({"page": 0}, {"limit": 0}, {"limit": 101}, {"page": "x"}):
        assert_error(client.get("/api/visa", params=params), 422, "VALIDATION_FAILED")

    detail = client.get("/api/visa/visa-thailand-tourist")
    assert detail.status_code == 200
    visa = detail.json()["data"]
    assert set(visa) == {
        "id",
        "kind",
        "title",
        "country",
        "countryCode",
        "visaType",
        "entryType",
        "stayDays",
        "validityDays",
        "processingDays",
        "price",
        "fees",
        "requirements",
        "steps",
        "documents",
        "sampleData",
    }
    assert visa["id"] == "visa-thailand-tourist"
    assert visa["country"] == "Thailand" and visa["countryCode"] == "TH"
    assert visa["visaType"] == "Tourist Visa"
    assert visa["stayDays"] == 60 and visa["validityDays"] == 90
    assert visa["price"]["currency"] == "BDT"
    assert visa["price"]["amount"] == visa["fees"]["service"] + visa["fees"]["government"]
    assert len(visa["steps"]) == 5
    assert visa["requirements"] and visa["documents"]
    assert visa["sampleData"] is True
    assert_error(client.get("/api/visa/unknown-visa"), 404, "NOT_FOUND")


def test_visa_inquiry_validation_and_success():
    client = mock_client()
    base = {
        "visaId": "visa-thailand-tourist",
        "name": "  Ayesha Karim ",
        "email": "  Ayesha@Example.COM ",
        "mobile": "01712345678",
        "travelDate": future_day(45).isoformat(),
        "travellers": 2,
        "message": "  Please share the checklist. ",
        "consent": True,
    }
    before = stored_inquiry_count()
    res = client.post("/api/visa/inquiries", json=base)
    assert res.status_code == 200
    data = res.json()["data"]
    assert set(data) == {"inquiryId", "receivedAt", "sampleData"}
    assert INQUIRY_RE.fullmatch(data["inquiryId"])
    assert data["receivedAt"].endswith("Z")
    assert data["sampleData"] is True
    assert stored_inquiry_count() == before + 1

    # International and unformatted numbers are accepted.
    for mobile in ("1712345678", "+8801712345678", "+880 1712-345678", "+14155550123"):
        res_ok = client.post("/api/visa/inquiries", json={**base, "mobile": mobile})
        assert res_ok.status_code == 200, mobile
        assert INQUIRY_RE.fullmatch(res_ok.json()["data"]["inquiryId"])

    bad_cases = [
        ({**base, "consent": False}, "consent"),
        ({**base, "consent": None}, "consent"),
        ({k: v for k, v in base.items() if k != "consent"}, "consent"),
        ({**base, "mobile": "123"}, "mobile"),
        ({**base, "mobile": "abc"}, "mobile"),
        ({**base, "email": "nope"}, "email"),
        ({**base, "name": "   "}, "at least 1"),
        ({**base, "name": ""}, "at least 1"),
        ({**base, "visaId": "  "}, "at least 1"),
        ({**base, "visaId": ""}, "at least 1"),
        ({**base, "travellers": 0}, "greater than or equal to 1"),
        ({**base, "travellers": 21}, "less than or equal to 20"),
        ({**base, "travelDate": "2026-02-31"}, "valid date"),
        ({**base, "message": "x" * 1001}, "at most 1000"),
    ]
    for payload, marker in bad_cases:
        res_bad = client.post("/api/visa/inquiries", json=payload)
        assert_error(res_bad, 422, "VALIDATION_FAILED")
        assert marker in res_bad.json()["message"].lower()

    unknown = client.post("/api/visa/inquiries", json={**base, "visaId": "visa-unknown"})
    assert_error(unknown, 404, "NOT_FOUND")

    # Optional message/travelDate/travellers default cleanly; extra keys ignored.
    minimal = {
        "visaId": "visa-malaysia-tourist",
        "name": "Ayesha",
        "email": "a@example.com",
        "mobile": "01712345678",
        "consent": True,
    }
    ok = client.post("/api/visa/inquiries", json={**minimal, "ignored": "value"})
    assert ok.status_code == 200
    assert INQUIRY_RE.fullmatch(ok.json()["data"]["inquiryId"])
