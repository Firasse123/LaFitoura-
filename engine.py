"""Lots in four regions: drought risk per tree, knowledge graph and waste rules."""
import math
import re
import unicodedata

import networkx as nx

import data as D


def normalise(text):
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return " ".join(re.findall(r"[a-z0-9]+", text))


def _contains(text, phrase):
    return f" {phrase} " in f" {text} "


def match_waste(name):
    """Return (family, llm_allowed). A blocked name always wins."""
    text = normalise(name)
    for family, names in D.BLOCKED_NAMES.items():
        if any(_contains(text, n) for n in names):
            return family, False
    for family, names in D.ALLOWED_NAMES.items():
        hits = [n for n in names if _contains(text, n)]
        if hits:
            rest = f" {text} "
            for n in sorted(hits, key=len, reverse=True):
                rest = rest.replace(f" {n} ", " ")
            # "fitoura + something we do not know" must not pass as fitoura
            if all(w in D.HARMLESS_WORDS or w.isdigit() for w in rest.split()):
                return family, False
            return "unknown", False
    return "unknown", True


def fr(n):
    """French number: 2.5 -> 2,5 and 20.0 -> 20"""
    return f"{n:g}".replace(".", ",")


def _grid(corners, columns=5, rows=5):
    """Trees planted in rows inside a lot, with the outer rows close to its edges."""
    (ax, ay), (bx, by), (cx, cy), (dx, dy) = corners
    trees = []
    for j in range(rows):
        v = 0.05 + 0.9 * j / (rows - 1)
        for i in range(columns):
            u = 0.09 + 0.82 * i / (columns - 1)
            top, bottom = (ax + (bx - ax) * u, ay + (by - ay) * u), (dx + (cx - dx) * u, dy + (cy - dy) * u)
            trees.append([round(top[k] + (bottom[k] - top[k]) * v, 1) for k in (0, 1)])
    return trees


