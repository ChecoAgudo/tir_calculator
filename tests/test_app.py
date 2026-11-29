import unittest

from app import resolver_ejercicio, validar_datos


class ResolverEjercicioTests(unittest.TestCase):
    def test_resuelve_tir_y_van_a_tmar(self):
        resultado = resolver_ejercicio(
            "simple",
            [{"nombre": "Proyecto A", "flujos": [-1000, 1000, 250]}],
            0.1,
        )

        self.assertAlmostEqual(resultado["tir"][0], 0.20710678, places=6)
        self.assertAlmostEqual(resultado["van_a_tmar"], 115.70, places=2)
        self.assertTrue(
            any("VAN(10.00 %)" in paso["contenido"] for paso in resultado["pasos"])
        )

    def test_compara_alternativas_incrementales(self):
        resultado = resolver_ejercicio(
            "incremental",
            [
                {"nombre": "A", "flujos": [-1000, 600, 600]},
                {"nombre": "B", "flujos": [-1500, 1000, 1000]},
            ],
            0.1,
        )

        self.assertEqual(resultado["tipo_analisis"], "incremental")
        self.assertIn("B", resultado["respuesta_final"])
        self.assertTrue(resultado["pasos_incremental"])

    def test_detecta_tir_multiple_y_muestra_comprobaciones(self):
        resultado = resolver_ejercicio(
            "simple",
            [{"nombre": "Mixto", "flujos": [-100, 230, -132]}],
            None,
        )

        self.assertEqual(resultado["tir"], [0.1, 0.2])
        self.assertEqual(
            resultado["pasos"][-1]["titulo"],
            "6. Verificar las tasas encontradas",
        )
        self.assertIn("VAN(10.00 %)", resultado["pasos"][-1]["contenido"])

    def test_rechaza_flujo_no_numerico_y_tmar_invalida(self):
        with self.assertRaisesRegex(ValueError, "debe ser numérico"):
            validar_datos(
                "simple",
                [{"nombre": "A", "flujos": [-1000, None]}],
                None,
            )
        with self.assertRaisesRegex(ValueError, "mayor que -100%"):
            validar_datos(
                "simple",
                [{"nombre": "A", "flujos": [-1000, 1200]}],
                -1,
            )

    def test_exige_tmar_para_analisis_incremental(self):
        with self.assertRaisesRegex(ValueError, "requiere una TMAR"):
            resolver_ejercicio(
                "incremental",
                [
                    {"nombre": "A", "flujos": [-100, 150]},
                    {"nombre": "B", "flujos": [-150, 200]},
                ],
                None,
            )


if __name__ == "__main__":
    unittest.main()
