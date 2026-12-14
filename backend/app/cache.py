import hashlib
import json
import time
from threading import Lock
from typing import Any

from fastapi import Request, Response

_lock = Lock()
_cache: dict[str, tuple[float, Any]] = {}


def get_cached(key: str) -> Any | None:
    """Return cached value if present and not expired."""
    with _lock:
        entry = _cache.get(key)
        if not entry:
            return None
        expires_at, data = entry
        if time.monotonic() > expires_at:
            del _cache[key]
            return None
        return data


def set_cached(key: str, data: Any, ttl_seconds: int = 120) -> None:
    """Store a JSON-serializable payload in the in-memory cache."""
    with _lock:
        _cache[key] = (time.monotonic() + ttl_seconds, data)


def invalidate_prefix(prefix: str) -> None:
    """Remove all cache entries matching a key prefix."""
    with _lock:
        keys = [k for k in _cache if k.startswith(prefix)]
        for k in keys:
            del _cache[k]


def patch_book_in_cache(book_dict: dict[str, Any]) -> None:
    """Update or prepend a book inside all cached /books responses without wiping cache."""
    with _lock:
        for key, (expires_at, data) in list(_cache.items()):
            if not key.startswith("books:"):
                continue
            items = data.get("items")
            if not isinstance(items, list):
                continue
            idx = next((i for i, b in enumerate(items) if b.get("id") == book_dict.get("id")), None)
            if idx is not None:
                items[idx] = book_dict
            elif key == "books:default":
                items.insert(0, book_dict)
                data["total"] = int(data.get("total", len(items))) + 1
            _cache[key] = (expires_at, data)


def patch_book_stock_in_cache(book_id: int, stok_tersedia: int, stok_total: int) -> None:
    """Update only stok_tersedia and stok_total for a book across cached /books lists."""
    with _lock:
        for key, (expires_at, data) in list(_cache.items()):
            if not key.startswith("books:"):
                continue
            items = data.get("items")
            if not isinstance(items, list):
                continue
            for item in items:
                if item.get("id") == book_id:
                    item["stok_tersedia"] = stok_tersedia
                    item["stok_total"] = stok_total
            _cache[key] = (expires_at, data)


def remove_book_from_cache(book_id: int) -> None:
    """Remove a deleted book from all cached /books responses."""
    with _lock:
        for key, (expires_at, data) in list(_cache.items()):
            if not key.startswith("books:"):
                continue
            items = data.get("items")
            if not isinstance(items, list):
                continue
            next_items = [b for b in items if b.get("id") != book_id]
            if len(next_items) != len(items):
                data["items"] = next_items
                data["total"] = max(0, int(data.get("total", len(items))) - 1)
                _cache[key] = (expires_at, data)


def patch_stats_delta(
    total_exemplars_delta: int = 0,
    available_titles_delta: int = 0,
    available_exemplars_delta: int = 0,
    active_members_delta: int = 0,
) -> None:
    """Adjust cached /public/stats counters in place by exact deltas."""
    with _lock:
        entry = _cache.get("public:stats")
        if not entry:
            return
        expires_at, stats = entry
        stats["total_exemplars"] = max(0, stats["total_exemplars"] + total_exemplars_delta)
        stats["available_titles"] = max(0, stats["available_titles"] + available_titles_delta)
        stats["available_exemplars"] = max(
            0, stats["available_exemplars"] + available_exemplars_delta
        )
        stats["active_members"] = max(0, stats["active_members"] + active_members_delta)
        _cache["public:stats"] = (expires_at, stats)


def build_etag(payload: Any) -> str:
    """Generate a deterministic strong ETag from a JSON-serializable payload."""
    raw = json.dumps(payload, sort_keys=True, default=str).encode("utf-8")
    return f'"{hashlib.sha256(raw).hexdigest()[:24]}"'


def apply_cache_headers(request: Request, response: Response, payload: Any) -> bool:
    """Attach ETag and Cache-Control headers; return True if client sent matching If-None-Match."""
    etag = build_etag(payload)
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=120"
    if_none_match = request.headers.get("if-none-match")
    return if_none_match == etag
