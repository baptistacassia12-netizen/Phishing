"""Testes unitários do detetor.  Executar:  python -m unittest -v"""
import unittest
from pathlib import Path

import detetor_phishing as dp

AMOSTRAS = Path(__file__).parent / "amostras"


def codigos(rel):
    return {s.codigo for s in rel.sinais}


class TestUtilitarios(unittest.TestCase):
    def test_levenshtein(self):
        self.assertEqual(dp.levenshtein("aurora", "aurora"), 0)
        self.assertEqual(dp.levenshtein("aurora", "aur0ra"), 1)
        self.assertEqual(dp.levenshtein("", "abc"), 3)

    def test_dominio_registavel(self):
        self.assertEqual(dp.dominio_registavel("app.nuvemdrive.com"), "nuvemdrive.com")
        self.assertEqual(dp.dominio_registavel("www.exemplo.com.pt"), "exemplo.com.pt")

    def test_imitacao(self):
        self.assertEqual(dp.parece_imitacao("bancoaur0ra.pt"), "bancoaurora.pt")
        self.assertEqual(dp.parece_imitacao("bancoaurora-alertas.xyz"), "bancoaurora.pt")
        self.assertIsNone(dp.parece_imitacao("bancoaurora.pt"))   # o próprio domínio
        self.assertIsNone(dp.parece_imitacao("wikipedia.org"))    # sem relação


class TestURLs(unittest.TestCase):
    def test_url_legitima_sem_sinais(self):
        r = dp.analisar_url_isolado("https://www.bancoaurora.pt/")
        self.assertEqual(r.pontuacao, 0)
        self.assertEqual(r.nivel, "BAIXO")

    def test_ip(self):
        self.assertIn("url_ip", codigos(dp.analisar_url_isolado("http://10.0.0.5/login")))

    def test_punycode(self):
        self.assertIn("url_punycode", codigos(dp.analisar_url_isolado("https://xn--bnco-xyz.com")))

    def test_arroba(self):
        self.assertIn("url_arroba", codigos(dp.analisar_url_isolado("https://bancoaurora.pt@1.2.3.4/")))

    def test_subdominios(self):
        r = dp.analisar_url_isolado("http://bancoaurora.pt.a.b.mau.info/")
        self.assertIn("url_subdominios", codigos(r))

    def test_ignora_mailto(self):
        self.assertEqual(dp.analisar_url_isolado("mailto:a@b.pt").pontuacao, 0)


class TestEmails(unittest.TestCase):
    def test_legitimos_baixo_risco(self):
        for f in ["L01_banco_extrato", "L02_correios_encomenda", "L10_amigo_texto"]:
            self.assertEqual(dp.analisar_email(AMOSTRAS / f"{f}.eml").nivel, "BAIXO", f)

    def test_phishing_classico_alto(self):
        r = dp.analisar_email(AMOSTRAS / "P01_banco_conta_bloqueada.eml")
        self.assertEqual(r.nivel, "ALTO")
        self.assertTrue({"autenticacao_falhou", "link_texto_diferente",
                         "dominio_semelhante", "urgencia"} <= codigos(r))

    def test_bec_sem_links(self):
        r = dp.analisar_email(AMOSTRAS / "P07_bec_transferencia.eml")
        self.assertIn("reply_to_diferente", codigos(r))
        self.assertEqual(r.nivel, "ALTO")

    def test_anexo_dupla_extensao(self):
        r = dp.analisar_email(AMOSTRAS / "P04_fatura_anexo_html.eml")
        self.assertIn("anexo_perigoso", codigos(r))

    def test_pontuacao_limitada(self):
        for f in AMOSTRAS.glob("*.eml"):
            self.assertLessEqual(dp.analisar_email(f).pontuacao, 100)

    def test_limitacao_conhecida_conta_comprometida(self):
        # Documenta um falso negativo esperado (ver relatório, secção de limitações)
        r = dp.analisar_email(AMOSTRAS / "P08_conta_comprometida.eml")
        self.assertNotEqual(r.nivel, "ALTO")


if __name__ == "__main__":
    unittest.main()
