from __future__ import annotations

import asyncio
import time

from app.guard import AttemptGuard, SingleFlight, email_key


def test_email_key_is_case_insensitive_and_stable():
    assert email_key("Agency@Example.com") == email_key(" agency@example.com ")
    assert email_key("a@example.com") != email_key("b@example.com")


def test_cumulative_attempts_survive_resend():
    guard = AttemptGuard(max_attempts=2, ttl_s=900)
    guard.note_otp_sent("agency@example.com")
    assert guard.register_attempt("agency@example.com") == 1
    guard.note_otp_sent("agency@example.com")
    assert guard.register_attempt("agency@example.com") == 2
    allowed, retry_after = guard.check_allowed("agency@example.com")
    assert allowed is False
    assert retry_after >= 1


def test_attempts_are_counted_without_pending_record():
    guard = AttemptGuard(max_attempts=1, ttl_s=900)
    allowed, _ = guard.check_allowed("ghost@example.com")
    assert allowed is True
    assert guard.register_attempt("ghost@example.com") == 1
    allowed, retry_after = guard.check_allowed("ghost@example.com")
    assert allowed is False and retry_after >= 1


def test_clear_resets_attempts():
    guard = AttemptGuard(max_attempts=2, ttl_s=900)
    guard.register_attempt("agency@example.com")
    guard.register_attempt("agency@example.com")
    assert guard.check_allowed("agency@example.com")[0] is False
    guard.clear("agency@example.com")
    assert guard.check_allowed("agency@example.com")[0] is True
    assert guard.entry_count == 0


def test_attempt_guard_expires_records():
    guard = AttemptGuard(max_attempts=1, ttl_s=0.05)
    assert guard.register_attempt("agency@example.com") == 1
    assert guard.check_allowed("agency@example.com")[0] is False
    time.sleep(0.06)
    assert guard.check_allowed("agency@example.com")[0] is True
    assert guard.entry_count == 0


def test_attempt_guard_sweep_and_max_entries():
    guard = AttemptGuard(max_attempts=5, ttl_s=0.05, max_entries=3)
    for index in range(6):
        guard.register_attempt(f"user{index}@example.com")
    assert guard.entry_count <= 3
    time.sleep(0.06)
    removed = guard.sweep()
    assert removed >= 1
    assert guard.entry_count == 0


def test_lock_is_released_and_removed():
    guard = AttemptGuard()

    async def run():
        async with guard.lock("agency@example.com"):
            assert guard.lock_count == 1
        assert guard.lock_count == 0

    asyncio.run(run())


def test_single_flight_coalesces_same_key_and_separates_keys():
    flight = SingleFlight()
    calls: list[str] = []

    async def factory(name: str) -> str:
        calls.append(name)
        await asyncio.sleep(0.02)
        return name.upper()

    async def run():
        first, second = await asyncio.gather(
            flight.run("same", lambda: factory("same")),
            flight.run("same", lambda: factory("same")),
        )
        assert first == second == "SAME"
        assert calls == ["same"]
        assert flight.inflight_count == 0
        other = await flight.run("other", lambda: factory("other"))
        assert other == "OTHER"
        assert calls == ["same", "other"]

    asyncio.run(run())
