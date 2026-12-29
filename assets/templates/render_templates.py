#!/usr/bin/env python3
"""Render the Midnight Imperial social templates to PNG with PIL.

Usage: python3 render_templates.py
Outputs (1080x1350 unless noted):
  when-masters-disagree.png, from-the-archives.png,
  forgotten-astrology.png, planetary-event.png,
  armillary-emblem-avatar.png (1024x1024), copied to ../../armillary-emblem.png

Sample copy below is illustrative layout copy. Replace the strings in
CONTENT with verified copy before posting — passages and quotations must
be checked against the named source (see the .html templates).
"""
import math, os, textwrap
from PIL import Image, ImageDraw, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
ASSETS = os.path.join(ROOT, "assets")

BG = (20, 13, 32)          # #140D20
BG_TOP = (30, 17, 48)      # #1E1130
GOLD = (212, 175, 103)     # #D4AF67
GOLD_LT = (234, 217, 174)  # #EAD9AE
PARCH = (232, 220, 196)    # #E8DCC4
MUTED = (194, 180, 152)
VIOLET = (48, 27, 73)      # #301B49

PIRATA = os.path.join(HERE, "fonts", "PirataOne.ttf")
SERIF = "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf"
SERIF_I = "/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf"
SANS = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
SANS_B = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
for p in (SERIF, SERIF_I, SANS, SANS_B):
    if not os.path.exists(p):
        SERIF = SERIF_I = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
        SANS = SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
        break

W, H = 1080, 1350

def font(path, size):
    return ImageFont.truetype(path, size)

def gradient(w, h):
    img = Image.new("RGB", (w, h), BG)
    px = img.load()
    for y in range(h):
        t = y / h
        r = int(BG_TOP[0] + (BG[0] - BG_TOP[0]) * min(1, t * 1.6))
        g = int(BG_TOP[1] + (BG[1] - BG_TOP[1]) * min(1, t * 1.6))
        b = int(BG_TOP[2] + (BG[2] - BG_TOP[2]) * min(1, t * 1.6))
        for x in range(0, w, 4):
            for dx in range(4):
                if x + dx < w:
                    px[x + dx, y] = (r, g, b)
    return img

def frame(d):
    d.rectangle([26, 26, W - 26, H - 26], outline=GOLD, width=3)
    d.rectangle([40, 40, W - 40, H - 40], outline=(*GOLD,), width=1)

def centered(d, y, text, fnt, fill, spacing=0):
    if spacing:
        # letter-spaced draw
        widths = [d.textlength(ch, font=fnt) + spacing for ch in text]
        total = sum(widths) - spacing
        x = (W - total) / 2
        for ch, wch in zip(text, widths):
            d.text((x, y), ch, font=fnt, fill=fill)
            x += wch
        return y + fnt.size + 10
    tw = d.textlength(text, font=fnt)
    d.text(((W - tw) / 2, y), text, font=fnt, fill=fill)
    return y + fnt.size + 10

def wrapped(d, cx_y, text, fnt, fill, width_chars, line_gap=12, align="center"):
    y = cx_y
    for para in text.split("\n"):
        for line in textwrap.wrap(para, width=width_chars):
            tw = d.textlength(line, font=fnt)
            x = (W - tw) / 2 if align == "center" else 96
            d.text((x, y), line, font=fnt, fill=fill)
            y += fnt.size + line_gap
        y += 6
    return y

def rule(d, y):
    for i, wdt in enumerate(range(180, 0, -4)):
        alpha = 1 - i / 45
        col = tuple(int(GOLD[c] * (0.35 + 0.65 * alpha)) + int(BG[c] * (1 - (0.35 + 0.65 * alpha))) for c in range(3))
        d.line([(W / 2 - 90 + i * 2, y), (W / 2 - 90 + i * 2 + 2, y)], fill=col, width=2)
        d.line([(W / 2 + 90 - i * 2, y), (W / 2 + 90 - i * 2 + 2, y)], fill=col, width=2)
    return y + 30