class Engine:
    def __init__(self):
        self.reset()

    def reset(self):
        self.drought = False
        self.lots = {i: {"region": region, "soil": soil, "corners": corners, "road": list(road), "flow": flow,
                         "slope": D.SLOPE, "trees": _grid(corners)}
                     for i, (region, soil, _, (corners, road, flow)) in D.LOTS.items()}
        self.wastes = []
        self.collected = {m: 0.0 for m in D.MATERIALS}
        self._build_graph()

    def update(self, drought=None, road=None, slope=None, flow=None, lot_id=None, soil=None, trees=None):
        if drought is not None:
            self.drought = drought
        if lot_id is not None:
            for key, value in (("road", road), ("slope", slope), ("flow", flow)):
                if value is not None:
                    self.lots[lot_id][key] = list(value) if key == "road" else value
            if soil is not None:
                self.lots[lot_id]["soil"] = soil
                for old in [s for s in self.g.predecessors(f"lot:{lot_id}")]:
                    self.g.remove_edge(old, f"lot:{lot_id}")
                self.g.add_edge(f"soil:{soil}", f"lot:{lot_id}", rel="SOL_DE")
            if trees is not None:
                self.lots[lot_id]["trees"] = [list(t) for t in trees]

    # ---------- risk ----------
    def climate(self, region):
        extra = D.DROUGHT if self.drought else {"heat": 0, "rain_deficit": 0}
        return {k: min(100, v + extra[k]) for k, v in ((k, D.REGIONS[region][k]) for k in extra)}

    @staticmethod
    def runoff(x, y, lot):
        """Extra water from the road, and the distance to its edge. Rain is the same in the whole lot."""
        x1, y1, x2, y2 = lot["road"]
        dx, dy = x2 - x1, y2 - y1
        length2 = dx * dx + dy * dy
        t = 0 if length2 == 0 else max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / length2))
        ox, oy = x - (x1 + t * dx), y - (y1 + t * dy)
        dist, angle = math.hypot(ox, oy), math.radians(lot["flow"])
        downhill = 0 if dist == 0 else (ox * math.cos(angle) + oy * math.sin(angle)) / dist
        k = lot["slope"] / 10
        share = D.FLAT_SHARE * (1 - k) + k * max(0, downhill)
        edge = max(0, dist - D.ROAD_HALF_WIDTH)
        return D.RUNOFF_MAX * share * math.exp(-edge / D.RUNOFF_REACH), edge

    def tree_view(self, x, y, lot, climate):
        water, edge = self.runoff(x, y, lot)
        deficit = climate["rain_deficit"]
        water = min(water, deficit)
        parts = {"heat": D.WEIGHTS["heat"] * climate["heat"],
                 "rain": D.WEIGHTS["rain"] * (deficit - water),
                 "soil": D.WEIGHTS["soil"] * D.SOILS[lot["soil"]]["vulnerability"]}
        return {"x": x, "y": y, "road_m": round(edge, 1), "runoff": round(water, 1),
                "deficit": round(deficit - water, 1), "risk": round(sum(parts.values()), 1),
                "parts": {k: round(v, 1) for k, v in parts.items()}}

    def materials_for(self, soil):
        """Materials allowed on a soil, read from the CONVIENT_A edges of the graph."""
        out = []
        for n in self.g.predecessors(f"soil:{soil}"):
            m = n.split(":", 1)[1]
            out.append({"id": m, "label": D.MATERIALS[m]["label"], "uplift": self.g.edges[n, f"soil:{soil}"]["uplift"],
                        "dose": D.MATERIALS[m]["dose"], "collected": round(self.collected[m], 2)})
        return sorted(out, key=lambda m: -m["uplift"])

    def lot_view(self, lot_id):
        lot = self.lots[lot_id]
        climate = self.climate(lot["region"])
        trees = [self.tree_view(x, y, lot, climate) for x, y in lot["trees"]]

        def mean(group):
            return round(sum(t["risk"] for t in group) / len(group), 1) if group else None
        near = [t for t in trees if t["road_m"] <= D.NEAR_ROAD]
        far = [t for t in trees if t["road_m"] > D.NEAR_ROAD]
        high = sum(t["risk"] >= D.HIGH_RISK for t in trees)
        materials = self.materials_for(lot["soil"])
        # what the user already brought, otherwise the best material that can be made here
        advice = next((m for m in materials if m["collected"] > 0), None) or next(
            (m for m in materials if m["id"] != "zarzis_multi_compost"), None)
        if advice:
            advice = {**advice, "needed": round(high * advice["dose"], 2),
                      "covers": min(high, int(advice["collected"] / advice["dose"] + 1e-6))}
        return {"id": lot_id, "soil": lot["soil"], "soil_label": D.SOILS[lot["soil"]]["label"],
                "region": lot["region"], "region_label": D.REGIONS[lot["region"]]["label"], "climate": climate,
                "pos": D.LOT_POS[lot_id], "road": lot["road"], "slope": lot["slope"], "flow": lot["flow"],
                "corners": lot["corners"], "trees": trees, "risk": mean(trees), "high": high,
                "near": {"count": len(near), "risk": mean(near)}, "far": {"count": len(far), "risk": mean(far)},
                "materials": materials, "advice": advice}

    # ---------- graph ----------
    def _build_graph(self):
        g = self.g = nx.DiGraph()
        for key, s in D.SOILS.items():
            g.add_node(f"soil:{key}", type="soil", label=s["label"])
        for key, t in D.TREATMENTS.items():
            g.add_node(f"treatment:{key}", type="treatment", label=t["label"])
        g.add_node(D.STUDY["id"], type="study", label=D.STUDY["label"], detail=D.STUDY["detail"])
        for key, m in D.MATERIALS.items():
            g.add_node(f"material:{key}", type="material", label=m["label"], detail=m["evidence"],
                       dose=m["dose"])
            for soil, uplift in m["uplift"].items():
                g.add_edge(f"material:{key}", f"soil:{soil}", rel="CONVIENT_A", uplift=uplift)
        g.add_edge("material:zarzis_multi_compost", D.STUDY["id"], rel="TESTE_PAR")
        for fam in D.FAMILIES.values():
            if fam["allowed"]:
                g.add_edge(f"treatment:{fam['treatment']}", f"material:{fam['material']}", rel="PRODUIT")
        for i, (label, family) in enumerate(D.CATALOGUE):
            self._link_waste(f"waste:{i}", label, family)
        self._link_waste("waste:zarzis", "Compost de Zarzis prêt", None, ready=True)
        for i, lot in self.lots.items():
            g.add_node(f"lot:{i}", type="lot", label=f"Lot {i}", sub=D.REGIONS[lot["region"]]["label"])
            g.add_edge(f"soil:{lot['soil']}", f"lot:{i}", rel="SOL_DE")

    def _link_waste(self, node, label, family, ready=False, **extra):
        g, fam = self.g, D.FAMILIES.get(family)
        g.add_node(node, type="waste", label=label, blocked=bool(fam and not fam["allowed"]), **extra)
        if ready:
            g.add_edge(node, "material:zarzis_multi_compost", rel="FOURNIT", material="zarzis_multi_compost")
        elif fam["allowed"]:
            g.add_edge(node, f"treatment:{fam['treatment']}", rel="NECESSITE", material=fam["material"])
        else:
            g.add_node(f"rule:{family}", type="rule", label=fam["rule"], detail=fam["reason"])
            g.add_edge(node, f"rule:{family}", rel="BLOQUE_PAR")

    # ---------- waste ----------
    def add_waste(self, name, tonnes, family, ready=False):
        """The rules in FAMILIES decide. `family` is only a name."""
        family = family if family in D.FAMILIES else "unknown"
        fam, node = D.FAMILIES[family], f"waste:new{len(self.wastes) + 1}"
        self._link_waste(node, name, family, ready, added=True)
        waste = {"node": node, "name": name, "tonnes": tonnes, "family": fam["label"]}
        if ready or fam["allowed"]:
            material = "zarzis_multi_compost" if ready else fam["material"]
            t = {"yield": 1, "months": 0} if ready else D.TREATMENTS[fam["treatment"]]
            out = round(tonnes * t["yield"], 2)
            self.collected[material] += out
            soils = [self.g.nodes[s]["label"] for s in self.g.successors(f"material:{material}") if s.startswith("soil:")]
            first = (f"Lot déjà composté : {fr(tonnes)} t disponibles tout de suite." if ready else
                     f"{t['label']} nécessaire : {fr(tonnes)} t brutes donnent environ {fr(out)} t, "
                     f"utilisables dans environ {t['months']} mois.")
            waste.update(accepted=True, output_tonnes=out, months=t["months"], soils=soils,
                         material=D.MATERIALS[material]["label"],
                         trees=int(out / D.MATERIALS[material]["dose"] + 1e-6), message=first)
        else:
            waste.update(accepted=False, output_tonnes=0, months=0, soils=[], trees=0,
                         message=f"{fam['reason']} 0 t envoyée.")
        self.wastes.append(waste)
        return waste

    # ---------- questions: every fact below is read from the graph ----------
    def find(self, question):
        """Soils and waste named in a question. Returns (soils, waste node, name of a waste not in the graph yet)."""
        text = normalise(question)
        soils = [s for s, words in D.SOIL_WORDS.items() if any(_contains(text, w) for w in words)]
        wastes = [(n, normalise(a["label"])) for n, a in self.g.nodes(data=True) if a["type"] == "waste"]
        for n, label in sorted(reversed(wastes), key=lambda w: -len(w[1])):
            if _contains(text, label):
                return soils, n, None
        salt = set(D.SOIL_WORDS["saline"]) if "saline" in soils else set()
        names = [w for group in (D.BLOCKED_NAMES, D.ALLOWED_NAMES) for ws in group.values() for w in ws]
        hits = [w for w in names if w not in salt and _contains(text, w)]
        if not hits:
            return soils, None, None
        hit = max(hits, key=len)
        node = next((n for n, label in wastes if _contains(label, hit)), None)
        nice = next((n for n in D.TO_ADD if hit in normalise(n)), hit)
        return soils, node, None if node else nice

    def soil_facts(self, soil):
        g, out = self.g, []
        for m in self.materials_for(soil):
            made = [(s, a) for s, _, a in g.in_edges(f"material:{m['id']}", data=True) if a["rel"] == "PRODUIT"]
            wastes = [g.nodes[s]["label"] for s, _, a in g.edges(data=True) if a.get("material") == m["id"]]
            out.append({"matiere": m["label"], "gain_estime_pourcent": round(m["uplift"] * 100),
                        "dose_kg_par_arbre": round(m["dose"] * 1000), "base": D.MATERIALS[m["id"]]["evidence"],
                        "traitement": g.nodes[made[0][0]]["label"] if made else "déjà composté",
                        "dechets": list(dict.fromkeys(wastes))})
        lots = [{"lot": n.split(":")[1], "region": g.nodes[n]["sub"]} for n in g.successors(f"soil:{soil}")]
        return {"sol": D.SOILS[soil]["label"], "matieres": out, "lots": lots}

    def waste_facts(self, node, asked=()):
        g = self.g
        _, target, edge = next(iter(g.out_edges(node, data=True)))
        if edge["rel"] == "BLOQUE_PAR":
            return {"dechet": g.nodes[node]["label"], "bloque": True, "raison": g.nodes[target]["detail"]}
        key = edge["material"]
        material = f"material:{key}"
        soils = sorted(((s, a["uplift"]) for _, s, a in g.out_edges(material, data=True) if a["rel"] == "CONVIENT_A"),
                       key=lambda x: -x[1])
        treatment = D.TREATMENTS.get(target.split(":")[1]) if edge["rel"] == "NECESSITE" else None
        return {"dechet": g.nodes[node]["label"], "bloque": False, "matiere": D.MATERIALS[key]["label"],
                "base": D.MATERIALS[key]["evidence"], "dose_kg_par_arbre": round(D.MATERIALS[key]["dose"] * 1000),
                "traitement": treatment["label"] if treatment else "aucun, déjà composté",
                "duree_mois": treatment["months"] if treatment else 0,
                "sols": [{"sol": g.nodes[s]["label"], "gain_estime_pourcent": round(u * 100),
                          "lots": [f"Lot {n.split(':')[1]} ({g.nodes[n]['sub']})" for n in g.successors(s)]} for s, u in soils],
                "sols_demandes": [{"sol": D.SOILS[s]["label"], "convient": g.has_edge(material, f"soil:{s}")} for s in asked]}

    # ---------- views ----------
    def state(self):
        return {
            "settings": {"drought": self.drought},
            "regions": [{"id": k, "label": v["label"], "pos": v["pos"], **self.climate(k)} for k, v in D.REGIONS.items()],
            "farm": {"width": D.WIDTH, "height": D.HEIGHT, "near": D.NEAR_ROAD,
                     "high": D.HIGH_RISK},
            "soils": [{"id": k, **v} for k, v in D.SOILS.items()],
            "lots": [self.lot_view(i) for i in self.lots],
            "wastes": self.wastes,
            "to_add": [n for n in D.TO_ADD if n not in {w["name"] for w in self.wastes}],
            "graph": {"nodes": [{"id": n, **a} for n, a in self.g.nodes(data=True)],
                      "links": [{"source": s, "target": t, **a} for s, t, a in self.g.edges(data=True)]},
        }
