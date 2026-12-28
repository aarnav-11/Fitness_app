"""Rebuild the offline food catalog from USDA and INDB downloads (see README)."""
import csv
import io
from itertools import chain
import json
from pathlib import Path
import re
import sqlite3
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile

inputs = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / "Catalog" / "Foods.db"

# Familiar names and search terms for common staples, in suggested order.
# USDA FDC IDs and INDB food codes identify the original nutrient records.
staples = {
    "173944": "Banana|raw kela",
    "171688": "Apple, with skin|raw seb",
    "173424": "Egg, hard-boiled|whole",
    "171477": "Chicken breast, roasted, skinless|boneless cooked",
    "168878": "White rice, cooked|chawal long grain steamed",
    "ASC096": "Chapati / roti|chapatti chapathi phulka fulka",
    "2710707": "Water, tap",
    "2705385": "Whole milk|doodh full fat",
    "171267": "Reduced fat milk, 2%",
    "171269": "Skim milk|nonfat fat free",
    "2705405": "Soy milk, unsweetened|soya",
    "170567": "Almonds|badam nuts",
    "2705409": "Almond milk, unsweetened",
    "2705709": "Cheddar cheese",
    "2705740": "Paneer|Indian cottage cheese",
    "173904": "Oats, dry|rolled oatmeal",
    "171284": "Plain yogurt, whole milk|curd dahi yoghurt",
    "170894": "Greek yogurt, plain, nonfat|yoghurt fat free",
    "172688": "Whole wheat bread|brown",
    "2707598": "White bread",
    "174925": "White toast|bread toasted",
    "173468": "Salt, table",
    "173410": "Butter, salted",
    "173806": "Peanuts, dry-roasted, unsalted|groundnuts",
    "174266": "Peanut butter, smooth, salted",
    "171534": "Chicken breast, grilled, skinless|cooked boneless",
    "171077": "Chicken breast, raw, skinless|boneless",
    "171287": "Egg, whole, raw",
    "172183": "Egg white, raw",
    "172187": "Scrambled eggs",
    "173423": "Fried egg",
    "172185": "Omelette|omelet egg",
    "169704": "Brown rice, cooked|long grain chawal",
    "168877": "White rice, dry|raw uncooked long grain",
    "2706538": "Chicken biryani|biriyani",
    "ASC123": "Vegetable biryani|biriyani veg",
    "ASC122": "Mutton biryani|biriyani",
    "ASC001": "Chai (milk tea)|garam hot",
    "2710490": "Green tea, hot",
    "2710488": "Black tea, hot",
    "ASC144": "Idli|idly",
    "BFP148": "Plain dosa|dosai",
    "ASC146": "Masala dosa|dosai",
    "ASC097": "Plain paratha|parantha parotta",
    "ASC098": "Aloo paratha|potato parantha",
    "ASC162": "Chickpea curry (chole)|chhole chana channa masala",
    "ASC165": "Rajma curry|rajmah kidney beans",
    "2707427": "Dal|daal dhal lentils",
    "BFP166": "Moong dal|daal dhal mung lentils",
    "OSR139": "Dal makhani|daal dhal",
    "ASC215": "Palak paneer|spinach",
    "ASC222": "Butter paneer|makhani masala",
    "ASC242": "Butter chicken|murgh makhani",
    "ASC240": "Chicken curry|murgh",
    "BFP044": "Poha|flattened rice",
    "BFP039": "Semolina upma|rava suji",
    "ASC487": "Vegetable khichdi|khichri",
    "BFP204": "Soya chunks korma|soy nutrinugget",
    "OSR114": "Bhel puri|bhelpuri",
    "2707613": "Naan|bread",
    "2710168": "Ghee|clarified butter",
    "173180": "Whey protein powder",
    "173177": "Whey protein powder, isolate",
    "2710375": "Coffee, brewed|black",
    "173905": "Oatmeal, cooked with water|oats porridge",
    "2708357": "Pasta, cooked",
    "168917": "Quinoa, cooked",
    "171705": "Avocado, raw",
    "2709242": "Mango, raw|aam",
    "2709171": "Orange, raw",
    "2709320": "Apple juice, 100%",
    "169098": "Orange juice, fresh",
    "2710541": "Cola, regular|coke",
    "2710542": "Diet cola|coke",
    "170438": "Potato, boiled, skin removed|aloo",
    "170093": "Potato, baked with skin|aloo",
    "168483": "Sweet potato, baked",
    "173757": "Chickpeas, boiled|chana garbanzo",
    "172421": "Lentils, boiled|dal daal dhal",
    "172475": "Tofu, firm|soy",
    "175168": "Atlantic salmon, cooked|fish farmed",
    "170554": "Chia seeds, dried",
    "171413": "Olive oil",
    "171412": "Coconut oil",
    "169655": "Sugar, granulated",
    "169640": "Honey",
    "169677": "Potato chips, salted|crisps",
    "167587": "Milk chocolate",
    "170273": "Dark chocolate, 70–85% cocoa",
    "174906": "Banana bread, with margarine",
    "168893": "Whole wheat flour|atta",
    "171304": "Greek yogurt, plain, whole milk|yoghurt",
    "170187": "Walnuts|akhrot nuts",
    "170162": "Cashews, raw|kaju nuts",
    "170457": "Tomato, raw",
    "168409": "Cucumber with peel, raw",
    "170393": "Carrot, raw",
    "170379": "Broccoli, raw",
    "168462": "Spinach, raw|palak",
    "2678649": "Coca-Cola|coke cocacola",
    "2667569": "Pepsi cola",
    "2490147": "Oreo sandwich cookies",
    "2396370": "Maggi masala 2-minute noodles",
    "2571744": "Nutella hazelnut spread with cocoa",
    "1881941": "Parle-G glucose biscuits|parleg",
}


