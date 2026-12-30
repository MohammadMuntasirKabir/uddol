from __future__ import annotations

from zoneinfo import ZoneInfo

from helpers import mock_client

from app import catalog_data
from app.content_data import CONTENT_VERSION, offer_types

PUBLIC_CACHE = "public, max-age=300, stale-while-revalidate=600"
AIRPORT_KEYS = {
    "code",
    "name",
    "city",
    "cityCode",
    "country",
    "countryCode",
    "domestic",
    "lat",
    "lon",
    "timezone",
    "utcOffsetMinutes",
    "type",
    "isSelectable",
    "updatedAt",
}
CITY_KEYS = {
    "id",
    "city",
    "country",
    "countryCode",
    "airportCodes",
    "primaryCode",
    "airportCount",
    "isSelectable",
    "isPopular",
    "airports",
}


def assert_error(res, status: int, code: str):
    assert res.status_code == status, res.text
    body = res.json()
    assert body["status"] is False
    assert body["status_code"] == status
    assert body["error_code"] == code
    assert body["request_id"] == res.headers["x-request-id"]
    return body


def test_content_home_contract_and_cache():
    client = mock_client()
    first = client.get("/api/content/home")
    second = client.get("/api/content/home")
    assert first.status_code == 200
    assert first.headers["cache-control"] == PUBLIC_CACHE
    assert first.headers["x-content-type-options"] == "nosniff"
    data = first.json()["data"]
    assert data == second.json()["data"]
    assert set(data) == {
        "version",
        "generatedAt",
        "banners",
        "offers",
        "destinations",
        "topAirlines",
        "hotDeals",
        "trust",
        "sampleData",
    }
    assert data["version"] == CONTENT_VERSION
    assert data["generatedAt"].endswith("Z")
    assert data["sampleData"] is True
    assert len(data["banners"]) == 3
    for banner in data["banners"]:
        assert set(banner) == {"id", "imageUrl", "targetUrl", "alt", "placement"}
    assert len(data["offers"]) == 10
    for offer in data["offers"]:
        assert {"id", "type", "title", "body", "cta", "terms", "sampleData"} <= set(offer)
        assert offer["type"] in offer_types()
        assert offer["cta"]["label"] and offer["cta"]["href"].startswith("/")
    destination_codes = {place["code"] for place in data["destinations"]}
    assert {"CXB", "ZYL", "BKK", "DXB"} <= destination_codes
    for place in data["destinations"]:
        assert {"code", "city", "country", "fromPrice", "currency", "href"} <= set(place)
        assert place["href"].startswith("/flights/search?")
    assert {"BG", "BS", "EK", "QR"} <= {airline["code"] for airline in data["topAirlines"]}
    assert len(data["hotDeals"]) == 4
    for deal in data["hotDeals"]:
        assert {"id", "title", "cta"} <= set(deal)
    assert data["trust"]["licences"] == []
    assert {"Visa", "Mastercard", "bKash", "Nagad", "Rocket"} <= set(
        data["trust"]["paymentMethods"]
    )


