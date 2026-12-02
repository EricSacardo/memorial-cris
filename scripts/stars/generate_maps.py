#!/usr/bin/env python3
"""Rebuild the memorial sky maps offline (Python 3.9+).

Astronomy Engine is vendored under MIT. The trimmed HYG catalogue and derived
maps are CC BY-SA 4.0. Constellation line data are from d3-celestial (BSD-3).
No decorative/random stars are added to the sky.
"""
from __future__ import annotations

import csv
import hashlib
import json
import math
import sys
from datetime import datetime, timezone
from html import escape
from pathlib import Path
from zoneinfo import ZoneInfo

import astronomy_engine as astronomy

ROOT = Path(__file__).resolve().parent
RADIUS = 420.0
CENTER = 500.0
MAGNITUDE_LIMIT = 5.5
CATALOG = ROOT / "hyg-bright-stars.csv"

MAPS = [
    {
        "id": "birth",
        "file": "sky-birth.svg",
        "title": "O céu de quando tudo começou",
        "city": "Cascavel, Paraná, Brasil",
        "latitude": -24.956,
        "longitude": -53.455,
        "local_datetime": "1988-12-18T11:00:00",
        "time_is_reference": False,
        "time_source": "Horário de nascimento informado pela família: 11h00 da manhã.",
        "explanation": "Posições das estrelas em 18/12/1988 às 11h00 locais, horário de nascimento informado pela família, com o horário de verão de 1988 (UTC−02). Era dia: este mapa mostra as posições calculadas das estrelas, não a visibilidade delas à luz do Sol.",
        "coordinates_source": "https://ungegn.un.org/dashboard/cities/details?id=866",
    },
    {
        "id": "farewell",
        "file": "sky-farewell.svg",
        "title": "O céu da sua passagem",
        "city": "Foz do Iguaçu, Paraná, Brasil",
        "latitude": -25.548,
        "longitude": -54.588,
        "local_datetime": "2026-01-19T17:45:00",
        "time_is_reference": False,
        "explanation": "Posições das estrelas em 19/01/2026 às 17h45 locais (UTC−03). O Sol ainda estava acima do horizonte: este mapa mostra as posições calculadas, não a visibilidade das estrelas à luz do dia.",
        "coordinates_source": "https://ungegn.un.org/dashboard/cities/details?id=893",
    },
]

SOURCES = [
    {"name": "HYG Database 4.1 — David Nash / Astronomy Nexus", "url": "https://github.com/astronexus/HYG-Database/blob/main/hyg/README.md", "license": "CC BY-SA 4.0"},
    {"name": "Astronomy Engine — Don Cross", "url": "https://github.com/cosinekitty/astronomy", "license": "MIT"},
    {"name": "Constellation lines — d3-celestial / Olaf Frohn", "url": "https://github.com/ofrohn/d3-celestial/blob/master/data/constellations.lines.json", "license": "BSD-3-Clause"},
    {"name": "IANA Time Zone Database — America/Sao_Paulo", "url": "https://github.com/eggert/tz/blob/main/southamerica"},
    {"name": "US Naval Observatory — sidereal time and horizon coordinates", "url": "https://aa.usno.navy.mil/faq/GAST"},
]

LABELS = {
    "Ori": "ÓRION", "Cru": "CRUZEIRO DO SUL", "Tau": "TOURO",
    "CMa": "CÃO MAIOR", "Gem": "GÊMEOS", "Leo": "LEÃO",
    "Peg": "PÉGASO", "Gru": "GRUA", "Phe": "FÊNIX", "Pav": "PAVÃO",
    "PsA": "PEIXE AUSTRAL", "Car": "CARINA", "Sco": "ESCORPIÃO",
    "Sgr": "SAGITÁRIO", "Cet": "BALEIA", "Tuc": "TUCANO",
}


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def local_time(config: dict) -> datetime:
    return datetime.fromisoformat(config["local_datetime"]).replace(tzinfo=ZoneInfo("America/Sao_Paulo"))


def star_vector(star: dict, instant: astronomy.Time) -> astronomy.Vector:
    # Catalogue positions (parsecs) and linear velocities (parsecs/year) are
    # both J2000.0; angular rotation is independent of the distance unit.
    years = instant.tt / 365.25
    return astronomy.Vector(
        float(star["x"]) + float(star["vx"]) * years,
        float(star["y"]) + float(star["vy"]) * years,
        float(star["z"]) + float(star["vz"]) * years,
        instant,
    )


def equatorial_vector(ra_degrees: float, dec_degrees: float, instant: astronomy.Time) -> astronomy.Vector:
    return astronomy.VectorFromSphere(astronomy.Spherical(dec_degrees, ra_degrees % 360.0, 1.0), instant)


