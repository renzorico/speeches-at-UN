"""Build web/public/data/world.json: the polar world map, and the main topic of every country every year.

The map is seen from above the North Pole, like the one on the UN flag.

Needs web/public/data/ (see export_web_data.py) and the Natural Earth countries as GeoJSON (public domain):
    python scripts/build_world_data.py path/to/ne_countries.geojson
"""
from __future__ import annotations

import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "web" / "public" / "data"
# Every country talks about the UN itself every year, so this topic would hide all the others.
UN_ITSELF = "multilateralism_un_reform"
TOPIC_CODES = "abcdefghijklmn"
SILENT = "."
MAP_RADIUS = 1000
SOUTH_EDGE = -60
BEND_DEGREES = 3
DETAIL = 5
SMALLEST_LAND = 12
UNMAPPED = {"Antarctica", "Fr. S. Antarctic Lands", "Heard I. and McDonald Is.", "S. Geo. and the Is."}
SOVIET_END = 1991
SOVIET = {
    "Armenia", "Azerbaijan", "Estonia", "Georgia", "Kazakhstan", "Kyrgyzstan", "Latvia", "Lithuania",
    "Moldova", "Tajikistan", "Turkmenistan", "Uzbekistan",
}  # fmt: skip
# Natural Earth's name to the speeches' name, where they differ.
UN_NAMES = {
    "Antigua and Barb.": "Antigua and Barbuda",
    "Bosnia and Herz.": "Bosnia and Herzegovina",
    "Brunei": "Brunei Darussalam",
    "Cabo Verde": "Cape Verde",
    "Central African Rep.": "Central African Republic",
    # The speeches list both Congos under almost the same name; the ISO one is Kinshasa.
    "Dem. Rep. Congo": "Congo, the Democratic Republic of the",
    "Congo": "Democratic Republic of Congo",
    "Czechia": "Czech Republic",
    "Dominican Rep.": "Dominican Republic",
    "Eq. Guinea": "Equatorial Guinea",
    "Vatican": "Holy See (Vatican City State)",
    "Iran": "Iran, Islamic Republic of",
    "North Korea": "Korea, Democratic People's Republic of",
    "South Korea": "Korea, Republic of",
    "Laos": "Lao People's Democratic Republic",
    "North Macedonia": "Macedonia, the former Yugoslav Republic of",
    "Marshall Is.": "Marshall Islands",
    "Micronesia": "Micronesia, Federated States of",
    "Moldova": "Moldova, Republic of",
    "Palestine": "Palestine, State of",
    "St. Kitts and Nevis": "Saint Kitts and Nevis",
    "St. Vin. and Gren.": "Saint Vincent and the Grenadines",
    "São Tomé and Principe": "Sao Tome and Principe",
    "Solomon Is.": "Solomon Islands",
    "S. Sudan": "South Sudan",
    "eSwatini": "Swaziland",
    "Syria": "Syrian Arab Republic",
    "Tanzania": "Tanzania, United Republic of",
    "South Africa": "Union of South Africa",
    "Vietnam": "Viet Nam",
    "Greenland": "Denmark",
}
SHORT_NAMES = {
    "Antigua and Barb.": "Antigua and Barbuda",
    "Bosnia and Herz.": "Bosnia and Herzegovina",
    "Central African Rep.": "Central African Republic",
    "Dem. Rep. Congo": "DR Congo",
    "Dominican Rep.": "Dominican Republic",
    "Eq. Guinea": "Equatorial Guinea",
    "Marshall Is.": "Marshall Islands",
    "Solomon Is.": "Solomon Islands",
    "St. Vin. and Gren.": "St. Vincent and the Grenadines",
    "S. Sudan": "South Sudan",
    "eSwatini": "Eswatini",
    "Greenland": "Denmark (Greenland)",
}
# Mentioned in the speeches, but never a speaker, so without an ISO code in meta.json.
EXTRA_ISO = {"Taiwan": "TWN", "Kosovo": "XKX", "W. Sahara": "ESH", "Puerto Rico": "PRI", "Greenland": "GRL"}
# Who spoke for a country's land before it had its own seat.
PREDECESSORS = {
    "Czechia": ["Czechoslovakia"],
    "Slovakia": ["Czechoslovakia"],
    **{
        name: ["Yugoslavia"]
        for name in ("Serbia", "Croatia", "Slovenia", "Bosnia and Herz.", "North Macedonia", "Montenegro")
    },
}

Point = tuple[int, int]


def polar(longitude: float, latitude: float) -> Point:
    """Project a place, with the North Pole in the middle and Greenwich pointing down."""
    distance = (90 - latitude) / (90 - SOUTH_EDGE) * MAP_RADIUS
    angle = math.radians(longitude)
    return round(distance * math.sin(angle)), round(distance * math.cos(angle))


