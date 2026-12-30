from __future__ import annotations

from helpers import (
    SAMPLE_REGISTER,
    auth_headers,
    create_search_session,
    login,
    mock_client,
    passenger,
    register_agency,
)

from app.account_store import AccountStore


def assert_error(res, status: int, code: str):
    assert res.status_code == status, res.text
    body = res.json()
    assert body["status"] is False
    assert body["status_code"] == status
    assert body["error_code"] == code
    assert res.headers.get("x-request-id")
    assert body["request_id"] == res.headers["x-request-id"]
    return body


def test_account_endpoints_require_auth():
    client = mock_client()
    with client:
        for method, path, payload in (
            ("get", "/api/account", None),
            ("patch", "/api/account", {"firstName": "X"}),
            ("get", "/api/account/bookings", None),
            ("get", "/api/account/travellers", None),
            (
                "post",
                "/api/account/travellers",
                {
                    "type": "adult",
                    "title": "MR",
                    "firstName": "A",
                    "lastName": "B",
                    "dateOfBirth": "1990-01-01",
                },
            ),
            ("delete", "/api/account/travellers/trv_x", None),
        ):
            call = getattr(client, method)
            res = call(path, json=payload) if payload is not None else call(path)
            assert_error(res, 401, "AUTH_REQUIRED")


def test_account_profile_get_and_patch():
    client = mock_client()
    with client:
        headers, _ = auth_headers(client)
        res = client.get("/api/account", headers=headers)
        assert res.status_code == 200
        assert res.headers["cache-control"] == "no-store"
        data = res.json()["data"]
        assert data["user"]["email"] == "agency@example.com"
        assert data["user"]["accountType"] == "agency"
        assert data["user"]["companyName"] == "Example Travels"
        assert data["user"]["title"] == "MR"
        assert data["user"]["firstName"] == "TEST"
        assert data["user"]["lastName"] == "USER"
        assert "mobile" not in data["user"]
        assert data["mobile"] == "1700000000"
        assert data["address"] == "DHAKA-1212"

        updated = client.patch(
            "/api/account",
            json={
                "title": "dr",
                "firstName": "  Ayesha ",
                "lastName": " Karim ",
                "companyName": "Uddol Travels",
                "address": "Road 1, Dhanmondi",
                "phone": "+8801712345678",
            },
            headers=headers,
        )
        assert updated.status_code == 200
        updated_data = updated.json()["data"]
        assert updated_data["user"]["title"] == "DR"
        assert updated_data["user"]["firstName"] == "Ayesha"
        assert updated_data["user"]["lastName"] == "Karim"
        assert updated_data["user"]["companyName"] == "Uddol Travels"
        assert updated_data["address"] == "Road 1, Dhanmondi"

        again = client.get("/api/account", headers=headers).json()["data"]
        assert again["user"]["firstName"] == "Ayesha"
        assert again["address"] == "Road 1, Dhanmondi"

        # Empty/bodyless patch is a no-op; validation rejects bad fields.
        assert client.patch("/api/account", json={}, headers=headers).status_code == 200
        assert client.patch("/api/account", headers=headers).status_code == 200
        for payload in (
            {"title": "XX"},
            {"firstName": "   "},
            {"lastName": ""},
            {"address": "x" * 241},
            {"role": "admin"},
            {"phone": "1" * 25},
        ):
            res = client.patch("/api/account", json=payload, headers=headers)
            assert_error(res, 422, "VALIDATION_FAILED")


def test_account_phone_patch_persists_and_keeps_mobile_and_created_at():
    client = mock_client()
    with client:
        headers, _ = auth_headers(client)
        initial = client.get("/api/account", headers=headers)
        assert initial.status_code == 200
        initial_data = initial.json()["data"]
        assert initial_data["mobile"] == SAMPLE_REGISTER["mobile"]
        assert "phone" not in initial_data
        assert initial_data["createdAt"].endswith("Z")

        patched = client.patch(
            "/api/account",
            json={"phone": " +8801712345678 "},
            headers=headers,
        )
        assert patched.status_code == 200
        patched_data = patched.json()["data"]
        assert patched_data["phone"] == "+8801712345678"
        assert patched_data["mobile"] == SAMPLE_REGISTER["mobile"]
        assert patched_data["createdAt"] == initial_data["createdAt"]

        again = client.get("/api/account", headers=headers)
        assert again.status_code == 200
        again_data = again.json()["data"]
        assert again_data["phone"] == "+8801712345678"
        assert again_data["mobile"] == SAMPLE_REGISTER["mobile"]
        assert again_data["createdAt"] == initial_data["createdAt"]

        # A second phone update replaces the first without touching mobile.
        second = client.patch(
            "/api/account",
            json={"phone": "+8801987654321"},
            headers=headers,
        )
        assert second.status_code == 200
        second_data = second.json()["data"]
        assert second_data["phone"] == "+8801987654321"
        assert second_data["mobile"] == SAMPLE_REGISTER["mobile"]
        assert client.get("/api/account", headers=headers).json()["data"]["phone"] == (
            "+8801987654321"
        )