def rows(archive, table):
    with ZipFile(inputs / (archive + ".zip")) as z:
        path = next(p for p in z.namelist() if p.endswith("/" + table + ".csv"))
        with io.TextIOWrapper(z.open(path), encoding="utf-8-sig", newline="") as f:
            yield from csv.DictReader(f)


def nutrients(archive, ids):
    result = {key: {} for key in ids}
    # This FNDDS release uses nutrient numbers instead of FDC nutrient IDs.
    keys = ("208", "203", "205", "204") if archive == "survey" else ("1008", "1003", "1005", "1004")
    for row in rows(archive, "food_nutrient"):
        code, key = row["fdc_id"], row["nutrient_id"]
        if key in keys and code in result and row["amount"]:
            result[code][key] = float(row["amount"])
    return {code: [values[k] for k in keys] for code, values in result.items() if len(values) == 4}


def usda(archive):
    names = {r["fdc_id"]: r["description"] for r in rows(archive, "food")}
    portions = {code: {} for code in names}
    for r in rows(archive, "food_portion"):
        code, grams = r["fdc_id"], float(r["gram_weight"] or 0)
        label = r["modifier"] or ""
        if archive == "survey":
            if not r["portion_description"].startswith("1 "):
                continue
            label = r["portion_description"][2:]
        elif float(r["amount"] or 0) > 0:
            grams /= float(r["amount"])
        else:
            continue
        label = label.split(" (")[0].strip().lower()
        if label and len(label) <= 24 and not label.startswith(("unit", "nlea", "oz, dry", "oz yields", "surface inch")):
            portions[code].setdefault(label, grams)
    order = ["medium", "medium whole", "fruit", "slice", "piece", "scoop", "cup", "large", "tbsp", "serving"]
    preferred = {
        "170567": "almond", "2707598": "medium or regular slice", "2709242": "mango",
        "2709224": "banana", "2709320": "juice box/pouch", "2710375": "cup",
        "2710490": "cup", "2710488": "cup",
        "2710541": "can", "2710542": "can", "169655": "tsp", "173468": "tsp", "170187": "oz",
    }
    for code, values in nutrients(archive, names).items():
        name = re.sub(r" \(Includes foods for USDA.*", "", names[code], flags=re.I)
        name = name.replace(", NFS", "").replace(", NS as to fat", "")
        measures = portions[code]
        priority = ["large"] + order if name.startswith("Egg") else order
        if code in ("174266", "171413", "171412", "173410", "169640", "2710168"):
            priority = ["tbsp", "tablespoon"] + order
        if code in preferred:
            priority = [preferred[code]] + order
        sizes = sorted(measures.items(), key=lambda x: priority.index(x[0]) if x[0] in priority else len(priority))
        yield code, name, "g", values, sizes


