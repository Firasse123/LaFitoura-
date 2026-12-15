"""Simulated data for DAWRA: one user, eight lots in four regions. The lots are not real farms."""

import math

# ---------- risk ----------
WEIGHTS = {"heat": 0.40, "rain": 0.35, "soil": 0.25}   # our assumptions
DROUGHT = {"heat": 14, "rain_deficit": 16}             # points added by the drought button
HIGH_RISK = 75

# sandy, saline and loamy come from the project brief; clay and limestone are our assumptions
SOILS = {
    "sandy": {"label": "Sol sableux", "vulnerability": 90},
    "saline": {"label": "Sol salin", "vulnerability": 75},
    "limestone": {"label": "Sol calcaire", "vulnerability": 60},
    "clay": {"label": "Sol argileux", "vulnerability": 40},
    "loamy": {"label": "Sol limoneux", "vulnerability": 30},
}

# ---------- regions: the heat and rain scores are our assumptions, drier towards the south ----------
def _mercator(lon, lat):
    return math.radians(lon), math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def _place(lon, lat, centre, km, ratio):
    """Position in percent inside a satellite picture `km` wide centred on `centre`."""
    (x, y), (cx, cy) = _mercator(lon, lat), _mercator(*centre)
    width = km / 6378.137 / math.cos(math.radians(centre[1]))
    return [round(50 + 100 * (x - cx) / width, 1), round(50 - 100 * (y - cy) / (width * ratio), 1)]


_COUNTRY = ((10.55, 34.75), 235, 1000 / 640)
REGIONS = {
    "sousse": {"label": "Sousse", "centre": (10.50, 35.80), "heat": 70, "rain_deficit": 62},
    "sfax": {"label": "Sfax", "centre": (10.58, 34.85), "heat": 78, "rain_deficit": 76},
    "djerba": {"label": "Djerba", "centre": (10.90, 33.80), "heat": 84, "rain_deficit": 86},
    "zarzis": {"label": "Zarzis", "centre": (11.02, 33.50), "heat": 88, "rain_deficit": 90},
}
for _r in REGIONS.values():
    _r["pos"] = _place(*_r["centre"], *_COUNTRY)

# ---------- one lot, in metres ----------
WIDTH, HEIGHT = 160, 140
SLOPE = 5                  # percent
NEAR_ROAD = 15             # metres
ROAD_HALF_WIDTH = 4
RUNOFF_MAX = 60            # index points right beside the road, our assumption
RUNOFF_REACH = 12          # metres: the effect is divided by about 2.7 every 12 m, our assumption
FLAT_SHARE = 0.3           # share that reaches each side when the ground is flat
MAX_TREES = 60

# Three shapes: corners, road, and flow direction in degrees (90 = down, 270 = up)
_TOP = ([(10, 18), (151, 22), (146, 134), (14, 131)], [0, 10, 160, 14], 90)
_BOTTOM = ([(13, 7), (147, 5), (152, 118), (8, 122)], [0, 130, 160, 126], 270)
_SLANT = ([(8, 13), (152, 37), (147, 134), (13, 134)], [0, 4, 160, 30], 90)
# id: region, soil, longitude and latitude of the satellite picture, shape
LOTS = {
    "A": ("sousse", "loamy", (10.42, 35.88), _TOP),
    "B": ("sousse", "clay", (10.56, 35.75), _SLANT),
    "C": ("sfax", "sandy", (10.50, 34.93), _BOTTOM),
    "D": ("sfax", "limestone", (10.66, 34.80), _TOP),
    "E": ("zarzis", "sandy", (11.06, 33.55), _SLANT),
    "F": ("zarzis", "saline", (10.95, 33.45), _TOP),
    "G": ("djerba", "limestone", (10.98, 33.81), _BOTTOM),
    "H": ("djerba", "sandy", (10.80, 33.78), _TOP),
}
LOT_POS = {i: _place(*at, REGIONS[region]["centre"], 44, 0.64) for i, (region, _, at, _) in LOTS.items()}

