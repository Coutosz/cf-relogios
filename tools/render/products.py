"""
CF Relógios — illustrative watch definitions for the Blender studio (tools/render/studio.py).

Every watch is ORIGINAL and UNBRANDED: generic case, dial, applied indices and hands built
procedurally. No logos, no text on the dial, no third-party signature shapes.
Each entry follows the visual description of the product in scripts/seed-data.ts.

Colors are LINEAR RGB (what Blender's shader inputs expect).
"""

# Metal tones (base color of a fully metallic surface).
STEEL = (0.62, 0.62, 0.64)
GOLD = (0.95, 0.76, 0.47)  # champagne gold tone
ROSE = (0.93, 0.58, 0.47)
GRAPHITE = (0.20, 0.20, 0.21)
BLACK_PVD = (0.048, 0.048, 0.052)

PRODUCTS = {
    # Mostrador negro profundo, caixa em tom dourado, pulseira de couro preta.
    # Índices finos, ponteiros alongados.
    "ebano": {
        "diameter": 40.0,
        "height": 9.2,
        "case": GOLD,
        "bezel": {"kind": "polished", "width": 1.6},
        "dial": {"kind": "lacquer", "color": (0.004, 0.004, 0.005)},
        "indices": {"kind": "baton", "metal": GOLD, "length": 3.6, "width": 0.55, "double12": True},
        "track": {"kind": "ticks", "color": (0.55, 0.45, 0.28), "width": 0.12},
        "hands": {"kind": "dauphine", "metal": GOLD, "scale": 1.06},
        "seconds": {"metal": GOLD},
        "strap": {"kind": "leather", "color": (0.0042, 0.0042, 0.0045), "stitch": (0.011, 0.011, 0.011), "width": 20.0},
    },
    # Mostrador marfim, caixa em tom aço, couro marrom.
    "marfim": {
        "diameter": 39.0,
        "height": 9.6,
        "case": STEEL,
        "bezel": {"kind": "polished", "width": 1.8},
        "dial": {"kind": "eggshell", "color": (0.78, 0.70, 0.55)},
        "indices": {"kind": "baton", "metal": STEEL, "length": 3.2, "width": 0.7, "double12": False},
        "track": {"kind": "railway", "color": (0.10, 0.09, 0.08), "width": 0.11},
        "hands": {"kind": "leaf", "metal": STEEL, "scale": 1.0},
        "seconds": {"metal": STEEL},
        "strap": {"kind": "leather", "color": (0.115, 0.048, 0.020), "stitch": (0.30, 0.22, 0.14), "width": 20.0},
    },
    # Mostrador azul profundo, luneta graduada, pulseira articulada em tom aço; ponteiros generosos.
    "atlantico": {
        "diameter": 41.0,
        "height": 12.0,
        "case": STEEL,
        "bezel": {"kind": "diver", "width": 3.0, "insert": (0.006, 0.016, 0.055), "marks": (0.80, 0.82, 0.84)},
        "dial": {"kind": "sunburst", "color": (0.012, 0.045, 0.16)},
        "indices": {"kind": "lume", "metal": STEEL, "length": 3.8, "width": 1.5, "lume": (0.80, 0.82, 0.78)},
        "track": {"kind": "ticks", "color": (0.75, 0.78, 0.82), "width": 0.14},
        "hands": {"kind": "sword", "metal": STEEL, "scale": 1.0, "lume": (0.80, 0.82, 0.78)},
        "seconds": {"metal": STEEL, "lume": (0.80, 0.82, 0.78)},
        "strap": {"kind": "bracelet", "metal": STEEL, "pieces": 3, "width": 20.0, "pitch": 7.0, "fractions": [0.32, 0.36, 0.32]},
    },
    # Caixa em tom grafite, mostrador preto fosco, pulseira de borracha. Monocromático.
    "basalto": {
        "diameter": 42.0,
        "height": 12.4,
        "case": GRAPHITE,
        "case_rough": 0.34,
        "bezel": {"kind": "notched", "width": 2.8},
        "dial": {"kind": "matte", "color": (0.012, 0.012, 0.013)},
        "indices": {"kind": "lume", "metal": GRAPHITE, "length": 3.6, "width": 1.6, "lume": (0.30, 0.31, 0.30)},
        "track": {"kind": "ticks", "color": (0.22, 0.22, 0.22), "width": 0.14},
        "hands": {"kind": "sword", "metal": GRAPHITE, "scale": 1.0, "lume": (0.32, 0.33, 0.32)},
        "seconds": {"metal": GRAPHITE},
        "strap": {"kind": "rubber", "color": (0.006, 0.006, 0.0065), "width": 22.0},
    },
    # Mostrador branco, caixa fina em tom aço, marcações mínimas, pulseira de malha em tom aço.
    "linha": {
        "diameter": 38.0,
        "height": 7.0,
        "case": STEEL,
        "bezel": {"kind": "polished", "width": 1.1},
        "dial": {"kind": "matte", "color": (0.86, 0.86, 0.84)},
        "indices": {"kind": "printed", "color": (0.02, 0.02, 0.02), "length": 2.8, "width": 0.3, "only_quarters": False},
        "track": None,
        "hands": {"kind": "stick", "metal": (0.03, 0.03, 0.03), "painted": True, "scale": 1.0},
        "seconds": {"metal": (0.03, 0.03, 0.03), "painted": True},
        "strap": {"kind": "mesh", "metal": STEEL, "width": 18.0},
    },
    # Mostrador grafite acetinado, caixa preta, couro preto. Tom sobre tom.
    "grafite": {
        "diameter": 39.0,
        "height": 8.0,
        "case": BLACK_PVD,
        "case_rough": 0.22,
        "bezel": {"kind": "polished", "width": 1.3},
        "dial": {"kind": "satin", "color": (0.040, 0.040, 0.042)},
        "indices": {"kind": "baton", "metal": BLACK_PVD, "length": 3.4, "width": 0.6, "double12": False},
        "track": {"kind": "ticks", "color": (0.10, 0.10, 0.10), "width": 0.11},
        "hands": {"kind": "stick", "metal": BLACK_PVD, "scale": 1.0},
        "seconds": {"metal": BLACK_PVD},
        "strap": {"kind": "leather", "color": (0.0042, 0.0042, 0.0045), "stitch": (0.009, 0.009, 0.009), "width": 20.0},
    },
    # Mostrador champanhe de brilho suave, caixa e pulseira em tom dourado. Peça-assinatura.
    "ambar": {
        "diameter": 40.0,
        "height": 10.0,
        "case": GOLD,
        "bezel": {"kind": "polished", "width": 2.0},
        "dial": {"kind": "sunburst", "color": (0.55, 0.40, 0.22)},
        "indices": {"kind": "faceted", "metal": GOLD, "length": 3.8, "width": 1.1, "double12": True},
        "track": {"kind": "ticks", "color": (0.30, 0.22, 0.11), "width": 0.11},
        "hands": {"kind": "dauphine", "metal": GOLD, "scale": 1.0},
        "seconds": {"metal": GOLD},
        "strap": {"kind": "bracelet", "metal": GOLD, "pieces": 3, "width": 20.0, "pitch": 5.4, "fractions": [0.26, 0.48, 0.26]},
    },
    # Mostrador azul-noite, caixa em tom rosé, couro azul-marinho.
    "meia-noite": {
        "diameter": 40.0,
        "height": 9.4,
        "case": ROSE,
        "bezel": {"kind": "polished", "width": 1.6},
        "dial": {"kind": "sunburst", "color": (0.006, 0.012, 0.050)},
        "indices": {"kind": "baton", "metal": ROSE, "length": 3.6, "width": 0.6, "double12": True},
        "track": {"kind": "ticks", "color": (0.55, 0.36, 0.30), "width": 0.11},
        "hands": {"kind": "dauphine", "metal": ROSE, "scale": 1.04},
        "seconds": {"metal": ROSE},
        "strap": {"kind": "leather", "color": (0.008, 0.013, 0.040), "stitch": (0.012, 0.018, 0.045), "width": 20.0},
    },
}
