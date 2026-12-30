from __future__ import annotations

import time

import httpx
from helpers import (
    OK_ENVELOPE,
    SAMPLE_REGISTER,
    json_loads,
    live_client,
    login,
    mock_client,
    register_agency,
)

INDIVIDUAL = {
    "firstName": "Ayesha",
    "lastName": "Karim",
    "email": "individual@example.com",
    "mobile": "+8801712345678",
    "password": "StrongPass1!",
    "termsAccepted": True,
    "termsVersion": "2026-12-30",
}


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def assert_error(res, status: int, code: str):
    assert res.status_code == status, res.text
    body = res.json()
    assert body["status"] is False
    assert body["status_code"] == status
    assert body["error_code"] == code
    assert body["request_id"] == res.headers["x-request-id"]
    return body


def test_individual_signup_verify_login_flow():
    client = mock_client()
    with client:
        res = client.post("/api/auth/register/individual", json=INDIVIDUAL)
        assert res.status_code == 200
        body = res.json()
        assert body["status"] is True
        assert body["data"] == {"email": "individual@example.com", "otpRequired": True}
        assert "otp" in body["message"].lower()

        verify = client.post(
            "/api/auth/verify-otp",
            json={"email": "individual@example.com", "otp": "1234", "purpose": "signup"},
        )
        assert verify.status_code == 200
        assert verify.json()["data"] == {
            "verified": True,
            "email": "individual@example.com",
        }

        dup = client.post("/api/auth/register/individual", json=INDIVIDUAL)
        assert_error(dup, 409, "CONFLICT")

        data = login(client, email="individual@example.com", password="StrongPass1!")
        assert data["access_token"].startswith("demo_")
        assert data["token_type"] == "bearer"
        assert data["refresh_token"].startswith("demo_refresh_")
        assert data["expires_at"].endswith("Z")
        user = data["user"]
        assert user["email"] == "individual@example.com"
        assert user["firstName"] == "Ayesha" and user["lastName"] == "Karim"
        assert user["mobile"] == "1712345678"
        assert user["accountType"] == "individual"
        assert "password" not in user and "password_hash" not in user


def test_individual_signup_validation_and_rate_limit():
    client = mock_client()
    with client:
        cases = [
            {**INDIVIDUAL, "email": "bad"},
            {**INDIVIDUAL, "password": "short"},
            {**INDIVIDUAL, "firstName": "   "},
            {**INDIVIDUAL, "lastName": ""},
            {**INDIVIDUAL, "mobile": "12345"},
            {**INDIVIDUAL, "mobile": "abcdefghij"},
            {**INDIVIDUAL, "extra": "field"},
        ]
        for payload in cases:
            res = client.post("/api/auth/register/individual", json=payload)
            assert_error(res, 422, "VALIDATION_FAILED")

    limited = mock_client(rate_limit_enabled=True)
    with limited:
        for _ in range(3):
            allowed = limited.post("/api/auth/register/individual", json=INDIVIDUAL)
            assert allowed.status_code == 200
        second = limited.post("/api/auth/register/individual", json=INDIVIDUAL)
        assert_error(second, 429, "RATE_LIMITED")
        assert second.headers.get("retry-after")
        assert second.json()["retry_after"] >= 1

    live, seen = live_client(lambda request: httpx.Response(200, json=OK_ENVELOPE))
    with live:
        res = live.post("/api/auth/register/individual", json=INDIVIDUAL)
    assert_error(res, 501, "CAPABILITY_UNAVAILABLE")
    assert not seen


def test_otp_resend_contract_validation_and_rate_limit():
    client = mock_client()
    with client:
        register = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert register.status_code == 200
        res = client.post(
            "/api/auth/otp/resend", json={"email": "agency@example.com", "purpose": "signup"}
        )
        assert res.status_code == 200
        data = res.json()["data"]
        assert set(data) == {"sentAt", "retryAfter"}
        assert data["retryAfter"] == 60
        assert data["sentAt"].endswith("Z")
        # The resent code still verifies the pending registration.
        verified = client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"}
        )
        assert verified.status_code == 200

        # Unknown addresses get the same anti-enumeration response.
        unknown = client.post("/api/auth/otp/resend", json={"email": "ghost@example.com"})
        assert unknown.status_code == 200
        assert unknown.json()["data"]["retryAfter"] == 60

        for payload in (
            {"email": "nope"},
            {"email": "agency@example.com", "purpose": "other"},
            {"email": "agency@example.com", "extra": 1},
        ):
            assert_error(
                client.post("/api/auth/otp/resend", json=payload), 422, "VALIDATION_FAILED"
            )

    limited = mock_client(rate_limit_enabled=True)
    with limited:
        for _ in range(3):
            ok = limited.post("/api/auth/otp/resend", json={"email": "agency@example.com"})
            assert ok.status_code == 200
        blocked = limited.post("/api/auth/otp/resend", json={"email": "agency@example.com"})
        assert_error(blocked, 429, "RATE_LIMITED")

    live, seen = live_client(lambda request: httpx.Response(200, json=OK_ENVELOPE))
    with live:
        res = live.post("/api/auth/otp/resend", json={"email": "agency@example.com"})
    assert_error(res, 501, "CAPABILITY_UNAVAILABLE")
    assert not seen