def horizon(vector: astronomy.Vector, rotation: astronomy.RotationMatrix) -> astronomy.Spherical:
    return astronomy.HorizonFromVector(astronomy.RotateVector(rotation, vector), astronomy.Refraction.Airless)


def project(azimuth: float, altitude: float) -> tuple[float, float]:
    # Azimuthal equidistant projection, looking UP: N top, E (L) left.
    radius = RADIUS * (90.0 - altitude) / 90.0
    angle = math.radians(azimuth)
    return CENTER - radius * math.sin(angle), CENTER - radius * math.cos(angle)


def interpolate(a: astronomy.Vector, b: astronomy.Vector, fraction: float) -> astronomy.Vector:
    # Normalized chord interpolation traces the same great-circle arc.
    ax, ay, az = a.x, a.y, a.z
    bx, by, bz = b.x, b.y, b.z
    x, y, z = ax + (bx - ax) * fraction, ay + (by - ay) * fraction, az + (bz - az) * fraction
    scale = math.sqrt(x * x + y * y + z * z)
    return astronomy.Vector(x / scale, y / scale, z / scale, a.t)


def catalogue_subset() -> None:
    if CATALOG.exists():
        return
    full = ROOT / "hygdata_v41.csv"
    if not full.exists():
        raise SystemExit("Missing hyg-bright-stars.csv; use the supplied catalogue subset.")
    fields = ["id", "hip", "proper", "ra", "dec", "mag", "x", "y", "z", "vx", "vy", "vz", "con"]
    with full.open(encoding="utf-8", newline="") as source, CATALOG.open("w", encoding="utf-8", newline="") as target:
        writer = csv.DictWriter(target, fieldnames=fields)
        writer.writeheader()
        for row in csv.DictReader(source):
            if row["id"] != "0" and float(row["mag"]) <= MAGNITUDE_LIMIT:
                writer.writerow({key: row[key] for key in fields})


def prepare_map(config: dict) -> tuple[list[dict], dict, list, astronomy.Time, astronomy.Observer, astronomy.RotationMatrix]:
    dt = local_time(config)
    utc = dt.astimezone(timezone.utc)
    instant = astronomy.Time.Parse(utc.isoformat().replace("+00:00", "Z"))
    observer = astronomy.Observer(config["latitude"], config["longitude"], 0.0)
    rotation = astronomy.Rotation_EQJ_HOR(instant, observer)
    with CATALOG.open(encoding="utf-8", newline="") as handle:
        catalog = list(csv.DictReader(handle))
    stars = []
    for star in catalog:
        h = horizon(star_vector(star, instant), rotation)
        if h.lat >= 0.0:
            x, y = project(h.lon, h.lat)
            stars.append({**star, "altitude": h.lat, "azimuth": h.lon, "px": x, "py": y})
    sun = astronomy.Equator(astronomy.Body.Sun, instant, observer, True, True)
    sun_h = astronomy.Horizon(instant, observer, sun.ra, sun.dec, astronomy.Refraction.Airless)
    metadata = {
        **config,
        "timezone": "America/Sao_Paulo",
        "resolved_local_datetime": dt.isoformat(),
        "utc_datetime": utc.isoformat(),
        "utc_offset_hours": dt.utcoffset().total_seconds() / 3600,
        "catalog_stars": len(catalog),
        "plotted_stars": len(stars),
        "magnitude_limit": MAGNITUDE_LIMIT,
        "sun_altitude_degrees": round(sun_h.altitude, 3),
        "apparent_local_sidereal_time_hours": round((astronomy.SiderealTime(instant) + config["longitude"] / 15) % 24, 8),
        "projection": "Azimuthal equidistant, zenith at centre; north top, east left, south bottom, west right (view looking up)",
        "calculation": "HYG J2000 XYZ + linear 3D proper motion; Astronomy Engine EQJ→HOR (precession/nutation/sidereal rotation); airless geometric altitude >= 0°",
        "limitations": [
            "City reference coordinates, not a verified address or birthplace.",
            "UTC approximates UT1. No stellar annual parallax or annual aberration correction.",
            "No atmospheric refraction, terrain, clouds, extinction or light pollution.",
            "Star marker sizes are stylised from catalogue magnitudes. No planets, Moon or Sun plotted.",
            "Constellation line geometry is J2000 and rotated to the observation date; line endpoints ignore the negligible proper-motion correction.",
        ],
        "map_and_catalog_license": "CC BY-SA 4.0",
        "sources": SOURCES,
    }
    constellations = json.loads((ROOT / "constellations.lines.json").read_text(encoding="utf-8"))["features"]
    return stars, metadata, constellations, instant, observer, rotation


