# -*- coding: utf-8 -*-
"""
Moody 图标生成器（仅使用 Python 标准库，无需 Pillow）

生成：
  assets/icon.ico   多尺寸 Windows 图标（安装程序 / 应用窗口 / 快捷方式）
  assets/icon.png   256x256 主图标
  assets/tray.png   32x32 系统托盘图标

运行： python scripts/make_icons.py
视觉：淡蓝 #D7EBFA -> 淡粉 #FCE4EF 柔和渐变圆角底 + 白色小爱心
"""
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")

BLUE = (0xD7, 0xEB, 0xFA)
PINK = (0xFC, 0xE4, 0xEF)
HEART_EDGE = (0xF6, 0xB7, 0xCF)
SS = 3  # 超采样倍数


def lerp(a, b, t):
    return a + (b - a) * t


def mix(c1, c2, t):
    return tuple(lerp(c1[i], c2[i], t) for i in range(3))


def rounded_rect(u, v, radius):
    """圆角矩形内外判定（u,v 归一化到 0..1）"""
    x = min(u, 1.0 - u)
    y = min(v, 1.0 - v)
    if x >= radius and y >= radius:
        return True
    if x < radius and y < radius:
        return (x - radius) ** 2 + (y - radius) ** 2 <= radius ** 2
    return True


def heart_value(u, v):
    """经典心形隐函数，<0 为内部"""
    s = 0.30
    x = (u - 0.5) / s
    y = (0.53 - v) / s
    q = x * x + y * y - 1
    return q * q * q - x * x * y * y * y


def sample(u, v):
    """返回 (r,g,b,a)"""
    if not rounded_rect(u, v, 0.23):
        return (0, 0, 0, 0)

    # 对角柔和渐变
    t = min(1.0, max(0.0, (u * 0.55 + v * 0.45)))
    col = mix(BLUE, PINK, t)
    # 左上角柔光
    glow = max(0.0, 1.0 - ((u - 0.24) ** 2 + (v - 0.18) ** 2) / 0.34)
    col = mix(col, (255, 255, 255), 0.20 * glow)
    # 右下角淡粉晕
    blush = max(0.0, 1.0 - ((u - 0.82) ** 2 + (v - 0.86) ** 2) / 0.22)
    col = mix(col, (255, 240, 246), 0.18 * blush)

    hv = heart_value(u, v)
    if hv <= 0:
        # 白色爱心，靠近底部略带粉调
        shading = min(1.0, max(0.0, (v - 0.52) / 0.34))
        col = mix((255, 255, 255), (255, 246, 250), 0.45 * shading)
    elif hv < 0.055:
        # 极淡的粉色描边，让小尺寸下轮廓更清楚
        k = 1.0 - hv / 0.055
        col = mix(col, HEART_EDGE, 0.55 * k)

    return (int(round(col[0])), int(round(col[1])), int(round(col[2])), 255)


def render(size):
    n = size * SS
    rows = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            acc = [0, 0, 0, 0]
            for dy in range(SS):
                for dx in range(SS):
                    px = n and (x * SS + dx + 0.5) / n
                    py = (y * SS + dy + 0.5) / n
                    c = sample(px, py)
                    for i in range(4):
                        acc[i] += c[i]
            k = SS * SS
            row += bytes(int(round(acc[i] / k)) for i in range(4))
        rows.append(bytes(row))
    return png(size, size, b"".join(b"\x00" + r for r in rows))


def png(width, height, raw):
    def chunk(typ, data):
        return (struct.pack(">I", len(data)) + typ + data
                + struct.pack(">I", zlib.crc32(typ + data) & 0xFFFFFFFF))

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))


def ico(images):
    """images: [(size, png_bytes)]，PNG 压缩的 ICO 条目（Vista+ / Win10+ 支持）"""
    count = len(images)
    header = struct.pack("<HHH", 0, 1, count)
    offset = 6 + 16 * count
    entries, blobs = b"", b""
    for size, data in images:
        w = 0 if size >= 256 else size
        h = 0 if size >= 256 else size
        entries += struct.pack("<BBBBHHII", w, h, 0, 0, 1, 32, len(data), offset)
        blobs += data
        offset += len(data)
    return header + entries + blobs


def main():
    os.makedirs(ASSETS, exist_ok=True)
    sizes = [16, 24, 32, 48, 64, 128, 256]
    images = []
    for s in sizes:
        data = render(s)
        images.append((s, data))
        print("  rendered %dx%d" % (s, s))
    with open(os.path.join(ASSETS, "icon.ico"), "wb") as f:
        f.write(ico(images))
    with open(os.path.join(ASSETS, "icon.png"), "wb") as f:
        f.write(images[-1][1])
    with open(os.path.join(ASSETS, "tray.png"), "wb") as f:
        f.write(dict(images)[32])
    print("图标已生成到", ASSETS)


if __name__ == "__main__":
    main()