def test_login_two_factor_challenge_flow():
    client = mock_client(mock_login_otp=True)
    with client:
        register = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert register.status_code == 200
        client.post("/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "1234"})

        wrong = client.post(
            "/api/auth/login",
            json={"email": "agency@example.com", "password": "WrongPass1!"},
        )
        assert_error(wrong, 401, "AUTH_INVALID")

        challenge_res = client.post(
            "/api/auth/login",
            json={"email": "agency@example.com", "password": "ExamplePass1!"},
        )
        assert challenge_res.status_code == 200
        data = challenge_res.json()["data"]
        assert "access_token" not in data
        challenge = data["challenge"]
        assert set(challenge) == {"challengeId", "type", "expiresAt", "note"}
        assert challenge["challengeId"].startswith("chal_")
        assert challenge["type"] == "otp"
        assert challenge["expiresAt"].endswith("Z")
        cid = challenge["challengeId"]

        bad_otp = client.post(
            "/api/auth/login/verify-otp",
            json={"challengeId": cid, "otp": "9999"},
        )
        assert_error(bad_otp, 400, "INVALID_OTP")

        ok = client.post(
            "/api/auth/login/verify-otp",
            json={"challengeId": cid, "otp": "1234", "rememberDevice": True},
        )
        assert ok.status_code == 200
        session = ok.json()["data"]
        assert session["access_token"].startswith("demo_")
        assert session["user"]["email"] == "agency@example.com"
        assert session["refresh_token"].startswith("demo_refresh_")

        reused = client.post("/api/auth/login/verify-otp", json={"challengeId": cid, "otp": "1234"})
        assert_error(reused, 401, "AUTH_INVALID")

        unknown = client.post(
            "/api/auth/login/verify-otp", json={"challengeId": "chal_missing", "otp": "1234"}
        )
        assert_error(unknown, 401, "AUTH_INVALID")

        for payload in (
            {"challengeId": "chal_x", "otp": "12"},
            {"challengeId": "", "otp": "1234"},
            {"otp": "1234"},
        ):
            assert_error(
                client.post("/api/auth/login/verify-otp", json=payload),
                422,
                "VALIDATION_FAILED",
            )

        me = client.get("/api/auth/session", headers=bearer(session["access_token"]))
        assert me.status_code == 200
        assert me.json()["data"]["user"]["email"] == "agency@example.com"

    live, seen = live_client(lambda request: httpx.Response(200, json=OK_ENVELOPE))
    with live:
        res = live.post("/api/auth/login/verify-otp", json={"challengeId": "chal_x", "otp": "1234"})
    assert_error(res, 501, "CAPABILITY_UNAVAILABLE")
    assert not seen


def test_forgot_and_reset_password_flow():
    client = mock_client()
    with client:
        register_agency(client)
        old_session = login(client)
        old_access = old_session["access_token"]
        old_refresh = old_session["refresh_token"]

        # Unknown address is indistinguishable from a known one.
        unknown = client.post("/api/auth/forgot-password", json={"email": "ghost@example.com"})
        assert unknown.status_code == 200
        assert unknown.json()["data"] == {}
        known = client.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
        assert known.status_code == 200
        forgot_body = known.json()
        assert forgot_body["message"] == unknown.json()["message"]
        reset = forgot_body["data"]
        assert set(reset) == {"resetToken", "expiresAt"}
        assert reset["resetToken"].startswith("demo_reset_")
        token = reset["resetToken"]

        invalid = client.post(
            "/api/auth/reset-password",
            json={
                "token": "demo_reset_missing",
                "password": "NewPass123!",
                "confirmPassword": "NewPass123!",
            },
        )
        assert_error(invalid, 400, "INVALID_TOKEN")

        mismatch = client.post(
            "/api/auth/reset-password",
            json={
                "token": token,
                "password": "NewPass123!",
                "confirmPassword": "OtherPass123!",
            },
        )
        assert mismatch.status_code == 422
        assert "do not match" in mismatch.json()["message"].lower()

        for payload in (
            {"token": token, "password": "short", "confirmPassword": "short"},
            {"token": token, "password": "NewPass123!", "confirmPassword": ""},
            {"token": "", "password": "NewPass123!", "confirmPassword": "NewPass123!"},
        ):
            assert_error(
                client.post("/api/auth/reset-password", json=payload),
                422,
                "VALIDATION_FAILED",
            )

        ok = client.post(
            "/api/auth/reset-password",
            json={
                "token": token,
                "password": "NewPass123!",
                "confirmPassword": "NewPass123!",
            },
        )
        assert ok.status_code == 200
        assert ok.json()["data"] == {}
        assert "reset successful" in ok.json()["message"].lower()

        # Single use.
        reuse = client.post(
            "/api/auth/reset-password",
            json={
                "token": token,
                "password": "AnotherPass123!",
                "confirmPassword": "AnotherPass123!",
            },
        )
        assert_error(reuse, 400, "INVALID_TOKEN")

        # Existing sessions are revoked and the new password works.
        assert_error(
            client.get("/api/auth/session", headers=bearer(old_access)),
            401,
            "AUTH_REQUIRED",
        )
        assert_error(
            client.post("/api/auth/refresh", json={"refreshToken": old_refresh}),
            401,
            "AUTH_INVALID",
        )
        assert_error(
            client.post(
                "/api/auth/login",
                json={"email": "agency@example.com", "password": "ExamplePass1!"},
            ),
            401,
            "AUTH_INVALID",
        )
        assert login(client, password="NewPass123!")["access_token"].startswith("demo_")


def test_reset_token_expires():
    client = mock_client()
    with client:
        register_agency(client)
        client.app.state.mock.reset_ttl_s = 0.01
        res = client.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
        token = res.json()["data"]["resetToken"]
        time.sleep(0.05)
        expired = client.post(
            "/api/auth/reset-password",
            json={
                "token": token,
                "password": "NewPass123!",
                "confirmPassword": "NewPass123!",
            },
        )
    assert_error(expired, 400, "INVALID_TOKEN")


def test_forgot_and_reset_live_paths_and_capabilities():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=OK_ENVELOPE)

    live, seen = live_client(
        handler, flybooking_forgot_path="/forgot", flybooking_reset_path="/reset"
    )
    with live:
        forgot = live.post("/api/auth/forgot-password", json={"email": "agency@example.com"})
        assert forgot.status_code == 200
        assert forgot.json()["status"] is True
        assert str(seen[0].url) == "https://api.flybookingbd.com/v1/forgot"
        assert seen[0].content == b'{"email":"agency@example.com"}'

        mismatch = live.post(
            "/api/auth/reset-password",
            json={
                "token": "tok",
                "password": "NewPass123!",
                "confirmPassword": "Different123!",
            },
        )
        assert mismatch.status_code == 422
        assert len(seen) == 1

        reset = live.post(
            "/api/auth/reset-password",
            json={
                "token": "tok",
                "password": "NewPass123!",
                "confirmPassword": "NewPass123!",
            },
        )
        assert reset.status_code == 200
        assert str(seen[1].url) == "https://api.flybookingbd.com/v1/reset"
        assert seen[1].content == (
            b'{"token":"tok","password":"NewPass123!","confirm_password":"NewPass123!"}'
        )

    unconfigured, seen = live_client(lambda request: httpx.Response(200, json=OK_ENVELOPE))
    with unconfigured:
        res = unconfigured.post(
            "/api/auth/reset-password",
            json={
                "token": "tok",
                "password": "NewPass123!",
                "confirmPassword": "NewPass123!",
            },
        )
    assert_error(res, 501, "CAPABILITY_UNAVAILABLE")
    assert not seen


