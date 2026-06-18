#!/usr/bin/env python3
"""生成 TabBar 占位图标（81x81 PNG）。"""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "images"

GRAY = (153, 153, 153, 255)
GREEN = (7, 193, 96, 255)
WHITE = (255, 255, 255, 0)


def _chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)


def write_png(path: Path, width: int, height: int, rgba_fn) -> None:
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        for x in range(width):
            r, g, b, a = rgba_fn(x, y, width, height)
            raw.extend((r, g, b, a))

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n"
    png += _chunk(b"IHDR", ihdr)
    png += _chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += _chunk(b"IEND", b"")
    path.write_bytes(png)


def circle_icon(color, kind: str):
    def fn(x, y, w, h):
        cx, cy = w / 2, h / 2
        r_outer = w * 0.36
        r_inner = w * 0.16
        dx, dy = x + 0.5 - cx, y + 0.5 - cy
        dist = (dx * dx + dy * dy) ** 0.5
        if kind == "home":
            if dist <= r_outer:
                return color
        elif kind == "stats":
            bar_w = w * 0.12
            gap = w * 0.08
            base_y = h * 0.72
            heights = [0.28, 0.48, 0.62]
            for i, bh in enumerate(heights):
                left = w * 0.22 + i * (bar_w + gap)
                if left <= x <= left + bar_w and h * (1 - bh) <= y <= base_y:
                    return color
        return WHITE

    return fn


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    specs = [
        ("tab_home.png", GRAY, "home"),
        ("tab_home_active.png", GREEN, "home"),
        ("tab_stats.png", GRAY, "stats"),
        ("tab_stats_active.png", GREEN, "stats"),
    ]
    for name, color, kind in specs:
        path = OUT / name
        write_png(path, 81, 81, circle_icon(color, kind))
        print(f"Generated: {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