def indian():
    with ZipFile(inputs / "indb.xlsx") as book:
        strings = [s.findtext("{*}t") for s in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        sheet = ET.fromstring(book.read("xl/worksheets/sheet1.xml")).find("{*}sheetData")
    for row in sheet[1:]:
        fields = {}
        for cell in row:
            value = cell.findtext("{*}v")
            fields[cell.get("r").rstrip("0123456789")] = strings[int(value)] if cell.get("t") == "s" else value
        values = [float(fields[key]) for key in ("E", "G", "F", "H")]
        # INDB gives energy per serving and per 100 g, not serving weights.
        sizes = []
        if fields["AQ"] and fields["AS"] and values[0] and float(fields["AS"]) <= 1000:
            sizes.append((fields["AQ"].strip(), 100 * float(fields["AS"]) / values[0]))
        yield fields["A"], fields["B"], "g", values, sizes


def branded():
    units = {"g": "g", "GRM": "g", "ml": "mL", "MLT": "mL"}
    latest = {}
    for r in rows("branded", "branded_food"):
        unit = units.get(r["serving_size_unit"])
        if not unit or not r["serving_size"] or r["discontinued_date"]:
            continue
        record = (r["modified_date"], int(r["fdc_id"]), r["brand_name"], unit, float(r["serving_size"]))
        upc = r["gtin_upc"].lstrip("0")
        if upc and record > latest.get(upc, ()):
            latest[upc] = record
    products = {str(code): (date, brand, unit, size) for date, code, brand, unit, size in latest.values()}
    del latest
    labels = nutrients("branded", products)
    unique = {}
    for r in rows("branded", "food"):
        code = r["fdc_id"]
        if code not in labels:
            continue
        date, brand, unit, size = products[code]
        product = r["description"].strip()
        if not product or not 0.01 <= size <= 1000:
            continue
        kcal, protein, carbs, fat = labels[code]
        if abs(kcal - 4 * (protein + carbs) - 9 * fat) > max(50, kcal * 0.25):
            continue
        base, _, suffix = product.rpartition(", ")
        if base and suffix.lower() in base.lower():
            product = base
        if brand and not product.lower().startswith(brand.lower()):
            product = brand + " · " + product
        name = re.sub(r"'S\b", "'s", product.title()) if product.isupper() else product
        key = name.casefold()
        item = (date, int(code), name, unit, size)
        if item > unique.get(key, ()):
            unique[key] = item
    for date, code, name, unit, size in unique.values():
        yield str(code), name, unit, labels[str(code)], [(None, size)]


def compact(value):
    return int(value) if value.is_integer() else round(value, 2)


def build():
    priority = {code: i for i, code in enumerate(staples)}
    output.parent.mkdir(exist_ok=True)
    temp = output.with_suffix(".tmp")
    temp.unlink(missing_ok=True)
    db = sqlite3.connect(temp)
    db.execute("""CREATE VIRTUAL TABLE foods USING fts5(
        name, aliases, code UNINDEXED, unit UNINDEXED, calories UNINDEXED, protein UNINDEXED,
        carbs UNINDEXED, fat UNINDEXED, portions UNINDEXED,
        tokenize='porter unicode61 remove_diacritics 2', detail=none, columnsize=0)""")
    records = []
    for code, name, unit, values, measures in chain(indian(), usda("survey"), usda("sr_legacy"), branded()):
        name, _, aliases = staples.get(code, name).partition("|")
        name = " ".join(name.split())
        kcal, *macros = values
        if not 0 <= kcal <= 910 or min(macros) < 0 or max(macros) > 100 or sum(macros) > 105:
            continue
        if len(name) > 100 or not any(c.isalpha() for c in name):
            continue
        sizes = [dict(name=label, size=compact(size)) if label else dict(size=compact(size))
                 for label, size in measures if 0.01 <= size <= 1000]
        product = bool(measures) and measures[0][0] is None
        rank = priority.get(code, len(priority) + int(product))
        records.append((rank, name, aliases, code, unit, *map(compact, values), json.dumps(sizes, separators=(",", ":"))))
    # FTS returns rows in insertion order. Put staples and concise names first.
    records.sort(key=lambda r: (r[0], len(r[1]), r[1]))
    seen = set()
    for rank, name, aliases, code, *data in records:
        if name.casefold() not in seen:
            db.execute("INSERT INTO foods VALUES (?,?,?,?,?,?,?,?,?)",
                       (name, aliases, int(code) if code.isdigit() else code, *data))
            seen.add(name.casefold())
    missing = set(staples) - {str(row[0]) for row in db.execute("SELECT code FROM foods LIMIT ?", (len(staples),))}
    if missing:
        raise ValueError(f"Missing staple foods: {missing}")
    print(f"{len(seen):,} foods")
    db.execute("INSERT INTO foods(foods) VALUES('optimize')")
    db.commit()
    db.execute("VACUUM")
    db.close()
    temp.replace(output)


if __name__ == "__main__":
    build()
