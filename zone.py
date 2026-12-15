"""Simulated water received by each tree of one field.

Rain is the same for the whole field. A road does not absorb water: part of it runs off
towards the trees on the downhill side. Every constant here is our assumption.
"""
import math

import data as D

WIDTH, HEIGHT = 140, 90   # field size in metres
CELL = 10                 # metres, the pixel size of the sharpest Sentinel-2 bands
ROAD_HALF_WIDTH = 3       # metres
RUNOFF_MAX = 60           # index points right beside the road
RUNOFF_REACH = 12         # metres: the effect is divided by about 2.7 every 12 m
FLAT_SHARE = 0.3          # share that reaches each side when the ground is flat
ENOUGH = 50               # index from which a tree is not a priority


def water(x, y, rain, road, slope, flow):
    """Return (index from 0 to 100, runoff part, distance to the road edge)."""
    x1, y1, x2, y2 = road
    dx, dy = x2 - x1, y2 - y1
    length2 = dx * dx + dy * dy
    t = 0 if length2 == 0 else max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / length2))
    ox, oy = x - (x1 + t * dx), y - (y1 + t * dy)
    dist = math.hypot(ox, oy)
    downhill = 0 if dist == 0 else (ox * math.cos(flow) + oy * math.sin(flow)) / dist
    k = slope / 10
    share = FLAT_SHARE * (1 - k) + k * max(0, downhill)
    edge = max(0, dist - ROAD_HALF_WIDTH)
    runoff = min(100 - rain, RUNOFF_MAX * share * math.exp(-edge / RUNOFF_REACH))
    return rain + runoff, runoff, edge


def analyse(plot, rain_deficit, materials, trees, road, slope, flow_deg, tonnes):
    flow, rain = math.radians(flow_deg), 100 - rain_deficit
    # only a material linked to this soil in the graph
    material = next(m for m in ("composted_fitoura", "palm_mulch") if m in materials)
    dose = D.MATERIALS[material]["dose"]
    out = []
    for i, (x, y) in enumerate(trees):
        w, runoff, edge = water(x, y, rain, road, slope, flow)
        out.append({"index": i, "water": round(w, 1), "runoff": round(runoff, 1),
                    "road_m": round(edge, 1), "needs": w < ENOUGH, "order": None, "treated": False})
    thirsty = sorted((t for t in out if t["needs"]), key=lambda t: (t["water"], t["index"]))
    can_treat = int(tonnes / dose + 1e-6)
    for rank, t in enumerate(thirsty):
        t["order"], t["treated"] = rank + 1, rank < can_treat
    treated = sum(t["treated"] for t in out)
    cells = [{"x": cx, "y": cy,
              "water": round(water(cx + CELL / 2, cy + CELL / 2, rain, road, slope, flow)[0], 1)}
             for cy in range(0, HEIGHT, CELL) for cx in range(0, WIDTH, CELL)]
    return {"plot_id": plot["id"], "farmer": plot["farmer"],
            "soil_label": D.SOILS[plot["soil"]]["label"], "rain": rain, "enough": ENOUGH,
            "material": D.MATERIALS[material]["label"], "dose": dose, "trees": out, "cells": cells,
            "needing": len(thirsty), "treated": treated, "used": round(treated * dose, 2)}
