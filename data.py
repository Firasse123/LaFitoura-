"""Simulated data for DAWRA. Plots, farmers, stocks, prices and costs are NOT real."""

DEPOT = {"name": "Dépôt (simulé)", "lat": 35.872, "lon": 10.528}

# Economic assumptions (TND = Tunisian dinar)
OLIVE_PRICE = 2.0         # TND per kg of olives
TRANSPORT_PER_KM = 1.5    # TND per tonne and per km
APPLICATION_COST = 45.0   # TND per tonne spread on the plot
ROAD_FACTOR = 1.3         # road distance / straight line
HARVESTS_COUNTED = 3
SMALL_FARM_HA = 3.0
SMALL_FARM_SHARE = 0.35

DEFAULT_BUDGET = 2500.0
DEFAULT_STOCK = {
    "composted_fitoura": 20.0,
    "zarzis_multi_compost": 0.0,
    "almond_shell_biochar": 2.0,
    "palm_mulch": 3.0,
}

SOILS = {
    "sandy": {"label": "Sol sableux", "vulnerability": 90},
    "saline": {"label": "Sol salin", "vulnerability": 75},
    "loamy": {"label": "Sol limoneux", "vulnerability": 30},
}

MATERIALS = {
    "composted_fitoura": {
        "label": "Compost de fitoura", "dose": 0.18, "cost": 40,
        "uplift": {"sandy": 0.25, "loamy": 0.05}, "evidence": "hypothèse"},
    "zarzis_multi_compost": {
        "label": "Compost de Zarzis", "dose": 0.18, "cost": 65,
        "uplift": {"sandy": 0.40, "loamy": 0.08}, "evidence": "étude de Zarzis"},
    "almond_shell_biochar": {
        "label": "Biochar d'amande", "dose": 0.05, "cost": 55,
        "uplift": {"sandy": 0.10}, "evidence": "hypothèse"},
    "palm_mulch": {
        "label": "Paillis de palme", "dose": 0.06, "cost": 25,
        "uplift": {"saline": 0.12, "sandy": 0.08}, "evidence": "hypothèse"},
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
                      "treatment": "composting", "material": "composted_fitoura"},
    "manure": {"label": "fumier", "allowed": True,
               "treatment": "composting", "material": "composted_fitoura"},
    "nut_shell": {"label": "coques et noyaux", "allowed": True,
                  "treatment": "pyrolysis", "material": "almond_shell_biochar"},
    "palm": {"label": "palmes", "allowed": True,
             "treatment": "shredding", "material": "palm_mulch"},
    "margine": {"label": "margine brute", "allowed": False, "rule": "Margine brute interdite",
                "reason": "La margine brute est acide et riche en polyphénols : "
                          "elle n'est jamais envoyée sur une parcelle."},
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
    "plant_organic": ["marc de cafe", "marc", "epluchure", "epluchures", "feuille", "feuilles",
                      "paille", "foin", "herbe", "herbes", "gazon", "tonte", "fruit", "fruits",
                      "legume", "legumes", "rameau", "rameaux", "branche", "branches",
                      "coffee grounds", "the infuse", "feuilles de the", "figuier", "sciure"],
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
taille arbre arbres agneau cafeteria marche
""".split())

# Request order: random draw whose result is the median of 2,000 draws, so the
# "first come, first served" comparison is typical and not chosen to flatter us.
# id, farmer, lat, lon, soil, hectares, trees to treat, kg/tree, heat, rain deficit, request order
_ROWS = [
    (1, "Mongi", 35.903, 10.472, "loamy", 4.5, 18, 32, 52, 48, 22),
    (2, "Salha", 35.914, 10.503, "sandy", 2.2, 12, 28, 78, 76, 7),
    (3, "Hedi", 35.889, 10.451, "saline", 5.0, 16, 26, 74, 70, 26),
    (4, "Radhia", 35.926, 10.486, "sandy", 1.8, 10, 30, 84, 80, 3),
    (5, "Nizar", 35.897, 10.541, "loamy", 3.6, 20, 34, 48, 50, 4),
    (6, "Fathi", 35.881, 10.492, "sandy", 6.5, 22, 31, 80, 82, 28),
    (7, "Sami", 35.868, 10.507, "loamy", 4.0, 16, 30, 45, 40, 8),
    (8, "Khadija", 35.931, 10.521, "saline", 2.6, 12, 27, 82, 78, 15),
    (9, "Lotfi", 35.908, 10.437, "sandy", 7.2, 24, 27, 76, 72, 30),
    (10, "Wassila", 35.876, 10.466, "loamy", 2.9, 14, 33, 55, 46, 1),
    (11, "Tarek", 35.858, 10.482, "sandy", 3.8, 18, 29, 79, 74, 6),
    (12, "Ammar", 35.892, 10.517, "sandy", 2.4, 14, 32, 90, 88, 20),
    (13, "Zohra", 35.919, 10.459, "sandy", 2.0, 11, 31, 86, 84, 23),
    (14, "Ridha", 35.862, 10.447, "loamy", 8.0, 26, 35, 50, 44, 16),
    (15, "Moncef", 35.935, 10.463, "saline", 4.8, 15, 25, 80, 76, 13),
    (16, "Jamila", 35.884, 10.424, "sandy", 1.5, 9, 28, 82, 83, 12),
    (17, "Chokri", 35.901, 10.524, "sandy", 5.4, 20, 30, 85, 86, 21),
    (18, "Mabrouka", 35.851, 10.519, "loamy", 2.7, 13, 31, 47, 52, 17),
    (19, "Bechir", 35.826, 10.498, "sandy", 4.2, 17, 36, 60, 56, 2),
    (20, "Naima", 35.812, 10.472, "sandy", 2.3, 12, 37, 62, 54, 19),
    (21, "Habib", 35.803, 10.511, "loamy", 5.8, 21, 33, 50, 42, 9),
    (22, "Samira", 35.819, 10.534, "sandy", 2.8, 13, 35, 58, 60, 14),
    (23, "Kamel", 35.795, 10.484, "saline", 6.0, 18, 29, 61, 58, 10),
    (24, "Latifa", 35.831, 10.456, "sandy", 1.9, 10, 36, 63, 57, 27),
    (25, "Noureddine", 35.787, 10.523, "sandy", 7.5, 25, 34, 57, 55, 29),
    (26, "Hayet", 35.808, 10.441, "loamy", 2.5, 12, 32, 46, 45, 24),
    (27, "Slim", 35.822, 10.423, "sandy", 3.4, 16, 35, 64, 59, 5),
    (28, "Dalila", 35.792, 10.454, "saline", 2.1, 11, 30, 59, 62, 25),
    (29, "Abdelkader", 35.779, 10.497, "sandy", 4.6, 19, 36, 62, 60, 11),
    (30, "Rim", 35.834, 10.537, "sandy", 2.6, 12, 34, 61, 53, 18),
]
_KEYS = ("id", "farmer", "lat", "lon", "soil", "hectares", "trees", "yield_kg_tree",
         "heat", "rain_deficit", "request_order")
PLOTS = [dict(zip(_KEYS, row)) for row in _ROWS]

SOUTH_LAT = 35.84
# Points added to heat and rain deficit when the drought button is on (capped at 100)
DROUGHT = {"south": {"heat": 30, "rain_deficit": 34}, "north": {"heat": 4, "rain_deficit": 4}}