def test_session_logout_and_refresh_cycle():
    client = mock_client()
    with client:
        register_agency(client)
        first = login(client)
        access, refresh = first["access_token"], first["refresh_token"]

        me = client.get("/api/auth/session", headers=bearer(access))
        assert me.status_code == 200
        data = me.json()["data"]
        assert data["user"]["email"] == "agency@example.com"
        assert "password_hash" not in data["user"]
        assert "expiresAt" in data
        assert "issuedAt" in data
        assert data["issuedAt"].endswith("Z")
        assert data["expiresAt"].endswith("Z")
        assert data["issuedAt"] <= data["expiresAt"]

        assert_error(client.get("/api/auth/session"), 401, "AUTH_REQUIRED")
        assert_error(
            client.get("/api/auth/session", headers={"Authorization": "Basic abc"}),
            401,
            "AUTH_REQUIRED",
        )
        assert_error(
            client.get("/api/auth/session", headers={"Authorization": "Bearer "}),
            401,
            "AUTH_REQUIRED",
        )
        assert_error(
            client.get("/api/auth/session", headers=bearer("demo_bogus")),
            401,
            "AUTH_REQUIRED",
        )

        refreshed = client.post("/api/auth/refresh", json={"refreshToken": refresh})
        assert refreshed.status_code == 200
        rotated = refreshed.json()["data"]
        assert rotated["access_token"] != access
        assert rotated["refresh_token"] != refresh
        assert rotated["user"]["email"] == "agency@example.com"
        assert rotated["expires_at"].endswith("Z")

        # Rotation consumes the old refresh token.
        assert_error(
            client.post("/api/auth/refresh", json={"refreshToken": refresh}),
            401,
            "AUTH_INVALID",
        )
        assert_error(
            client.post("/api/auth/refresh", json={"refreshToken": "demo_refresh_missing"}),
            401,
            "AUTH_INVALID",
        )
        assert_error(
            client.post("/api/auth/refresh", json={"refreshToken": ""}),
            422,
            "VALIDATION_FAILED",
        )
        assert (
            client.get("/api/auth/session", headers=bearer(rotated["access_token"])).status_code
            == 200
        )

        logout = client.post("/api/auth/logout", headers=bearer(rotated["access_token"]))
        assert logout.status_code == 200
        assert logout.json()["data"] == {}
        assert "logged out" in logout.json()["message"].lower()
        assert_error(
            client.get("/api/auth/session", headers=bearer(rotated["access_token"])),
            401,
            "AUTH_REQUIRED",
        )
        assert_error(
            client.post("/api/auth/refresh", json={"refreshToken": rotated["refresh_token"]}),
            401,
            "AUTH_INVALID",
        )
        assert_error(client.post("/api/auth/logout"), 401, "AUTH_REQUIRED")

    # Logging out user A must not revoke user B's session.
    client = mock_client()
    with client:
        register_agency(client, email="a@example.com")
        register_agency(client, email="b@example.com")
        a = login(client, email="a@example.com")
        b = login(client, email="b@example.com")
        client.post("/api/auth/logout", headers=bearer(a["access_token"]))
        assert client.get("/api/auth/session", headers=bearer(b["access_token"])).status_code == 200

    live, seen = live_client(lambda request: httpx.Response(200, json=OK_ENVELOPE))
    with live:
        res = live.post("/api/auth/refresh", json={"refreshToken": "demo_refresh_x"})
    assert_error(res, 501, "CAPABILITY_UNAVAILABLE")
    assert not seen