def test_individual_account_profile():
    client = mock_client()
    with client:
        payload = {
            "firstName": "Ayesha",
            "lastName": "Karim",
            "email": "individual@example.com",
            "mobile": "1712345678",
            "password": "StrongPass1!",
        }
        assert client.post("/api/auth/register/individual", json=payload).status_code == 200
        assert (
            client.post(
                "/api/auth/verify-otp", json={"email": "individual@example.com", "otp": "1234"}
            ).status_code
            == 200
        )
        data = login(client, email="individual@example.com", password="StrongPass1!")
        headers = {"Authorization": f"Bearer {data['access_token']}"}
        profile = client.get("/api/account", headers=headers).json()["data"]
        assert profile["user"]["accountType"] == "individual"
        assert profile["user"]["firstName"] == "Ayesha"
        assert profile["mobile"] == "1712345678"
        patched = client.patch("/api/account", json={"companyName": "Freelance"}, headers=headers)
        assert patched.status_code == 200
        assert patched.json()["data"]["user"]["companyName"] == "Freelance"


def test_account_bookings_summaries_after_booking_and_payment():
    client = mock_client()
    with client:
        headers, _ = auth_headers(client)
        search = create_search_session(client)
        sid = search["searchId"]
        session = client.get(f"/api/flights/search/sessions/{sid}").json()["data"]
        itinerary = session["itineraries"][0]
        fare = itinerary["fareFamilies"][0]
        created = client.post(
            "/api/bookings",
            json={
                "searchId": sid,
                "itineraryId": itinerary["id"],
                "fareId": fare["fareId"],
                "passengers": [passenger(0)],
                "contact": {"email": "agency@example.com", "mobile": "01712345678"},
            },
            headers=headers,
        )
        assert created.status_code == 200
        draft = created.json()["data"]

        res = client.get("/api/account/bookings", headers=headers)
        assert res.status_code == 200
        data = res.json()["data"]
        assert set(data) == {"bookings", "total"}
        assert data["total"] == 1
        summary = data["bookings"][0]
        assert summary["bookingId"] == draft["bookingId"]
        assert summary["status"] == "DRAFT"
        assert summary["route"] == {"from": "DAC", "to": "CXB"}
        assert summary["departAt"] == itinerary["departure"]["at"]
        assert summary["airline"]["code"] == itinerary["airline"]["code"]
        assert summary["airline"]["name"] == itinerary["airline"]["name"]
        assert summary["total"] == {"amount": draft["price"]["total"], "currency": "BDT"}
        assert summary["createdAt"]
        assert "pnr" not in summary

        paid = client.post(
            f"/api/bookings/{draft['bookingId']}/payment",
            json={"method": "card"},
            headers=headers,
        )
        assert paid.status_code == 200
        pnr = paid.json()["data"]["booking"]["confirmation"]["pnr"]
        after = client.get("/api/account/bookings", headers=headers).json()["data"]
        assert after["total"] == 1
        assert after["bookings"][0]["status"] == "CONFIRMED"
        assert after["bookings"][0]["pnr"] == pnr

        # A second account sees nothing.
        other_headers, _ = auth_headers(client, email="other@example.com")
        empty = client.get("/api/account/bookings", headers=other_headers).json()["data"]
        assert empty == {"bookings": [], "total": 0}