def polar_ring(ring: list[list[float]]) -> list[Point]:
    """Project one outline, bending its long straight sides and dropping points too close to tell apart."""
    points: list[Point] = []
    for (from_x, from_y), (to_x, to_y) in zip(ring, ring[1:]):
        steps = max(1, math.ceil(abs(to_x - from_x) / BEND_DEGREES))
        for step in range(steps):
            share = step / steps
            point = polar(from_x + (to_x - from_x) * share, from_y + (to_y - from_y) * share)
            if not points or math.dist(points[-1], point) >= DETAIL:
                points.append(point)
    return points


def span(points: list[Point]) -> int:
    xs, ys = zip(*points)
    return max(max(xs) - min(xs), max(ys) - min(ys))


def outer_rings(geometry: dict) -> list[list[list[float]]]:
    polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
    return [polygon[0] for polygon in polygons]


def topics_of(names: list[str], spoken: dict[str, str]) -> str:
    """Each year's topic, from the first of these names that spoke that year."""
    lines = [spoken[name] for name in names if name in spoken]
    return "".join(next((code for code in year if code != SILENT), SILENT) for year in zip(*lines))


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("Usage: python scripts/build_world_data.py path/to/ne_countries.geojson")
    features = json.loads(Path(sys.argv[1]).read_text())["features"]
    meta = json.loads((DATA_DIR / "meta.json").read_text())
    topic_names = [topic["name"] for topic in meta["topics"]]
    skipped = topic_names.index(UN_ITSELF)
    years = range(meta["yearMin"], meta["yearMax"] + 1)

    talk: dict[tuple[int, int], Counter[int]] = defaultdict(Counter)
    for year, country, topic, count in json.loads((DATA_DIR / "counts.json").read_text())["rows"]:
        if topic != skipped:
            talk[(country, year)][topic] += count
    spoken = {
        name: "".join(
            TOPIC_CODES[talk[(index, year)].most_common(1)[0][0]] if (index, year) in talk else SILENT
            for year in years
        )
        for index, name in enumerate(meta["countries"])
    }
    soviet_years = SOVIET_END - meta["yearMin"] + 1
    soviet = {**spoken, "Russia": spoken["Russia"][:soviet_years].ljust(len(years), SILENT)}

    lands = []
    placed: set[str] = set()
    for feature in features:
        properties = feature["properties"]
        name = properties["name"]
        if name in UNMAPPED:
            continue
        un_name = UN_NAMES.get(name, name)
        placed.add(un_name)
        if name in SOVIET:
            topics = topics_of([un_name, "Russia"], soviet)
        else:
            topics = topics_of([un_name, *PREDECESSORS.get(name, [])], spoken)
        rings = [polar_ring(ring) for ring in outer_rings(feature["geometry"])]
        shown = [ring for ring in rings if len(ring) > 2 and span(ring) >= SMALLEST_LAND]
        country = meta["countries"].index(un_name) if un_name in spoken else None
        if not shown and country is None:
            continue
        # Greenland takes Denmark's colour, but Denmark itself holds the label.
        iso = meta["iso"][country] if country is not None and name not in EXTRA_ISO else EXTRA_ISO.get(name)
        lands.append(
            {
                "name": SHORT_NAMES.get(name, name),
                "iso": iso,
                "country": country,
                "topics": topics or SILENT * len(years),
                "centre": polar(properties["label_x"], properties["label_y"]),
                "outline": "".join("M" + "L".join(f"{x},{y}" for x, y in ring) + "Z" for ring in shown),
            }
        )
    # Lands too small for an outline are drawn as dots, last, so a neighbour does not cover them.
    lands.sort(key=lambda land: land["outline"] == "")
    world = {
        "firstYear": meta["yearMin"],
        "topics": topic_names,
        "tally": [[column.count(code) for code in TOPIC_CODES] for column in zip(*spoken.values())],
        "lands": lands,
    }
    path = DATA_DIR / "world.json"
    path.write_text(json.dumps(world, ensure_ascii=False, separators=(",", ":")))

    mentioned = json.loads((DATA_DIR / "mentioned.json").read_text())
    known = {land["iso"] for land in lands}
    print(f"{path.name}: {len(lands)} lands, {path.stat().st_size / 1000:.0f} KB")
    print("Spoke but not on the map:", sorted(set(spoken) - placed))
    print("Mentioned but not on the map:", [
        (name, iso) for name, iso in zip(mentioned["countries"], mentioned["iso3"]) if iso not in known
    ])


if __name__ == "__main__":
    main()