# ---------- materials: uplift is the estimated gain on each soil ----------
MATERIALS = {
    "zarzis_multi_compost": {"label": "Compost de Zarzis", "dose": 0.18, "evidence": "étude de Zarzis",
                             "uplift": {"sandy": 0.40, "loamy": 0.08}},
    "composted_fitoura": {"label": "Compost de fitoura", "dose": 0.18, "evidence": "hypothèse",
                          "uplift": {"sandy": 0.25, "limestone": 0.15, "clay": 0.08, "loamy": 0.05}},
    "composted_manure": {"label": "Fumier composté", "dose": 0.18, "evidence": "hypothèse",
                         "uplift": {"sandy": 0.22, "limestone": 0.14, "clay": 0.07, "loamy": 0.06}},
    "plant_compost": {"label": "Compost végétal", "dose": 0.18, "evidence": "hypothèse",
                      "uplift": {"sandy": 0.20, "limestone": 0.12, "clay": 0.10, "loamy": 0.06}},
    "almond_shell_biochar": {"label": "Biochar de coques", "dose": 0.05, "evidence": "hypothèse",
                             "uplift": {"sandy": 0.10, "limestone": 0.06, "clay": 0.04}},
    "wood_mulch": {"label": "Paillis de bois", "dose": 0.06, "evidence": "hypothèse",
                   "uplift": {"sandy": 0.09, "saline": 0.08, "clay": 0.06, "loamy": 0.04}},
    "palm_mulch": {"label": "Paillis de palme", "dose": 0.06, "evidence": "hypothèse",
                   "uplift": {"saline": 0.12, "sandy": 0.08, "limestone": 0.07}},
}

STUDY = {
    "id": "study:zarzis", "label": "Rajhi et al., 2023",
    "detail": "Oliveraie pluviale près de Zarzis, 180 kg de compost par arbre. "
              "Deux ans après : olives environ 40 % plus lourdes, rameaux environ 15 % plus longs.",
}

TREATMENTS = {
    "composting": {"label": "Compostage", "yield": 0.50, "months": 3},
    "pyrolysis": {"label": "Pyrolyse", "yield": 0.30, "months": 3},
    "shredding": {"label": "Broyage et séchage", "yield": 0.90, "months": 3},
}

# The rules here decide what is allowed. The LLM can only name a family.
FAMILIES = {
    "olive_pomace": {"label": "grignons d'olive", "allowed": True,
                     "treatment": "composting", "material": "composted_fitoura"},
    "plant_organic": {"label": "déchet végétal", "allowed": True,
                      "treatment": "composting", "material": "plant_compost"},
    "manure": {"label": "fumier", "allowed": True,
               "treatment": "composting", "material": "composted_manure"},
    "wood": {"label": "bois et rameaux", "allowed": True,
             "treatment": "shredding", "material": "wood_mulch"},
    "nut_shell": {"label": "coques et noyaux", "allowed": True,
                  "treatment": "pyrolysis", "material": "almond_shell_biochar"},
    "palm": {"label": "palmes", "allowed": True,
             "treatment": "shredding", "material": "palm_mulch"},
    "margine": {"label": "margine brute", "allowed": False, "rule": "Margine brute interdite",
                "reason": "La margine brute est acide et riche en polyphénols : "
                          "elle n'est jamais mise au pied des arbres."},
    "salty": {"label": "déchet salé", "allowed": False, "rule": "Risque de sel",
              "reason": "Ce déchet peut apporter du sel et abîmer le sol."},
    "toxic": {"label": "déchet dangereux", "allowed": False, "rule": "Déchet dangereux",
              "reason": "Ce déchet peut contaminer le sol, l'eau ou les olives."},
    "inert": {"label": "déchet non organique", "allowed": False, "rule": "Non organique",
              "reason": "Ce déchet ne nourrit pas le sol et peut le polluer."},
    "unknown": {"label": "déchet inconnu", "allowed": False, "rule": "Analyse requise",
                "reason": "Déchet inconnu : analyse en laboratoire requise avant tout usage."},
}