def test_travellers_crud_validation_and_isolation():
    client = mock_client()
    with client:
        headers, _ = auth_headers(client)
        empty = client.get("/api/account/travellers", headers=headers)
        assert empty.status_code == 200
        assert empty.json()["data"] == {"travellers": []}

        created = client.post(
            "/api/account/travellers",
            json={
                "type": "adult",
                "title": "dr",
                "firstName": "  Ayesha ",
                "lastName": " Karim ",
                "gender": "f",
                "dateOfBirth": "1990-05-15",
                "nationality": "bd",
                "mobile": " +8801712345678 ",
                "ignoredExtra": "value",
            },
            headers=headers,
        )
        assert created.status_code == 200
        traveller = created.json()["data"]
        assert traveller["travellerId"].startswith("trv_")
        assert traveller["type"] == "adult"
        assert traveller["title"] == "DR"
        assert traveller["firstName"] == "Ayesha"
        assert traveller["lastName"] == "Karim"
        assert traveller["gender"] == "F"
        assert traveller["dateOfBirth"] == "1990-05-15"
        assert traveller["nationality"] == "BD"
        assert traveller["mobile"] == "+8801712345678"
        assert traveller["createdAt"].endswith("Z")

        second = client.post(
            "/api/account/travellers",
            json={
                "type": "child",
                "title": "MRS",
                "firstName": "Nusrat",
                "lastName": "Jahan",
                "dateOfBirth": "2016-01-01",
            },
            headers=headers,
        )
        assert second.status_code == 200
        listed = client.get("/api/account/travellers", headers=headers).json()["data"]
        assert [item["travellerId"] for item in listed["travellers"]] == [
            traveller["travellerId"],
            second.json()["data"]["travellerId"],
        ]

        # Validation failures.
        for payload in (
            {
                "type": "senior",
                "title": "MR",
                "firstName": "A",
                "lastName": "B",
                "dateOfBirth": "1990-01-01",
            },
            {
                "type": "adult",
                "title": "XX",
                "firstName": "A",
                "lastName": "B",
                "dateOfBirth": "1990-01-01",
            },
            {
                "type": "adult",
                "title": "MR",
                "firstName": " ",
                "lastName": "B",
                "dateOfBirth": "1990-01-01",
            },
            {
                "type": "adult",
                "title": "MR",
                "firstName": "A",
                "lastName": "B",
                "dateOfBirth": "1990-13-01",
            },
            {
                "type": "adult",
                "title": "MR",
                "firstName": "A",
                "lastName": "B",
                "dateOfBirth": "1990-01-01",
                "gender": "Z",
            },
            {"title": "MR", "firstName": "A", "lastName": "B", "dateOfBirth": "1990-01-01"},
        ):
            res = client.post("/api/account/travellers", json=payload, headers=headers)
            assert_error(res, 422, "VALIDATION_FAILED")

        # Another account cannot list or delete the traveller.
        other_headers, _ = auth_headers(client, email="other@example.com")
        assert client.get("/api/account/travellers", headers=other_headers).json()["data"] == {
            "travellers": []
        }
        forbidden_delete = client.delete(
            f"/api/account/travellers/{traveller['travellerId']}", headers=other_headers
        )
        assert_error(forbidden_delete, 404, "NOT_FOUND")

        deleted = client.delete(
            f"/api/account/travellers/{traveller['travellerId']}", headers=headers
        )
        assert deleted.status_code == 200
        assert deleted.json()["data"] == {}
        missing = client.delete(
            f"/api/account/travellers/{traveller['travellerId']}", headers=headers
        )
        assert_error(missing, 404, "NOT_FOUND")
        remaining = client.get("/api/account/travellers", headers=headers).json()["data"]
        assert [item["travellerId"] for item in remaining["travellers"]] == [
            second.json()["data"]["travellerId"]
        ]


def test_account_store_bounds_and_isolation():
    store = AccountStore(max_per_user=2, max_users=2)
    first = store.add("A@Example.com", {"firstName": "A"})
    second = store.add("a@example.com", {"firstName": "B"})
    third = store.add("a@example.com", {"firstName": "C"})
    assert len(store.list("a@example.com")) == 2
    ids = [item["travellerId"] for item in store.list("a@example.com")]
    assert ids == [second["travellerId"], third["travellerId"]]
    assert first["travellerId"] not in ids
    assert store.list("nobody@example.com") == []

    other = store.add("b@example.com", {"firstName": "D"})
    assert len(store.list("b@example.com")) == 1
    # Adding a third user evicts the oldest bucket.
    third_user = store.add("c@example.com", {"firstName": "E"})
    assert store.list("a@example.com") == []
    assert store.list("c@example.com")[0]["travellerId"] == third_user["travellerId"]

    assert store.delete("b@example.com", other["travellerId"]) is True
    assert store.delete("b@example.com", other["travellerId"]) is False
    store.sweep()
    assert store.list("b@example.com") == []
    # Returned records are copies, not live references.
    record = store.add("d@example.com", {"firstName": "F"})
    record["firstName"] = "Mutated"
    assert store.list("d@example.com")[0]["firstName"] == "F"


def test_account_profile_keeps_optional_fields_from_registration():
    client = mock_client()
    with client:
        register_agency(client, email="fields@example.com")
        data = login(client, email="fields@example.com")
        headers = {"Authorization": f"Bearer {data['access_token']}"}
        profile = client.get("/api/account", headers=headers).json()["data"]
        assert profile["user"]["email"] == "fields@example.com"
        assert profile["user"]["title"] == SAMPLE_REGISTER["title"]
        assert profile["address"] == SAMPLE_REGISTER["address"]
        assert profile["mobile"] == SAMPLE_REGISTER["mobile"]
