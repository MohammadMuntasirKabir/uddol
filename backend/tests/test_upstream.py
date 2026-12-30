from __future__ import annotations

import httpx
import pytest

from app.upstream import normalise_response


def envelope(status: bool, code: int = 200, message: str = "m") -> dict:
    return {"status": status, "status_code": code, "message": message}


def test_2xx_envelope_passthrough():
    code, body = normalise_response(httpx.Response(200, json=envelope(True)))
    assert code == 200 and body == envelope(True)
    code, body = normalise_response(httpx.Response(201, json=envelope(True, 201)))
    assert code == 201 and body["status"] is True
    code, body = normalise_response(httpx.Response(200, json=envelope(False, 4, "bad")))
    assert code == 200 and body == envelope(False, 4, "bad")


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(200, text="<html>maintenance</html>", headers={"content-type": "text/html"}),
        httpx.Response(200, json=[1, 2, 3]),
        httpx.Response(200, json={"message": "hello"}),
        httpx.Response(200, json={"status": "true", "message": "wrong type"}),
        httpx.Response(204),
        httpx.Response(200),
    ],
)
def test_2xx_non_envelopes_map_to_502(response):
    code, body = normalise_response(response)
    assert code == 502
    assert body["status"] is False and body["status_code"] == 502
    assert "unexpected response" in body["message"].lower()


@pytest.mark.parametrize("status", [301, 302, 303, 307, 308])
def test_redirects_map_to_502_without_location(status):
    response = httpx.Response(
        status,
        json=envelope(True),
        headers={"Location": "https://evil.example/next"},
    )
    code, body = normalise_response(response)
    assert code == 502
    assert body["status"] is False and body["status_code"] == 502
    assert "location" not in {key.lower() for key in body}


def test_error_envelope_passthrough_when_status_false():
    upstream = envelope(False, 422, "Email already exists.")
    code, body = normalise_response(httpx.Response(422, json=upstream))
    assert code == 422 and body == upstream
    upstream_500 = envelope(False, 500, "Provider error")
    code, body = normalise_response(httpx.Response(500, json=upstream_500))
    assert code == 500 and body == upstream_500


@pytest.mark.parametrize("status", [400, 404, 500])
def test_error_with_status_true_is_not_success(status):
    code, body = normalise_response(httpx.Response(status, json=envelope(True)))
    assert code == 502
    assert body["status"] is False and body["status_code"] == 502


def test_error_dict_without_envelope_keeps_message():
    code, body = normalise_response(httpx.Response(404, json={"message": "Not here"}))
    assert code == 404
    assert body["status"] is False and body["status_code"] == 404
    assert body["message"] == "Not here"


def test_non_json_error_maps_to_envelope_with_same_http_status():
    code, body = normalise_response(
        httpx.Response(500, text="<html>oops</html>", headers={"content-type": "text/html"})
    )
    assert code == 500
    assert body["status"] is False and body["status_code"] == 500
    assert "unexpected response" in body["message"].lower()


def test_4xx_non_json_non_dict_maps_to_envelope():
    code, body = normalise_response(httpx.Response(400, json=["bad"]))
    assert code == 400
    assert body["status"] is False and body["status_code"] == 400
