#!/usr/bin/env python3
"""Gera as figuras PNG do relatório a partir das páginas HTML (requer playwright + Chrome)."""
from pathlib import Path
from playwright.sync_api import sync_playwright

AQUI = Path(__file__).parent
FIG = AQUI.parent / "relatorio" / "figuras"
FIG.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 1300, "height": 900}, device_scale_factor=2)
    pg.goto((AQUI / "comparacao.html").as_uri())
    pg.screenshot(path=str(FIG / "fig_comparacao.png"), full_page=True)
    pg.goto((AQUI / "diagramas.html").as_uri())
    for fid in ["fig-fases", "fig-arquitetura", "fig-camadas"]:
        pg.locator(f"#{fid}").screenshot(path=str(FIG / f"{fid.replace('-', '_')}.png"))
    b.close()
print("Figuras geradas em", FIG)
