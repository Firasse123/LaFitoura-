"""FastAPI routes. Run with ONE worker: the state lives in memory."""
from pathlib import Path
from threading import Lock
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

import data as D
import llm
import zone
from engine import Engine, match_waste, normalise

STATIC = Path(__file__).with_name("static")
app = FastAPI(title="DAWRA")
engine = Engine()
lock = Lock()


class Settings(BaseModel):
    budget: float | None = Field(None, ge=0, le=20000, allow_inf_nan=False)
    fitoura_stock: float | None = Field(None, ge=0, le=200, allow_inf_nan=False)
    drought: bool | None = None


class Waste(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    tonnes: float = Field(gt=0, le=100, allow_inf_nan=False)
    ready: Literal["zarzis"] | None = None

    @field_validator("name")
    @classmethod
    def clean(cls, v):
        v = " ".join(v.split())
        if not v:
            raise ValueError("empty name")
        return v


class Explain(BaseModel):
    plot_id: int
    compare_plot_id: int
    language: Literal["fr", "derja"] = "fr"


Metre = Annotated[float, Field(ge=-20, le=160, allow_inf_nan=False)]


class Zone(BaseModel):
    plot_id: int
    trees: list[tuple[Metre, Metre]] = Field(max_length=60)
    road: tuple[Metre, Metre, Metre, Metre]
    slope: float = Field(ge=0, le=10, allow_inf_nan=False)
    flow: float = Field(ge=0, le=360, allow_inf_nan=False)
    tonnes: float = Field(ge=0, le=100, allow_inf_nan=False)


@app.get("/api/state")
def get_state():
    with lock:
        return engine.state()


@app.post("/api/settings")
def post_settings(body: Settings):
    with lock:
        engine.update_settings(**body.model_dump())
        return engine.state()


@app.post("/api/waste")
def post_waste(body: Waste):
    # A batch counts as ready only if it is named as the Zarzis compost and nothing else.
    ready = body.ready == "zarzis" and normalise(body.name) in ("compost de zarzis", "compost zarzis")
    family, ask_llm = match_waste(body.name)
    if ask_llm and not ready:
        family = llm.propose_family(body.name)
    with lock:
        waste = engine.add_waste(body.name, body.tonnes, family, ready)
        return {"waste": waste, "state": engine.state()}


@app.post("/api/explain")
def post_explain(body: Explain):
    with lock:
        plots = {p["id"]: p for p in engine.state()["plots"]}
        ids = [body.plot_id, body.compare_plot_id]
        if any(i not in plots for i in ids):
            raise HTTPException(404, "Parcelle inconnue")
        if ids[0] == ids[1]:
            raise HTTPException(422, "Choisissez deux parcelles différentes")
        engine.focus = ids
        keys = ("id", "farmer", "soil", "soil_label", "risk", "km", "trees", "trees_covered",
                "tonnes", "received", "reason", "best")
        facts = {"plots": [{k: plots[i][k] for k in keys} for i in ids]}
        out = {"path": engine.plot_path(ids[0]), "compare_path": engine.plot_path(ids[1]),
               "facts": facts, "state": engine.state()}
    out["text"], out["source"] = llm.explain(facts, body.language)
    return out


@app.post("/api/zone")
def post_zone(body: Zone):
    """Water per tree inside one field. It reads the state and never changes the plan."""
    plot = next((p for p in D.PLOTS if p["id"] == body.plot_id), None)
    if plot is None:
        raise HTTPException(404, "Parcelle inconnue")
    with lock:
        deficit, materials = engine.climate(plot)[1], engine.compatible(plot)
    return zone.analyse(plot, deficit, materials, body.trees, body.road, body.slope, body.flow, body.tonnes)


@app.post("/api/reset")
def post_reset():
    with lock:
        engine.reset()
        return engine.state()


PAGES = {"/": "accueil", "/risque": "risque", "/zone": "zone", "/graphe": "graphe", "/plan": "plan",
         "/dechets": "dechets", "/methode": "methode"}


def _page(name):
    return lambda: FileResponse(STATIC / "pages" / f"{name}.html", headers={"Cache-Control": "no-cache"})


for _path, _name in PAGES.items():
    app.add_api_route(_path, _page(_name), include_in_schema=False)


@app.middleware("http")
async def fresh_assets(request, call_next):
    """Browsers must recheck our files, so a fix is visible after a simple reload."""
    response = await call_next(request)
    if request.url.path.startswith("/static/"):
        response.headers["Cache-Control"] = "no-cache"
    return response


app.mount("/static", StaticFiles(directory=STATIC), name="static")
