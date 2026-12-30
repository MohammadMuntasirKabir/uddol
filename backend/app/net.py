"""Client IP resolution and trusted-proxy parsing.

Trust model: ``X-Forwarded-For`` is only consulted when the direct TCP peer is
listed in ``trusted_proxies``. The right-most header entry is used because it
is the address appended by the trusted proxy closest to us; entries further
left are client-controlled and can be spoofed. If the peer is untrusted, the
header is ignored entirely and the peer address is used.

IPs are normalised before they are used as rate-limit keys: IPv4-mapped IPv6
addresses collapse to their IPv4 form, and native IPv6 addresses are grouped by
/64 so a single client cannot rotate privacy addresses to bypass limits.
"""

from __future__ import annotations

import ipaddress
from collections.abc import Mapping

IPNetwork = ipaddress.IPv4Network | ipaddress.IPv6Network


def parse_trusted_proxies(raw: str) -> tuple[IPNetwork, ...]:
    """Parse a comma-separated list of proxy IPs/CIDRs.

    Blank entries are ignored so the default empty setting trusts no proxies.
    Raises:
        ValueError: if any non-empty token is not a valid IP address or CIDR.
    """
    networks: list[IPNetwork] = []
    for part in raw.split(","):
        token = part.strip()
        if not token:
            continue
        try:
            networks.append(ipaddress.ip_network(token, strict=False))
        except ValueError as exc:
            raise ValueError(f"trusted_proxies entry is not an IP or CIDR: {token}") from exc
    return tuple(networks)


def _normalise_ip(host: str) -> str:
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return host
    if isinstance(address, ipaddress.IPv6Address):
        if address.ipv4_mapped is not None:
            return str(address.ipv4_mapped)
        return str(ipaddress.ip_network(f"{address}/64", strict=False).network_address)
    return str(address)


def _forwarded_for(headers: Mapping[str, str]) -> str:
    """Return the X-Forwarded-For value from case-insensitive or plain mappings."""
    value = headers.get("x-forwarded-for")
    if value:
        return value
    for name, candidate in headers.items():
        if name.lower() == "x-forwarded-for" and candidate:
            return candidate
    return ""


def resolve_client_ip(
    client: tuple[str, int] | None,
    headers: Mapping[str, str],
    trusted: tuple[IPNetwork, ...],
) -> str:
    """Resolve the rate-limit key for the client, honouring trusted proxies only.

    Falls back to the direct peer (or ``"unknown"`` when the ASGI server gives no
    client) whenever the peer is untrusted, the header is absent, or the header
    value is not a valid IP.
    """
    peer = client[0] if client else "unknown"
    if not trusted:
        return _normalise_ip(peer)
    try:
        peer_address = ipaddress.ip_address(peer)
    except ValueError:
        return _normalise_ip(peer)
    if isinstance(peer_address, ipaddress.IPv6Address) and peer_address.ipv4_mapped is not None:
        peer_address = peer_address.ipv4_mapped
    if not any(peer_address in network for network in trusted):
        return _normalise_ip(peer)
    parts = [part.strip() for part in _forwarded_for(headers).split(",") if part.strip()]
    if not parts:
        return _normalise_ip(peer)
    candidate = parts[-1]
    try:
        ipaddress.ip_address(candidate)
    except ValueError:
        return _normalise_ip(peer)
    return _normalise_ip(candidate)