# Blocked names are always tested first. Written without accents, in lower case.
BLOCKED_NAMES = {
    "margine": ["margine", "margines", "marjine", "morjine", "omw", "eau de vegetation"],
    "toxic": ["huile", "huiles", "oil", "zit", "pile", "piles", "batterie", "batteries", "pesticide",
              "pesticides", "herbicide", "insecticide", "peinture", "solvant", "essence", "gasoil",
              "mazout", "petrole", "javel", "detergent", "lessive", "savon", "medicament",
              "medicaments", "hopital", "medical", "amiante", "mercure", "plomb", "arsenic",
              "cyanure", "chimique", "chimiques", "toxique", "toxiques", "acide", "goudron",
              "radioactif", "uranium", "boue", "boues", "cendre", "cendres", "cigarette",
              "cigarettes", "megot", "megots", "pneu", "pneus", "electronique", "telephone",
              "ordinateur", "phosphogypse", "viande", "cadavre", "bois traite"],
    "salty": ["sel", "sale", "sales", "salee", "salees", "saumure", "algue", "algues", "seaweed",
              "posidonie", "eau de mer", "poisson", "poissons", "melh"],
    "inert": ["plastique", "plastiques", "plastic", "verre", "metal", "metaux", "fer", "aluminium",
              "canette", "canettes", "bouteille", "bouteilles", "beton", "gravats", "brique",
              "textile", "vetement", "vetements", "polystyrene", "sac", "sacs", "nylon",
              "papier", "carton", "cartons"],
}

ALLOWED_NAMES = {
    "olive_pomace": ["fitoura", "grignon", "grignons", "pomace"],
    "nut_shell": ["coque d amande", "coques d amande", "coques d amandes", "coque d amandes",
                  "coquille d amande", "coquilles d amandes", "coque de noix", "coques de noix",
                  "coques de pistache", "coques de pistaches", "noyau", "noyaux", "almond shells"],
    "palm": ["palme", "palmes", "palmier", "palmiers", "jrid", "djerid"],
    "manure": ["fumier", "fumiers", "crottin", "fiente", "fientes", "ghobar"],
    "wood": ["rameau", "rameaux", "branche", "branches", "sciure", "bois de taille"],
    "plant_organic": ["marc de cafe", "marc", "epluchure", "epluchures", "feuille", "feuilles",
                      "paille", "foin", "herbe", "herbes", "gazon", "tonte", "fruit", "fruits",
                      "legume", "legumes", "coffee grounds", "the infuse", "feuilles de the", "figuier"],
}

# Words that may go with an allowed name. Any other extra word means "unknown".
HARMLESS_WORDS = set("""
a au aux avec d de des du en et l la le les mes mon ma nos notre un une vos votre
dechet dechets reste restes residu residus brut brute bruts brutes frais fraiche fraiches
sec seche seches secs vert verte vertes verts broye broyes broyee broyees mort mortes morte
olive olives olivier oliviers cafe cafes the orange oranges citron citrons tomate tomates
pomme pommes terre banane bananes datte dattes abricot abricots peche peches figue figues
grenade grenades pasteque melon raisin raisins carotte carottes oignon oignons
ble orge avoine amande amandes noix pistache pistaches mouton moutons vache vaches
cheval chevaux poule poules volaille lapin lapins chevre brebis jardin cuisine maison ferme huilerie
taille arbre arbres agneau cafeteria marche bois
""".split())

# Wastes shown in the complete graph: label, family
CATALOGUE = [
    ("Fitoura", "olive_pomace"),
    ("Fumier de mouton", "manure"),
    ("Épluchures de légumes", "plant_organic"),
    ("Feuilles d'olivier", "plant_organic"), ("Marc de raisin", "plant_organic"),
    ("Paille", "plant_organic"), ("Tonte de gazon", "plant_organic"),
    ("Coques d'amande", "nut_shell"), ("Noyaux d'olive", "nut_shell"), ("Noyaux de datte", "nut_shell"),
    ("Rameaux de taille", "wood"), ("Sciure de bois", "wood"),
    ("Palmes sèches", "palm"),
    ("Saumure", "salty"),
    ("Huile de moteur", "toxic"), ("Plastique", "inert"),
]

# Left out of the graph on purpose: the user adds them
TO_ADD = ["Marc de café", "Coques de pistache", "Fientes de volaille", "Margine brute", "Algues salées", "Cendres"]

# Words that name a soil in a question, without accents
SOIL_WORDS = {
    "sandy": ["sableux", "sableuse", "sabuleux", "sabuleuse", "sablonneux", "sable", "sandy", "ramli", "ramliya"],
    "saline": ["salin", "saline", "salins", "sale", "salee", "sel", "mel7a", "malha"],
    "limestone": ["calcaire", "calcaires", "calcareux", "kalsiya"],
    "clay": ["argileux", "argileuse", "argile", "clay", "tin"],
    "loamy": ["limoneux", "limoneuse", "limon", "loamy"],
}