def test_content_offers_filter_and_pagination():
    client = mock_client()
    default = client.get("/api/content/offers")
    assert default.status_code == 200
    assert default.headers["cache-control"] == PUBLIC_CACHE
    data = default.json()["data"]
    assert set(data) == {"offers", "total", "page", "limit", "sampleData"}
    assert data["total"] == 10 and data["page"] == 1 and data["limit"] == 20
    assert len(data["offers"]) == 10
    assert data["sampleData"] is True
    # An empty type string behaves like no filter.
    assert client.get("/api/content/offers", params={"type": ""}).json()["data"]["total"] == 10

    expected_counts = {"flight": 4, "hotel": 2, "tour": 1, "visa": 1, "bank": 2}
    for offer_type, count in expected_counts.items():
        res = client.get("/api/content/offers", params={"type": offer_type})
        assert res.status_code == 200
        filtered = res.json()["data"]
        assert filtered["total"] == count
        assert len(filtered["offers"]) == count
        assert all(item["type"] == offer_type for item in filtered["offers"])

    page1 = client.get("/api/content/offers", params={"limit": 3, "page": 1}).json()["data"]
    assert len(page1["offers"]) == 3 and page1["total"] == 10
    page4 = client.get("/api/content/offers", params={"limit": 3, "page": 4}).json()["data"]
    assert len(page4["offers"]) == 1 and page4["total"] == 10
    beyond = client.get("/api/content/offers", params={"limit": 3, "page": 5}).json()["data"]
    assert beyond["offers"] == [] and beyond["total"] == 10
    ids = [offer["id"] for offer in data["offers"]]
    paged_ids = [offer["id"] for offer in page1["offers"]] + [
        offer["id"]
        for offer in client.get("/api/content/offers", params={"limit": 3, "page": 2}).json()[
            "data"
        ]["offers"]
    ]
    assert paged_ids == ids[:6]

    for params in (
        {"type": "cruise"},
        {"type": "FLIGHT"},
        {"page": 0},
        {"page": 1001},
        {"limit": 0},
        {"limit": 101},
        {"page": "x"},
        {"limit": "x"},
    ):
        res = client.get("/api/content/offers", params=params)
        assert_error(res, 422, "VALIDATION_FAILED")


def test_catalog_cities_grouping_search_and_pagination():
    client = mock_client()
    res = client.get("/api/catalog/cities")
    assert res.status_code == 200
    assert res.headers["cache-control"] == PUBLIC_CACHE
    data = res.json()["data"]
    assert set(data) == {"cities", "total"}
    assert data["total"] == len(catalog_data.CITIES)
    assert len(data["cities"]) == 50  # default limit
    assert data["cities"][0]["id"] == "bd-dhaka"

    limited = client.get("/api/catalog/cities", params={"limit": 5}).json()["data"]
    assert len(limited["cities"]) == 5 and limited["total"] == data["total"]
    for node in limited["cities"]:
        assert set(node) == CITY_KEYS
        assert node["airportCount"] == len(node["airportCodes"]) == len(node["airports"])
        assert node["primaryCode"] == node["airportCodes"][0] == node["airports"][0]["code"]
        assert len(set(node["airportCodes"])) == len(node["airportCodes"])
        assert node["isSelectable"] is True
        for airport in node["airports"]:
            assert set(airport) == AIRPORT_KEYS
            assert airport["cityCode"] == node["id"]

    dhaka = client.get("/api/catalog/cities", params={"q": "dhaka"}).json()["data"]
    assert dhaka["total"] == 1
    node = dhaka["cities"][0]
    assert node["id"] == "bd-dhaka" and node["city"] == "Dhaka"
    assert node["countryCode"] == "BD" and node["country"] == "Bangladesh"
    assert node["airportCodes"] == ["DAC"]
    assert node["isPopular"] is True

    # Airport code / alias / city searches.
    cox = client.get("/api/catalog/cities", params={"q": "cox"}).json()["data"]
    assert cox["total"] == 1 and cox["cities"][0]["airportCodes"] == ["CXB"]
    bkk_code = client.get("/api/catalog/cities", params={"q": "bkk"}).json()["data"]
    assert bkk_code["total"] == 1
    bangkok = bkk_code["cities"][0]
    assert bangkok["id"] == "th-bangkok"
    assert bangkok["airportCodes"] == ["BKK", "DMK"]
    assert bangkok["airportCount"] == 2
    alias = client.get("/api/catalog/cities", params={"q": "dacca"}).json()["data"]
    assert alias["total"] == 1 and alias["cities"][0]["id"] == "bd-dhaka"

    # Major hubs lead every multi-airport city (city selection resolves to hub).
    hub_expectations = {
        "dubai": ("ae-dubai", "DXB", ["DXB", "DWC"]),
        "bangkok": ("th-bangkok", "BKK", ["BKK", "DMK"]),
        "london": ("gb-london", "LHR", ["LHR", "LGW", "STN"]),
        "tokyo": ("jp-tokyo", "HND", ["HND", "NRT"]),
        "paris": ("fr-paris", "CDG", ["CDG", "ORY"]),
        "seoul": ("kr-seoul", "ICN", ["ICN", "GMP"]),
    }
    for query, (city_id, primary, ordered_codes) in hub_expectations.items():
        hub = client.get("/api/catalog/cities", params={"q": query}).json()["data"]["cities"][0]
        assert hub["id"] == city_id
        assert hub["primaryCode"] == primary
        assert hub["airportCodes"] == ordered_codes
        assert [airport["code"] for airport in hub["airports"]] == ordered_codes
        assert hub["airports"][0]["code"] == primary

    egypt = client.get("/api/catalog/cities", params={"country": "Egypt"}).json()["data"]
    assert egypt["total"] >= 1
    assert all(item["countryCode"] == "EG" for item in egypt["cities"])
    ae = client.get("/api/catalog/cities", params={"country": "AE"}).json()["data"]
    assert ae["total"] >= 1 and all(item["countryCode"] == "AE" for item in ae["cities"])
    none = client.get("/api/catalog/cities", params={"q": "zzzz"}).json()["data"]
    assert none == {"cities": [], "total": 0}
    assert client.get("/api/catalog/cities", params={"limit": 0}).status_code == 422
    assert client.get("/api/catalog/cities", params={"limit": 101}).status_code == 422
    assert client.get("/api/catalog/cities", params={"q": "x" * 61}).status_code == 422


