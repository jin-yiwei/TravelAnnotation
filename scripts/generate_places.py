"""Run manually: python scripts/generate_places.py /path/to/geonames-dumps

Supply cities500.zip, alternateNamesV2.zip and allCountries.zip from
https://download.geonames.org/export/dump/ (GeoNames, CC BY 4.0).
Keep the archives outside the repo. Normal builds only read data/places.zlib.
"""
import argparse
from pathlib import Path
from zipfile import ZipFile
import zlib

OUTPUT = Path(__file__).resolve().parents[1] / "data/places.zlib"
ADMIN = {"ADM1", "ADM2", "ADM3", "ADM4"}
NATURE = {"ISL", "ISLS", "MT", "MTS", "PK", "VLC", "LK", "LKS", "FLLS", "BAY", "CNYN"}
SIGHTS = {"PRK", "PRKN", "RESN", "MUS", "MNMT", "CSTL", "PAL", "TMPL",
          "SHRN", "RUIN", "HSTS", "TOWR", "AMUS", "ZOO", "BCH", "UNES", "GDN"}
LANGS = {b"zh-CN": 0, b"zh-Hans": 1, b"zh": 2, b"zh-TW": 3, b"zh-Hant": 4,
         b"en": 5, b"iata": 6}
TRAVEL = NATURE | SIGHTS


def rows(folder, name):
    with ZipFile(folder / (name + ".zip")) as archive, archive.open(name + ".txt") as f:
        for line in f:
            yield line.rstrip(b"\r\n").split(b"\t")


def alternate_names(folder):
    names = {}
    for _, gid, lang, name, preferred, _, informal, historic, *_ in rows(folder, "alternateNamesV2"):
        if lang in LANGS and not informal and not historic and 0 < len(name) <= 120:
            names.setdefault(gid, []).append((LANGS[lang], not preferred, name.decode().strip()))
    return names


def place(row, names, city):
    gid, local, ascii_name, _, lat, lon, _, code, country = row[:9]
    code, country = code.decode(), country.decode()
    china = country == "CN"
    airport = code == "AIRP"
    zh, en, iata = [], [], []
    for lang, _, name in sorted(names):
        group = zh if lang < 5 else en if lang == 5 else iata
        if name and name not in group:
            group.append(name)
    # Language coverage is a compact proxy for international travel interest.
    if not (city or code == "ADM1" or (china and code in ADMIN)
            or (airport and iata) or (code in TRAVEL and (zh or en))):
        return
    local, ascii_name = local.decode(), ascii_name.decode()
    if china and (code in ADMIN or code == "PPLA4"):
        zh.sort(key=lambda n: not n.endswith(("区", "县", "镇", "乡", "市", "街道")))
    elif china and city and zh and zh[0].endswith("市") and zh[0][:-1] in zh:
        zh.insert(0, zh[0][:-1])
    primary = (zh or en or [local])[0]
    labels = [primary, (en or [ascii_name])[0]]
    aliases = [local, ascii_name, *zh[:4], *en[:3]]
    if airport:
        aliases.extend(iata)
    for name in aliases:
        if name and name not in labels:
            labels.append(name)
    if labels[0] == labels[1]:
        labels[1] = ""
    population = int(row[14])
    if (city or code == "ADM1") and population >= 50000:
        priority = 0
    elif code in ADMIN or code in NATURE or airport:
        priority = 1
    else:
        priority = 2 if city else 3
    # One line per place, ordered once so the browser can stop after seven hits.
    line = "\t".join([f"{float(lon):.4f}", f"{float(lat):.4f}", country, *labels])
    return priority, -population, int(gid), line


def main(folder):
    cities = {row[0] for row in rows(folder, "cities500")}
    names = alternate_names(folder)
    results = []
    for row in rows(folder, "allCountries"):
        gid = row[0]
        if gid not in cities and gid not in names and row[8] != b"CN" and row[7] != b"ADM1":
            continue
        record = place(row, names.get(gid, ()), gid in cities)
        if record:
            results.append(record)
    if len(results) < len(cities) or not names:
        raise ValueError("Incomplete GeoNames data")
    payload = "\n".join(item[-1] for item in sorted(results))
    OUTPUT.write_bytes(zlib.compress(payload.encode(), 9))
    print(f"{len(results):,} places, {OUTPUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    main(parser.parse_args().folder)
