from __future__ import annotations

import ipaddress
from collections.abc import Mapping

IPNetwork = ipaddress.IPv4Network | ipaddress.IPv6Network


def parse_trusted_proxies(raw: str) -> tuple[IPNetwork, ...]:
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
        return str(ipaddress.ip_network(f"{address}/64", strict=False).network_address)
    return str(address)


def resolve_client_ip(
    client: tuple[str, int] | None,
    headers: Mapping[str, str],
    trusted: tuple[IPNetwork, ...],
) -> str:
    peer = client[0] if client else "unknown"
    if not trusted:
        return _normalise_ip(peer)
    try:
        peer_address = ipaddress.ip_address(peer)
    except ValueError:
        return _normalise_ip(peer)
    if not any(peer_address in network for network in trusted):
        return _normalise_ip(peer)
    forwarded = headers.get("x-forwarded-for", "")
    parts = [part.strip() for part in forwarded.split(",") if part.strip()]
    if not parts:
        return _normalise_ip(peer)
    candidate = parts[-1]
    try:
        ipaddress.ip_address(candidate)
    except ValueError:
        return _normalise_ip(peer)
    return _normalise_ip(candidate)