def test_catalog_countries_contract():
    client = mock_client()
    res = client.get("/api/catalog/countries")
    assert res.status_code == 200
    assert res.headers["cache-control"] == PUBLIC_CACHE
    countries = res.json()["data"]["countries"]
    assert countries[0] == {
        "code": "BD",
        "name": "Bangladesh",
        "region": "South Asia",
        "airportCount": 8,
    }
    codes = [item["code"] for item in countries]
    assert len(codes) == len(set(codes))
    assert {"AE", "TH", "MY", "SG", "GB", "US", "SA", "IN"} <= set(codes)
    # BD first; every country carries its airport count.
    assert all(
        set(item) == {"code", "name", "region", "airportCount"}
        and item["airportCount"] > 0
        and item["name"]
        and item["region"]
        for item in countries
    )
    assert len(countries) >= 25


def test_catalog_airport_detail_and_not_found():
    client = mock_client()
    res = client.get("/api/catalog/airports/DAC")
    assert res.status_code == 200
    assert res.headers["cache-control"] == PUBLIC_CACHE
    data = res.json()["data"]
    assert set(data) == AIRPORT_KEYS
    assert data["code"] == "DAC"
    assert data["name"] == "Hazrat Shahjalal International Airport"
    assert data["city"] == "Dhaka" and data["cityCode"] == "bd-dhaka"
    assert data["country"] == "Bangladesh" and data["countryCode"] == "BD"
    assert data["domestic"] is True
    assert data["timezone"] == "Asia/Dhaka" and data["utcOffsetMinutes"] == 360
    assert data["type"] == "airport" and data["isSelectable"] is True
    assert data["updatedAt"] == catalog_data.CATALOG_UPDATED_AT
    assert 20 < data["lat"] < 27 and 88 < data["lon"] < 93

    lower = client.get("/api/catalog/airports/dac")
    assert lower.status_code == 200 and lower.json()["data"] == data
    assert_error(client.get("/api/catalog/airports/ZZZ"), 404, "NOT_FOUND")
    for code in ("DA", "DACX"):
        res_bad = client.get(f"/api/catalog/airports/{code}")
        assert_error(res_bad, 422, "VALIDATION_FAILED")


