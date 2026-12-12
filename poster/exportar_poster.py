#!/usr/bin/env python3
"""Exporta poster.html para PDF (A2) e PNG (requer playwright + Chrome)."""
from pathlib import Path
from playwright.sync_api import sync_playwright

AQUI = Path(__file__).parent
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 1587, "height": 2245}, device_scale_factor=1.5)
    pg.goto((AQUI / "poster.html").as_uri())
    pg.wait_for_load_state("networkidle")
    pg.pdf(path=str(AQUI / "poster.pdf"), width="420mm", height="594mm", print_background=True)
    pg.screenshot(path=str(AQUI / "poster.png"), full_page=True)
    b.close()
print("poster.pdf e poster.png gerados")
