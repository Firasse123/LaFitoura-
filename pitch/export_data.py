"""Writes pitch/demo-data.js from the real engine, so the deck shows the same values as the app.
Run from the project root: python pitch/export_data.py"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent))
import data as D
from engine import Engine


def farm(drought):
    e = Engine()
    e.update(drought=drought)
    keep = ("id", "soil", "soil_label", "region", "corners", "road", "risk", "high", "near", "far")
    return [{**{k: l[k] for k in keep}, "advice": l["advice"]["label"],
             "trees": [[t["x"], t["y"], t["risk"]] for t in l["trees"]]} for l in e.state()["lots"]]


graph = Engine().state()["graph"]
out = {
    "farm": {"width": D.WIDTH, "height": D.HEIGHT},
    "regions": {k: r["label"] for k, r in D.REGIONS.items()},
    "normal": farm(False), "dry": farm(True),
    "graph": {"nodes": len(graph["nodes"]), "links": len(graph["links"])},
    "soils": {k: s["label"] for k, s in D.SOILS.items()},
    "materials": {k: {"label": m["label"], "dose": m["dose"], "soils": list(m["uplift"])} for k, m in D.MATERIALS.items()},
    "treatments": D.TREATMENTS, "families": D.FAMILIES,
    "blocked": D.BLOCKED_NAMES, "allowed": D.ALLOWED_NAMES, "harmless": sorted(D.HARMLESS_WORDS | {"fibre", "fibres"}),
}
(HERE / "demo-data.js").write_text("window.LAFITOURA = " + json.dumps(out, ensure_ascii=False) + ";\n", encoding="utf-8")
print(out["graph"], [(l["id"], l["risk"]) for l in out["normal"]], [(l["id"], l["risk"]) for l in out["dry"]])