def test_catalog_snapshot_etag_304_and_since():
    client = mock_client()
    first = client.get("/api/catalog/airports/snapshot")
    assert first.status_code == 200
    assert first.headers["cache-control"] == PUBLIC_CACHE
    etag = first.headers["etag"]
    assert etag == catalog_data.catalog_etag()
    assert catalog_data.CATALOG_VERSION in etag
    data = first.json()["data"]
    assert set(data) == {"version", "updatedAt", "airports"}
    assert data["version"] == catalog_data.CATALOG_VERSION
    assert data["updatedAt"] == catalog_data.CATALOG_UPDATED_AT
    assert len(data["airports"]) == len(catalog_data.AIRPORTS)
    assert all(set(airport) == AIRPORT_KEYS for airport in data["airports"])

    compressed = client.get("/api/catalog/airports/snapshot", headers={"Accept-Encoding": "gzip"})
    assert compressed.status_code == 200
    assert compressed.headers.get("content-encoding") == "gzip"
    assert compressed.headers.get("etag") == etag
    assert compressed.json()["data"] == data
    plain = client.get("/api/catalog/airports/snapshot", headers={"Accept-Encoding": "identity"})
    assert plain.status_code == 200
    assert "content-encoding" not in plain.headers
    assert plain.json()["data"] == data

    # Conditional requests.
    cached = client.get("/api/catalog/airports/snapshot", headers={"If-None-Match": etag})
    assert cached.status_code == 304
    assert cached.content == b""
    assert cached.headers["etag"] == etag
    weak = client.get("/api/catalog/airports/snapshot", headers={"If-None-Match": f"W/{etag}"})
    assert weak.status_code == 304
    wildcard = client.get("/api/catalog/airports/snapshot", headers={"If-None-Match": "*"})
    assert wildcard.status_code == 304
    mismatch = client.get(
        "/api/catalog/airports/snapshot", headers={"If-None-Match": '"other-etag"'}
    )
    assert mismatch.status_code == 200
    multi = client.get(
        "/api/catalog/airports/snapshot", headers={"If-None-Match": f'"stale", {etag}'}
    )
    assert multi.status_code == 304

    for marker in (
        catalog_data.CATALOG_VERSION,
        catalog_data.CATALOG_DATE,
        catalog_data.CATALOG_UPDATED_AT,
    ):
        current = client.get("/api/catalog/airports/snapshot", params={"since": marker})
        assert current.status_code == 200
        assert current.json()["data"]["airports"] == []
        assert current.json()["data"]["version"] == catalog_data.CATALOG_VERSION
    stale = client.get("/api/catalog/airports/snapshot", params={"since": "2020-01-01"})
    assert len(stale.json()["data"]["airports"]) == len(catalog_data.AIRPORTS)
    too_long = client.get("/api/catalog/airports/snapshot", params={"since": "x" * 41})
    assert_error(too_long, 422, "VALIDATION_FAILED")


