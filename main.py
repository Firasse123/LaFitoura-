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
from engine import Engine, match_waste, normalise

STATIC = Path(__file__).with_name("static")
app = FastAPI(title="LaFitoura")
engine = Engine()
lock = Lock()


X = Annotated[float, Field(ge=0, le=D.WIDTH, allow_inf_nan=False)]
Y = Annotated[float, Field(ge=0, le=D.HEIGHT, allow_inf_nan=False)]
LotId = Literal["A", "B", "C", "D", "E", "F", "G", "H"]


class Settings(BaseModel):
    drought: bool | None = None
    road: tuple[X, Y, X, Y] | None = None
    slope: float | None = Field(None, ge=0, le=10, allow_inf_nan=False)
    flow: float | None = Field(None, ge=0, le=360, allow_inf_nan=False)
    lot_id: LotId | None = None
    soil: Literal["sandy", "saline", "limestone", "clay", "loamy"] | None = None
    trees: list[tuple[X, Y]] | None = Field(None, max_length=D.MAX_TREES)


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


class Question(BaseModel):
    question: str = Field(min_length=2, max_length=300)


class Explain(BaseModel):
    lot_id: LotId
    compare_lot_id: LotId
    language: Literal["fr", "derja"] = "fr"


@app.get("/api/state")
def get_state():
    with lock:
        return engine.state()


@app.post("/api/settings")
def post_settings(body: Settings):
    with lock:
        engine.update(**body.model_dump())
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
        facts, state = {"dechet": engine.waste_facts(waste["node"])}, engine.state()
    text, source = llm.answer(f"Quels sols conviennent à ce déchet : {body.name} ?", facts)
    return {"waste": waste, "state": state, "text": text, "source": source}


@app.post("/api/ask")
def post_ask(body: Question):
    """The graph gives the facts, the LLM only puts them into words."""
    with lock:
        soils, waste, missing = engine.find(body.question)
        wastes = {a["label"]: n for n, a in engine.g.nodes(data=True) if a["type"] == "waste"}
    if not (soils or waste or missing):
        soils, waste = llm.pick_topic(body.question, wastes)
    if missing:
        return {"soils": [], "waste": None, "missing": missing, "source": "fixed",
                "text": f"« {missing} » n'est pas encore dans le graphe. Ajoutez ce déchet pour voir les sols qui lui conviennent."}
    if not (soils or waste):
        return {"soils": [], "waste": None, "missing": None, "source": "fixed",
                "text": "Nommez un sol (sableux, salin, calcaire, argileux ou limoneux) ou un déchet, par exemple : "
                        "quels déchets pour un sol sableux ?"}
    with lock:
        if waste and waste not in engine.g:      # the app was reset meanwhile
            raise HTTPException(409, "Le graphe a changé, reposez la question")
        facts = {"dechet": engine.waste_facts(waste, soils)} if waste else {"sols": [engine.soil_facts(s) for s in soils]}
    text, source = llm.answer(body.question, facts)
    return {"soils": soils, "waste": waste, "missing": None, "text": text, "source": source}


@app.post("/api/explain")
def post_explain(body: Explain):
    if body.lot_id == body.compare_lot_id:
        raise HTTPException(422, "Choisissez deux lots différents")
    with lock:
        lots = [engine.lot_view(i) for i in (body.lot_id, body.compare_lot_id)]
    keys = ("id", "region", "region_label", "climate", "soil", "soil_label", "risk", "high", "near", "far", "advice")
    facts = {"near_m": D.NEAR_ROAD, "lots": [{**{k: v[k] for k in keys}, "trees": len(v["trees"])} for v in lots]}
    text, source = llm.explain(facts, body.language)
    return {"facts": facts, "text": text, "source": source}


@app.post("/api/reset")
def post_reset():
    with lock:
        engine.reset()
        return engine.state()


PAGES = {"/": "accueil", "/risque": "risque", "/graphe": "graphe", "/methode": "methode"}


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