def render(config: dict, output: Path) -> dict:
    stars, metadata, constellations, instant, observer, rotation = prepare_map(config)
    svg = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" role="img" aria-labelledby="sky-title sky-desc">',
        f'<title id="sky-title">{escape(config["title"])} — {escape(config["city"])}</title>',
        f'<desc id="sky-desc">{escape(config["explanation"])} {len(stars)} estrelas reais do catálogo HYG; norte acima, leste à esquerda, zênite ao centro.</desc>',
        f'<metadata>{escape(json.dumps(metadata, ensure_ascii=False))}</metadata>',
        '<defs><radialGradient id="sky-background"><stop offset="0" stop-color="#122536"/><stop offset="0.75" stop-color="#0b1929"/><stop offset="1" stop-color="#08131f"/></radialGradient><clipPath id="sky-disc"><circle cx="500" cy="500" r="420"/></clipPath></defs>',
        '<circle cx="500" cy="500" r="456" fill="none" stroke="#c7ad83" stroke-opacity="0.13" stroke-width="1"/>',
        '<circle cx="500" cy="500" r="442" fill="none" stroke="#c7ad83" stroke-opacity="0.55" stroke-width="0.85"/>',
        '<circle cx="500" cy="500" r="420" fill="url(#sky-background)" stroke="#c7ad83" stroke-opacity="0.36" stroke-width="1"/>',
    ]
    # Graduations are angular markers, outside the star-bearing sky disc.
    for degree in range(0, 360, 5):
        angle = math.radians(degree)
        inner = 446 if degree % 30 == 0 else 450
        x1, y1 = CENTER - inner * math.sin(angle), CENTER - inner * math.cos(angle)
        x2, y2 = CENTER - 456 * math.sin(angle), CENTER - 456 * math.cos(angle)
        opacity = 0.7 if degree % 30 == 0 else 0.27
        svg.append(f'<path d="M{x1:.2f} {y1:.2f} L{x2:.2f} {y2:.2f}" stroke="#c7ad83" stroke-opacity="{opacity}" stroke-width="1"/>')
    svg.append('<g fill="#d7c4a4" font-family="Arial,sans-serif" font-size="16" text-anchor="middle" letter-spacing="2">')
    for text, x, y in [("N", 500, 28), ("L", 20, 506), ("S", 500, 985), ("O", 980, 506)]:
        svg.append(f'<text x="{x}" y="{y}">{text}</text>')
    svg.append('</g><g clip-path="url(#sky-disc)">')
    # A subtle altitude ring helps communicate an actual all-sky projection.
    svg.append('<circle cx="500" cy="500" r="210" fill="none" stroke="#c7ad83" stroke-opacity="0.08" stroke-width="0.6" stroke-dasharray="2 10"/>')
    labels = []
    for feature in constellations:
        if int(feature["properties"].get("rank", 3)) > 2 and feature["id"] not in LABELS:
            continue
        all_visible_points = []
        paths = []
        for line in feature["geometry"]["coordinates"]:
            current = []
            for first, second in zip(line[:-1], line[1:]):
                a, b = equatorial_vector(*first, instant), equatorial_vector(*second, instant)
                for step in range(17):
                    h = horizon(interpolate(a, b, step / 16.0), rotation)
                    if h.lat >= 0:
                        x, y = project(h.lon, h.lat)
                        current.append((x, y))
                        if step in (0, 16):
                            all_visible_points.append((x, y, h.lat))
                    elif current:
                        if len(current) > 1:
                            paths.append(current)
                        current = []
            if len(current) > 1:
                paths.append(current)
        for path in paths:
            d = "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in path)
            svg.append(f'<path d="{d}" fill="none" stroke="#c2ad86" stroke-opacity="0.31" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/>')
        if feature["id"] in LABELS and all_visible_points:
            xs, ys, alts = zip(*all_visible_points)
            if min(alts) > 12 and max(xs) - min(xs) > 35:
                x, y = sum(xs) / len(xs), sum(ys) / len(ys) + 17
                labels.append((x, y, LABELS[feature["id"]]))
    # Bright stars are drawn last, so no constellation stroke crosses their centres.
    for star in sorted(stars, key=lambda s: float(s["mag"]), reverse=True):
        mag = float(star["mag"])
        r = max(0.62, 3.65 - 0.55 * mag)
        alpha = max(0.43, min(1.0, 1.05 - mag * 0.09))
        x, y = star["px"], star["py"]
        color = "#f7e4bd" if mag < 1.6 else "#dbe9ee"
        if mag < 1.6:
            svg.append(f'<circle cx="{x:.3f}" cy="{y:.3f}" r="{r * 2.8:.2f}" fill="{color}" fill-opacity="0.035"/>')
            svg.append(f'<circle cx="{x:.3f}" cy="{y:.3f}" r="{r * 1.65:.2f}" fill="{color}" fill-opacity="0.09"/>')
        if mag < 0.5:
            span = r * 3.1
            svg.append(f'<path d="M{x - span:.2f} {y:.2f} H{x + span:.2f} M{x:.2f} {y - span:.2f} V{y + span:.2f}" stroke="{color}" stroke-opacity="0.36" stroke-width="0.75"/>')
        svg.append(f'<circle data-hyg-id="{star["id"]}" cx="{x:.3f}" cy="{y:.3f}" r="{r:.2f}" fill="{color}" fill-opacity="{alpha:.3f}"/>')
    for x, y, text in labels:
        svg.append(f'<text x="{x:.2f}" y="{y:.2f}" fill="#c7ad83" fill-opacity="0.62" font-family="Arial,sans-serif" font-size="10" text-anchor="middle" letter-spacing="2">{text}</text>')
    svg.extend(['</g>', '</svg>'])
    output.write_text("\n".join(svg) + "\n", encoding="utf-8")
    metadata["svg_sha256"] = sha256(output)
    metadata["svg_bytes"] = output.stat().st_size
    return metadata