def test_catalog_geo_countries_and_cities():
    client = mock_client()
    countries_res = client.get("/api/catalog/geo/countries")
    assert countries_res.status_code == 200
    assert countries_res.headers["cache-control"] == PUBLIC_CACHE
    countries = countries_res.json()["data"]["countries"]
    assert len(countries) == len(catalog_data.GEO_COUNTRIES)
    assert countries[0] == {
        "code": "BD",
        "name": "Bangladesh",
        "iso3": "BGD",
        "dialCode": "+880",
    }
    assert all(set(item) == {"code", "name", "iso3", "dialCode"} for item in countries)
    assert len({item["code"] for item in countries}) == len(countries)

    assert [
        item["code"]
        for item in client.get("/api/catalog/geo/countries", params={"q": "bangla"}).json()["data"][
            "countries"
        ]
    ] == ["BD"]
    assert [
        item["code"]
        for item in client.get("/api/catalog/geo/countries", params={"q": "+880"}).json()["data"][
            "countries"
        ]
    ] == ["BD"]
    assert [
        item["code"]
        for item in client.get("/api/catalog/geo/countries", params={"q": "uae"}).json()["data"][
            "countries"
        ]
    ] == ["AE"]
    assert (
        client.get("/api/catalog/geo/countries", params={"q": "zzz"}).json()["data"]["countries"]
        == []
    )
    assert client.get("/api/catalog/geo/countries", params={"q": "x" * 61}).status_code == 422

    bd = client.get("/api/catalog/geo/cities")
    assert bd.status_code == 200
    assert bd.headers["cache-control"] == PUBLIC_CACHE
    cities = bd.json()["data"]["cities"]
    assert len(cities) == 72
    assert len({item["id"] for item in cities}) == 72
    assert cities[0] == {
        "id": "bd-division-dhaka",
        "name": "DHAKA",
        "countryCode": "BD",
    }
    assert all(item["countryCode"] == "BD" for item in cities)
    assert len([item for item in cities if item["id"].startswith("bd-division-")]) == 8
    assert any(item["id"] == "bd-dhaka" for item in cities)

    dhaka = client.get("/api/catalog/geo/cities", params={"q": "dhaka"}).json()["data"]["cities"]
    assert [item["id"] for item in dhaka] == ["bd-division-dhaka", "bd-dhaka"]
    assert client.get("/api/catalog/geo/cities", params={"q": "zzz"}).json()["data"]["cities"] == []

    india = client.get("/api/catalog/geo/cities", params={"countryCode": "IN"}).json()["data"][
        "cities"
    ]
    assert len(india) > 20
    assert all(item["countryCode"] == "IN" for item in india)
    assert any("Delhi" in item["name"] for item in india)
    lower = client.get("/api/catalog/geo/cities", params={"countryCode": "bd"}).json()["data"][
        "cities"
    ]
    assert len(lower) == 72
    assert (
        client.get("/api/catalog/geo/cities", params={"countryCode": "ZZ"}).json()["data"]["cities"]
        == []
    )
    for bad_code in ("BGD", "1A", "USA"):
        assert_error(
            client.get("/api/catalog/geo/cities", params={"countryCode": bad_code}),
            422,
            "VALIDATION_FAILED",
        )


def test_catalog_data_integrity():
    counts = catalog_data.catalog_counts()
    assert counts["airports"] == len(catalog_data.AIRPORTS) == 255
    assert counts["cities"] == len(catalog_data.CITIES)
    assert counts["countries"] == len(catalog_data.COUNTRIES)
    assert counts["geoCountries"] == len(catalog_data.GEO_COUNTRIES)
    assert counts["geoBdCities"] == 72
    assert counts["bdDivisions"] == 8 and counts["bdDistricts"] == 64

    airport_codes = [airport["code"] for airport in catalog_data.AIRPORTS]
    assert len(airport_codes) == len(set(airport_codes))
    for airport in catalog_data.AIRPORTS:
        assert len(airport["code"]) == 3 and airport["code"].isupper()
        assert airport["domestic"] is (airport["countryCode"] == "BD")
        assert -90 <= airport["lat"] <= 90 and -180 <= airport["lon"] <= 180
        ZoneInfo(airport["timezone"])
        assert isinstance(airport["utcOffsetMinutes"], int)
        assert -720 <= airport["utcOffsetMinutes"] <= 840

    city_codes: set[str] = set()
    for node in catalog_data.CITIES:
        assert set(node) == {k for k in CITY_KEYS if k not in {"isPopular", "airports"}}
        assert node["airportCount"] == len(node["airportCodes"]) > 0
        assert node["primaryCode"] == node["airportCodes"][0]
        assert not (city_codes & set(node["airportCodes"]))
        city_codes.update(node["airportCodes"])
    assert city_codes == set(airport_codes)

    country_codes = {item["code"] for item in catalog_data.COUNTRIES}
    assert {airport["countryCode"] for airport in catalog_data.AIRPORTS} <= country_codes
    geo_codes = {item["code"] for item in catalog_data.GEO_COUNTRIES}
    assert geo_codes <= country_codes
    assert len({item["iso3"] for item in catalog_data.GEO_COUNTRIES}) == len(
        catalog_data.GEO_COUNTRIES
    )
    for row in catalog_data.GEO_CITIES["BD"]:
        assert row["countryCode"] == "BD" and row["id"].startswith("bd-")