def test_session_token_expiry():
    client = mock_client()
    with client:
        register_agency(client)
        client.app.state.mock.token_ttl_s = 0.01
        data = login(client)
        time.sleep(0.05)
        expired = client.get("/api/auth/session", headers=bearer(data["access_token"]))
    assert_error(expired, 401, "AUTH_REQUIRED")


def test_social_login_mock_and_live():
    client = mock_client()
    with client:
        google = client.post("/api/auth/social/google", json={"idToken": "demo-token"})
        assert google.status_code == 200
        google_data = google.json()["data"]
        assert google_data["access_token"].startswith("demo_")
        assert google_data["user"]["email"] == "demo.google@example.com"
        assert google_data["user"]["accountType"] == "individual"

        facebook = client.post("/api/auth/social/facebook", json={"accessToken": "demo-token"})
        assert facebook.status_code == 200
        assert facebook.json()["data"]["user"]["email"] == "demo.facebook@example.com"

        apple = client.post("/api/auth/social/apple")
        assert apple.status_code == 200
        assert apple.json()["data"]["user"]["email"] == "demo.apple@example.com"

        unsupported = client.post("/api/auth/social/twitter", json={"idToken": "x"})
        assert_error(unsupported, 404, "NOT_FOUND")

    live, seen = live_client(lambda request: httpx.Response(200, json=OK_ENVELOPE))
    with live:
        unsupported_live = live.post("/api/auth/social/twitter", json={"idToken": "x"})
        supported_live = live.post("/api/auth/social/google", json={"idToken": "x"})
    assert_error(unsupported_live, 404, "NOT_FOUND")
    assert_error(supported_live, 501, "CAPABILITY_UNAVAILABLE")
    assert not seen