def verify() -> dict:
    assert local_time(MAPS[0]).astimezone(timezone.utc).isoformat() == "1988-12-18T13:00:00+00:00"
    assert local_time(MAPS[1]).astimezone(timezone.utc).isoformat() == "2026-01-19T20:45:00+00:00"
    # Detect mirrored azimuths, inverted north/south, and incorrect radial scaling.
    for az, alt, expected in [(0, 0, (500, 80)), (90, 0, (80, 500)), (180, 0, (500, 920)), (270, 0, (920, 500)), (123, 90, (500, 500))]:
        actual = project(az, alt)
        assert math.dist(actual, expected) < 1e-8
    checks = []
    for config in MAPS:
        stars, metadata, _, instant, observer, rotation = prepare_map(config)
        # Cross-check the matrix path against the separately implemented
        # equatorial-of-date + Horizon route (samples span the full disc).
        delta = []
        for star in stars[::max(1, len(stars) // 24)]:
            eqj = star_vector(star, instant)
            eqd = astronomy.EquatorFromVector(astronomy.RotateVector(astronomy.Rotation_EQJ_EQD(instant), eqj))
            independent = astronomy.Horizon(instant, observer, eqd.ra, eqd.dec, astronomy.Refraction.Airless)
            delta.append(abs(independent.altitude - star["altitude"]))
            d_az = abs(independent.azimuth - star["azimuth"]) % 360
            delta.append(min(d_az, 360 - d_az))
            assert math.hypot(star["px"] - 500, star["py"] - 500) <= RADIUS + 1e-8
        assert max(delta) < 1e-6
        # Independent published USNO approximation; this catches a Julian-day
        # origin or UTC conversion error not revealed by matrix consistency.
        jd = 2451545.0 + instant.ut
        jd0 = math.floor(jd - 0.5) + 0.5
        dut = jd0 - 2451545.0
        hours = (jd - jd0) * 24.0
        centuries = (jd - 2451545.0) / 36525.0
        gmst = (6.697375 + 0.065709824279 * dut + 1.0027379 * hours + 0.0000258 * centuries ** 2) % 24.0
        days = jd - 2451545.0
        omega = math.radians(125.04 - 0.052954 * days)
        mean_sun = math.radians(280.47 + 0.98565 * days)
        obliquity = math.radians(23.4393 - 0.0000004 * days)
        equation = (-0.000319 * math.sin(omega) - 0.000024 * math.sin(2.0 * mean_sun)) * math.cos(obliquity)
        usno_gast = (gmst + equation) % 24.0
        sidereal_difference = abs(((astronomy.SiderealTime(instant) - usno_gast + 12) % 24) - 12) * 3600.0
        assert sidereal_difference < 0.2
        assert 600 < len(stars) < 3000
        # Both moments supplied by the family occurred during daylight.
        assert metadata["sun_altitude_degrees"] > 0
        checks.append({"map": config["id"], "stars_above_horizon": len(stars), "cross_check_max_error_degrees": max(delta), "usno_sidereal_difference_seconds": sidereal_difference, "sun_altitude_degrees": metadata["sun_altitude_degrees"]})
    return {"timezone_checks": "passed", "projection_orientation_checks": "passed", "horizontal_transform_checks": checks}


def main() -> None:
    catalogue_subset()
    output = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "output"
    output.mkdir(parents=True, exist_ok=True)
    metadata = [render(config, output / config["file"]) for config in MAPS]
    (output / "sky-metadata.json").write_text(json.dumps({"maps": metadata, "input_hashes": {name: sha256(ROOT / name) for name in ["astronomy_engine.py", "hyg-bright-stars.csv", "constellations.lines.json"]}}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    checks = verify()
    (output / "sky-verification.json").write_text(json.dumps(checks, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(output), "maps": [{"file": m["file"], "stars": m["plotted_stars"], "sun_altitude": m["sun_altitude_degrees"]} for m in metadata], "verification": checks}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
