"""Knowledge graph, risk, benefit, optimiser and the views used by the screen."""
import math
import re
import unicodedata

import networkx as nx
from ortools.linear_solver import pywraplp

import data as D

EPS = 1e-6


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


def road_km(plot):
    lat1, lat2 = math.radians(plot["lat"]), math.radians(D.DEPOT["lat"])
    dlat, dlon = lat2 - lat1, math.radians(D.DEPOT["lon"] - plot["lon"])
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return round(2 * 6371 * math.asin(math.sqrt(a)) * D.ROAD_FACTOR, 1)


class Engine:
    def __init__(self):
        self.reset()

    # ---------- state ----------
    def reset(self):
        self.budget = D.DEFAULT_BUDGET
        self.base_stock = dict(D.DEFAULT_STOCK)
        self.added = {m: 0.0 for m in D.MATERIALS}
        self.drought = False
        self.wastes = []
        self.focus = [12, 7]
        self._build_graph()
        self.solve()

    def update_settings(self, budget=None, fitoura_stock=None, drought=None):
        if budget is not None:
            self.budget = budget
        if fitoura_stock is not None:
            self.base_stock["composted_fitoura"] = fitoura_stock
        if drought is not None:
            self.drought = drought
        self.solve()

    def stock(self, m):
        return self.base_stock[m] + self.added[m]

    # ---------- graph ----------
    def _build_graph(self):
        g = self.g = nx.DiGraph()
        for key, s in D.SOILS.items():
            g.add_node(f"soil:{key}", type="soil", label=s["label"])
        for key, t in D.TREATMENTS.items():
            g.add_node(f"treatment:{key}", type="treatment", label=t["label"])
        g.add_node(D.STUDY["id"], type="study", label=D.STUDY["label"], detail=D.STUDY["detail"])
        for key, m in D.MATERIALS.items():
            g.add_node(f"material:{key}", type="material", label=m["label"], detail=m["evidence"])
            for soil, uplift in m["uplift"].items():
                g.add_edge(f"material:{key}", f"soil:{soil}", rel="CONVIENT_A", uplift=uplift)
        g.add_edge("material:zarzis_multi_compost", D.STUDY["id"], rel="TESTE_PAR")
        for p in D.PLOTS:
            g.add_node(f"plot:{p['id']}", type="plot", label=f"Parcelle {p['id']}")
            g.add_edge(f"soil:{p['soil']}", f"plot:{p['id']}", rel="SOL_DE")
        for key, label, treatment, material in (
                ("fitoura", "Fitoura brute", "composting", "composted_fitoura"),
                ("almond", "Coques d'amande", "pyrolysis", "almond_shell_biochar"),
                ("palm", "Palmes sèches", "shredding", "palm_mulch")):
            g.add_node(f"waste:{key}", type="waste", label=label)
            g.add_edge(f"waste:{key}", f"treatment:{treatment}", rel="NECESSITE")
            g.add_edge(f"treatment:{treatment}", f"material:{material}", rel="PRODUIT")

    def compatible(self, plot):
        """Materials allowed on this plot, read from the CONVIENT_A edges of the graph."""
        (soil,) = self.g.predecessors(f"plot:{plot['id']}")
        return {n.split(":", 1)[1]: self.g.edges[n, soil]["uplift"]
                for n in self.g.predecessors(soil)
                if self.g.edges[n, soil]["rel"] == "CONVIENT_A"}

    # ---------- risk and benefit ----------
    def climate(self, plot):
        """Heat and rain deficit, with the drought button applied."""
        heat, rain = plot["heat"], plot["rain_deficit"]
        if self.drought:
            extra = D.DROUGHT["south" if plot["lat"] < D.SOUTH_LAT else "north"]
            heat = min(100, heat + extra["heat"])
            rain = min(100, rain + extra["rain_deficit"])
        return heat, rain

    def risk(self, plot):
        heat, rain = self.climate(plot)
        return 0.40 * heat + 0.35 * rain + 0.25 * D.SOILS[plot["soil"]]["vulnerability"]

    def benefit(self, plot, material, uplift):
        m = D.MATERIALS[material]
        kg = plot["yield_kg_tree"] * uplift * self.risk(plot) / 100 * D.HARVESTS_COUNTED / m["dose"]
        cost = m["cost"] + D.TRANSPORT_PER_KM * road_km(plot) + D.APPLICATION_COST
        return {"kg": kg, "cost": cost, "net": kg * D.OLIVE_PRICE - cost}

    # ---------- optimiser ----------
    def solve(self):
        self.options = {(p["id"], m): self.benefit(p, m, up)
                        for p in D.PLOTS for m, up in self.compatible(p).items()}
        solver = pywraplp.Solver.CreateSolver("GLOP")
        x = {k: solver.NumVar(0, solver.infinity(), f"x_{k[0]}_{k[1]}") for k in self.options}
        for m in D.MATERIALS:
            solver.Add(sum(v for (_, mm), v in x.items() if mm == m) <= self.stock(m))
        solver.Add(sum(self.options[k]["cost"] * v for k, v in x.items()) <= self.budget)
        for p in D.PLOTS:
            solver.Add(sum(v / D.MATERIALS[m]["dose"] for (i, m), v in x.items() if i == p["id"])
                       <= p["trees"])
        small = {p["id"] for p in D.PLOTS if p["hectares"] <= D.SMALL_FARM_HA}
        solver.Add(sum(v for (i, _), v in x.items() if i in small)
                   >= D.SMALL_FARM_SHARE * sum(x.values()))
        solver.Maximize(sum(self.options[k]["net"] * v for k, v in x.items()))
        if solver.Solve() != pywraplp.Solver.OPTIMAL:
            raise RuntimeError("no optimal plan")
        self.plan = {k: v.solution_value() for k, v in x.items() if v.solution_value() > EPS}
        self.first_come = self._first_come()

    def _first_come(self):
        """Same stock and budget, plots served in the order of their requests."""
        left = {m: self.stock(m) for m in D.MATERIALS}
        money, plan = self.budget, {}
        for p in sorted(D.PLOTS, key=lambda p: p["request_order"]):
            trees = p["trees"]
            for m in self.compatible(p):
                dose, cost = D.MATERIALS[m]["dose"], self.options[p["id"], m]["cost"]
                t = min(trees * dose, left[m], money / cost)
                if t > EPS:
                    plan[p["id"], m] = t
                    left[m] -= t
                    money -= t * cost
                    trees -= t / dose
        return plan

    # ---------- waste ----------
    def add_waste(self, name, tonnes, family, ready=False):
        """The rules in FAMILIES decide. `family` is only a name."""
        fam = D.FAMILIES.get(family, D.FAMILIES["unknown"])
        node = f"waste:new{len(self.wastes) + 1}"
        waste = {"node": node, "name": name, "tonnes": tonnes, "family": fam["label"]}
        self.g.add_node(node, type="waste", label=name, added=True)
        if ready:
            material = "zarzis_multi_compost"
            self.g.add_edge(node, f"material:{material}", rel="FOURNIT")
            waste.update(accepted=True, output_tonnes=tonnes, months=0,
                         message=f"Lot déjà composté : {fr(tonnes)} t disponibles tout de suite.")
            path = [node, f"material:{material}", D.STUDY["id"]]
        elif fam["allowed"]:
            material, t = fam["material"], D.TREATMENTS[fam["treatment"]]
            out = round(tonnes * t["yield"], 2)
            self.g.add_edge(node, f"treatment:{fam['treatment']}", rel="NECESSITE")
            waste.update(accepted=True, output_tonnes=out, months=t["months"],
                         message=f"{t['label']} nécessaire : {fr(tonnes)} t brutes donnent environ "
                                 f"{fr(out)} t, utilisables dans environ {t['months']} mois. "
                                 "Le plan affiché les compte déjà.")
            path = [node, f"treatment:{fam['treatment']}", f"material:{material}"]
        else:
            rule = f"rule:{family if family in D.FAMILIES else 'unknown'}"
            self.g.add_node(rule, type="rule", label=fam["rule"])
            self.g.add_edge(node, rule, rel="BLOQUE_PAR")
            waste.update(accepted=False, output_tonnes=0, months=0,
                         message=f"{fam['reason']} 0 t envoyée, le plan ne change pas.")
            path = [node, rule]
        if waste["accepted"]:
            path += [s for s in self.g.successors(f"material:{material}") if s.startswith("soil:")]
            self.added[material] += waste["output_tonnes"]
            self.solve()
        waste["path"] = path
        self.wastes.append(waste)
        return waste

    # ---------- views ----------
    def plot_view(self, p):
        got = {m: t for (i, m), t in self.plan.items() if i == p["id"]}
        covered = sum(t / D.MATERIALS[m]["dose"] for m, t in got.items())
        risk = round(self.risk(p), 1)
        status = ("covered" if covered >= p["trees"] - 1e-3 else "partial" if covered > 1e-3
                  else "high" if risk >= 75 else "low")
        options = {m: o for (i, m), o in self.options.items() if i == p["id"]}
        in_stock = [m for m in options if self.stock(m) > EPS] or list(options)
        heat, rain = self.climate(p)
        # the material it mostly receives, otherwise the best one it could get
        best = max(got, key=got.get) if got else max(in_stock, key=lambda m: options[m]["net"])
        reason = ("served" if covered > 1e-3 else
                  "cost_exceeds_benefit" if options[best]["net"] <= 0 else "others_first")
        return {
            **{k: p[k] for k in ("id", "farmer", "lat", "lon", "soil", "hectares", "trees")},
            "soil_label": D.SOILS[p["soil"]]["label"], "km": road_km(p), "risk": risk,
            "heat": heat, "rain_deficit": rain,
            "soil_vulnerability": D.SOILS[p["soil"]]["vulnerability"],
            "status": status, "reason": reason, "tonnes": round(sum(got.values()), 2),
            "trees_covered": int(covered + 1e-3),
            "received": [{"material": m, "label": D.MATERIALS[m]["label"], "tonnes": round(t, 2)}
                         for m, t in got.items()],
            "best": {"material": best, "label": D.MATERIALS[best]["label"],
                     "benefit_tnd_t": round(options[best]["kg"] * D.OLIVE_PRICE),
                     "cost_tnd_t": round(options[best]["cost"])},
        }

    def _summary(self, plan):
        trees = {p["id"]: 0.0 for p in D.PLOTS}
        for (i, m), t in plan.items():
            trees[i] += t / D.MATERIALS[m]["dose"]
        total = sum(plan.values())
        small = {p["id"] for p in D.PLOTS if p["hectares"] <= D.SMALL_FARM_HA}
        return {
            "kg": round(sum(self.options[k]["kg"] * t for k, t in plan.items())),
            "tonnes": round(total, 2),
            "cost": round(sum(self.options[k]["cost"] * t for k, t in plan.items())),
            "plots_full": sum(trees[p["id"]] >= p["trees"] - 1e-3 for p in D.PLOTS),
            "small_share": round(100 * sum(t for (i, _), t in plan.items() if i in small) / total)
            if total else 0,
        }

    def plot_path(self, plot_id):
        """Nodes that explain one plot, from raw waste to the plot."""
        plot = next(p for p in D.PLOTS if p["id"] == plot_id)
        view = self.plot_view(plot)
        mats = [r["material"] for r in view["received"]] or [view["best"]["material"]]
        path = [f"plot:{plot_id}", f"soil:{plot['soil']}"]
        for m in mats:
            path.append(f"material:{m}")
            for t in self.g.predecessors(f"material:{m}"):
                path.append(t)
                if t.startswith("treatment:"):
                    path += [w for w in self.g.predecessors(t) if not self.g.nodes[w].get("added")]
        return path

    def graph_view(self):
        """About 20 nodes: base knowledge, last 3 wastes, the plots being discussed."""
        recent = [w["node"] for w in self.wastes[-3:]]
        keep = [n for n, a in self.g.nodes(data=True)
                if a["type"] in ("treatment", "material", "soil", "study")
                or (a["type"] == "waste" and not a.get("added"))]
        keep += recent
        keep += {r for w in recent for r in self.g.successors(w) if r.startswith("rule:")}
        plots = [f"plot:{i}" for i in self.focus]
        served = {}
        for (i, _), t in self.plan.items():
            served[i] = served.get(i, 0) + t
        for i in sorted(served, key=served.get, reverse=True):
            if len(keep) + len(plots) >= 19:
                break
            if f"plot:{i}" not in plots:
                plots.append(f"plot:{i}")
        sub = self.g.subgraph(keep + plots)
        views = {f"plot:{p['id']}": self.plot_view(p) for p in D.PLOTS if f"plot:{p['id']}" in plots}
        nodes = []
        for n, a in sub.nodes(data=True):
            node = {"id": n, **a}
            if n in views:
                node.update(status=views[n]["status"], risk=views[n]["risk"], sub=views[n]["farmer"])
            if a["type"] == "material":
                node["sub"] = f"{fr(round(self.stock(n.split(':', 1)[1]), 2))} t"
            nodes.append(node)
        return {"nodes": nodes,
                "links": [{"source": s, "target": t, **a} for s, t, a in sub.edges(data=True)]}

    def state(self):
        return {
            "settings": {"budget": self.budget, "drought": self.drought,
                         "fitoura_stock": self.base_stock["composted_fitoura"]},
            "depot": D.DEPOT,
            "plots": [self.plot_view(p) for p in D.PLOTS],
            "materials": [{"id": m, "label": v["label"], "stock": round(self.stock(m), 2),
                           "used": round(sum(t for (_, mm), t in self.plan.items() if mm == m), 2)}
                          for m, v in D.MATERIALS.items()],
            "optimised": self._summary(self.plan),
            "first_come": self._summary(self.first_come),
            "harvests": D.HARVESTS_COUNTED,
            "wastes": self.wastes,
            "graph": self.graph_view(),
        }


def fr(n):
    """French number: 2.5 -> 2,5 and 20.0 -> 20"""
    return f"{n:g}".replace(".", ",")