def test_live_capability_unavailable_for_extended_auth():
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("upstream must not be called")

    client, seen = live_client(handler)
    with client:
        checks = [
            ("/api/auth/register/individual", INDIVIDUAL),
            ("/api/auth/otp/resend", {"email": "agency@example.com"}),
            ("/api/auth/login/verify-otp", {"challengeId": "chal_x", "otp": "1234"}),
            ("/api/auth/social/google", {"idToken": "x"}),
            ("/api/auth/refresh", {"refreshToken": "demo_refresh_x"}),
            (
                "/api/auth/reset-password",
                {
                    "token": "tok",
                    "password": "NewPass123!",
                    "confirmPassword": "NewPass123!",
                },
            ),
            ("/api/auth/login", {"email": "agency@example.com", "password": "ExamplePass1!"}),
        ]
        for path, payload in checks:
            res = client.post(path, json=payload)
            assert_error(res, 501, "CAPABILITY_UNAVAILABLE")
    assert not seen


def test_live_agency_register_paused_until_legal_pages_final():
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("upstream must not be called")

    client, seen = live_client(handler, legal_pages_final=False)
    with client:
        res = client.post("/api/auth/register", json=SAMPLE_REGISTER)
        assert res.status_code == 503
        body = res.json()
        assert body["status"] is False
        assert body["error_code"] == "REGISTRATION_LEGAL_PENDING"
        assert body["request_id"] == res.headers["x-request-id"]
        meta = client.get("/api/meta").json()["data"]
        assert meta["capabilities"]["registrationOpen"] is False
        assert meta["capabilities"]["search"] is True
        assert meta["loginAvailable"] is False
        assert meta["resetAvailable"] is False
    assert not seen

    allowed, seen = live_client(handler, legal_pages_final=True)
    with allowed:
        meta = allowed.get("/api/meta").json()["data"]
        assert meta["capabilities"]["registrationOpen"] is True
    assert not seen  # meta never calls upstream

    mock = mock_client()
    with mock:
        caps = mock.get("/api/meta").json()["data"]["capabilities"]
    assert caps["registrationOpen"] is True


def test_live_register_consent_fields_are_not_forwarded():
    upstream = {"status": True, "status_code": 200, "message": "OTP sent."}

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=upstream)

    client, seen = live_client(handler, legal_pages_final=True)
    payload = {
        **SAMPLE_REGISTER,
        "termsAccepted": True,
        "termsVersion": "2026-12-30",
    }
    with client:
        res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 200
    sent = seen[0].content.decode()
    assert "termsAccepted" not in sent and "termsVersion" not in sent
    assert json_loads(seen[0].content) == SAMPLE_REGISTER


def test_verify_otp_preserves_provider_data_and_adds_verified_fields():
    upstream = {
        "status": True,
        "status_code": 200,
        "message": "Verified",
        "data": {"accountType": "agency"},
    }

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=upstream)

    client, seen = live_client(handler)
    with client:
        res = client.post(
            "/api/auth/verify-otp",
            json={"email": "agency@example.com", "otp": "6021", "purpose": "signup"},
        )
        again = client.post(
            "/api/auth/verify-otp",
            json={"email": "agency@example.com", "otp": "6021", "purpose": "login"},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["message"] == "Verified"
    assert body["data"] == {
        "accountType": "agency",
        "verified": True,
        "email": "agency@example.com",
    }
    # The current provider contract only accepts email + otp.
    assert seen[0].content == b'{"email":"agency@example.com","otp":"6021"}'

    # Non-default purposes are accepted and safely ignored (never forwarded yet).
    assert again.status_code == 200
    assert seen[1].content == b'{"email":"agency@example.com","otp":"6021"}'


def test_verify_otp_live_error_envelope_keeps_error_code():
    upstream = {
        "status": False,
        "status_code": 400,
        "message": "Invalid OTP.",
        "error_code": "INVALID_OTP",
    }

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json=upstream)

    client, _ = live_client(handler)
    with client:
        res = client.post(
            "/api/auth/verify-otp", json={"email": "agency@example.com", "otp": "6021"}
        )
    assert res.status_code == 400
    body = res.json()
    assert body["error_code"] == "INVALID_OTP"
    assert body["request_id"] == res.headers["x-request-id"]
    assert "data" not in body