def emblem(size=104):
    s = size * 4
    layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx = cy = s / 2
    r = s * 0.34
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(*GOLD, 255), width=s // 42)
    for ang in (0, 60, 120):
        ell = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        ed = ImageDraw.Draw(ell)
        ed.ellipse([cx - r * 1.3, cy - r * 0.47, cx + r * 1.3, cy + r * 0.47], outline=(*GOLD, 255), width=s // 42)
        layer.alpha_composite(ell.rotate(ang, center=(cx, cy), resample=Image.BICUBIC))
    d = ImageDraw.Draw(layer)
    rd = s * 0.020
    d.ellipse([cx - rd, cy - rd, cx + rd, cy + rd], fill=(*GOLD, 255))
    return layer.resize((size, size), Image.LANCZOS)

def base(eyebrow_text, title, title_size=88):
    img = gradient(W, H)
    d = ImageDraw.Draw(img)
    frame(d)
    img.paste(emblem(104), ((W - 104) // 2, 72), emblem(104))
    d = ImageDraw.Draw(img)
    y = centered(d, 196, eyebrow_text.upper(), font(SANS_B, 25), GOLD, spacing=8)
    # Pirata title, shrink to fit one/two lines
    size = title_size
    while size > 40 and d.textlength(title, font=font(PIRATA, size)) > W - 170:
        size -= 6
    y = centered(d, y + 12, title, font(PIRATA, size), GOLD_LT)
    y = rule(d, y + 18)
    centered(d, H - 108, "FATE DAILY · FATEDAILY.APP", font(SANS_B, 23), GOLD, spacing=6)
    return img, d, y

def cover(path, box):
    im = Image.open(path).convert("RGB")
    return ImageOps.fit(im, box, Image.LANCZOS)

def portrait(path, w=168, h=212):
    im = Image.open(path).convert("RGB")
    im = ImageOps.fit(im, (w * 3, h * 3), Image.LANCZOS, centering=(0.5, 0.18))
    im = im.resize((w, h), Image.LANCZOS)
    mask = Image.new("L", (w, h), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, w, h], radius=w // 2, fill=255)
    # arch top, square bottom: overlay square on lower half
    md.rectangle([0, h // 2, w, h], fill=255)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out

CONTENT = {
    "disagree": dict(
        placement="Saturn in the Tenth",
        a=("Vettius Valens", "Source · Anthology, Book IV",
           "Saturn activated by profection brings the reckoning of the house it occupies: delay, then the harvest of what was actually built."),
        b=("William Lilly", "Source · Christian Astrology, 1647",
           "Saturn dignified is a strict but honest significator: slow preferment, earned by labour, and lasting once it comes."),
        prompt="Your Saturn sign and house — the Council reads them differently."),
    "archives": dict(
        headline="The Tetrabiblos",
        caption="Tetrabiblos · Book I · Founding text of Western astrology",
        passage="Ptolemy opens not with predictions but with physics: the heavens act on the sublunary world through heat, moisture, dryness and cold — temperament before fate.",
        attribution="Source · Ptolemy · Tetrabiblos, Book I",
        explanation="Interpretation starts from what a configuration is made of — not from what it might mean for you."),
    "forgotten": dict(
        technique="Annual Profections",
        caption="The year is ruled, in turn, by the lord of one house — counted from the Ascendant.",
        what="Each birthday advances the profected Ascendant one whole sign. The house it lands in names the year's theatre; its ruler is the lord of the year.",
        attribution="Source · Valens · Anthology, Book IV",
        used="Turning 34? The eleventh house is profected — friendships and hopes take the year; its lord's condition tells how they fare."),
    "event": dict(
        event="Full Moon in Cancer",
        date="Date · degree · computed, never guessed",
        caption="The Moon in her own domicile, opposite the Capricorn Sun.",
        reading="By the traditional method the Moon rules the event from her own house: what is full here is home, hunger, and who is missing from the table.",
        prompt="Cancer rules which house in your chart? That is where it lands."),
}

def render_disagree():
    c = CONTENT["disagree"]
    img, d, y = base("When the Masters Disagree", c["placement"])
    rows = [(os.path.join(ROOT, "valens-engraving.jpg"), c["a"]),
            (os.path.join(ROOT, "lilly-engraving.jpg"), c["b"])]
    for i, (img_path, (name, source, reading)) in enumerate(rows):
        if i == 1:
            d.ellipse([W / 2 - 42, y - 6, W / 2 + 42, y + 78], fill=GOLD)
            tw = d.textlength("vs", font=font(PIRATA, 42))
            d.text((W / 2 - tw / 2, y + 8), "vs", font=font(PIRATA, 42), fill=BG)
            y += 96
            d.line([(96, y - 12), (W - 96, y - 12)], fill=(*GOLD,), width=1)
        p = portrait(img_path)
        img.paste(p, (96, y), p)
        d = ImageDraw.Draw(img)
        d.arc([96, y, 96 + 168, y + 168], start=180, end=360, fill=GOLD, width=2)
        d.line([(96, y + 84), (96, y + 212)], fill=GOLD, width=2)
        d.line([(96 + 168, y + 84), (96 + 168, y + 212)], fill=GOLD, width=2)
        d.line([(96, y + 212), (96 + 168, y + 212)], fill=GOLD, width=2)
        tx = 300
        d.text((tx, y), name, font=font(PIRATA, 50), fill=GOLD_LT)
        d.text((tx, y + 66), source.upper(), font=font(SANS_B, 20), fill=GOLD)
        yy = y + 104
        for line in textwrap.wrap(reading, width=42):
            d.text((tx, yy), line, font=font(SERIF, 29), fill=PARCH)
            yy += 40
        y = max(y + 248, yy + 24)
    wrapped(d, y + 16, c["prompt"], font(SERIF_I, 30), MUTED, 46)
    img.save(os.path.join(HERE, "when-masters-disagree.png"))

def render_archives():
    c = CONTENT["archives"]
    img, d, y = base("From the Archives", c["headline"])
    photo = cover(os.path.join(ASSETS, "tetrabiblos-manuscript.jpg"), (888, 400))
    img.paste(photo, (96, y))
    d = ImageDraw.Draw(img)
    d.rectangle([96, y, 96 + 888, y + 400], outline=GOLD, width=2)
    y += 422
    centered(d, y, c["caption"].upper(), font(SANS_B, 20), MUTED, spacing=2)
    y += 62
    y = wrapped(d, y, c["passage"], font(SERIF_I, 34), PARCH, 44)
    centered(d, y + 8, c["attribution"].upper(), font(SANS_B, 21), GOLD, spacing=2)
    wrapped(d, y + 62, c["explanation"], font(SERIF, 29), PARCH, 50)
    img.save(os.path.join(HERE, "from-the-archives.png"))

def render_forgotten():
    c = CONTENT["forgotten"]
    img, d, y = base("Forgotten Astrology", c["technique"])
    photo = cover(os.path.join(ASSETS, "forgotten-astrology-saturn.jpg"), (888, 400))
    img.paste(photo, (96, y))
    d = ImageDraw.Draw(img)
    d.rectangle([96, y, 96 + 888, y + 400], outline=GOLD, width=2)
    y += 424
    centered(d, y, c["caption"], font(SERIF_I, 27), MUTED, spacing=0)
    y += 74
    y = wrapped(d, y, c["what"], font(SERIF, 31), PARCH, 48)
    centered(d, y + 6, c["attribution"].upper(), font(SANS_B, 21), GOLD, spacing=2)
    wrapped(d, y + 58, c["used"], font(SERIF, 29), PARCH, 50)
    img.save(os.path.join(HERE, "forgotten-astrology.png"))

def render_event():
    c = CONTENT["event"]
    img, d, y = base("Planetary Event", c["event"])
    centered(d, y - 6, c["date"].upper(), font(SANS_B, 24), GOLD, spacing=4)
    y += 52
    photo = cover(os.path.join(ASSETS, "zodiac-wheel-manuscript.jpg"), (888, 400))
    img.paste(photo, (96, y))
    d = ImageDraw.Draw(img)
    d.rectangle([96, y, 96 + 888, y + 400], outline=GOLD, width=2)
    y += 424
    centered(d, y, c["caption"], font(SERIF_I, 27), MUTED, spacing=0)
    y += 78
    y = wrapped(d, y, c["reading"], font(SERIF, 33), PARCH, 44)
    wrapped(d, y + 20, c["prompt"], font(SERIF_I, 30), MUTED, 46)
    img.save(os.path.join(HERE, "planetary-event.png"))

def render_avatar():
    s = 1024
    img = gradient(s, s)
    d = ImageDraw.Draw(img)
    cx = cy = s / 2
    d.ellipse([28, 28, s - 28, s - 28], outline=GOLD, width=5)
    d.ellipse([52, 52, s - 52, s - 52], outline=GOLD, width=2)
    for i in range(72):
        a = math.radians(i * 5)
        r1, r2 = s * 0.415, s * 0.44 if i % 6 == 0 else s * 0.43
        d.line([(cx + r1 * math.cos(a), cy + r1 * math.sin(a)),
                (cx + r2 * math.cos(a), cy + r2 * math.sin(a))], fill=GOLD, width=3)
    em = emblem(int(s * 0.62))
    img.paste(em, ((s - em.width) // 2, (s - em.height) // 2), em)
    out = os.path.join(HERE, "armillary-emblem-avatar.png")
    img.save(out)
    img.save(os.path.join(ASSETS, "armillary-emblem.png"))
    print("avatar ->", out)

if __name__ == "__main__":
    render_disagree()
    render_archives()
    render_forgotten()
    render_event()
    render_avatar()
    print("templates rendered in", HERE)
