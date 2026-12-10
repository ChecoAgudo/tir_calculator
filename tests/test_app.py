from io import BytesIO
import unittest
from unittest.mock import patch

import groq_service
from app import app


class ResolverApiTests(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.client = app.test_client()

    def test_pagina_incluye_controles_y_graficos_sin_cdn(self):
        respuesta = self.client.get("/")

        self.assertEqual(respuesta.status_code, 200)
        self.assertIn(b'id="btn-quitar-periodo"', respuesta.data)
        self.assertIn(b'id="unidad-periodo"', respuesta.data)
        self.assertIn(b'data-tab="avanzadas"', respuesta.data)
        self.assertIn(b'id="theme-picker"', respuesta.data)
        self.assertIn(b'data-theme-choice="oscuro"', respuesta.data)
        self.assertIn(b'hero-cashflows.webp', respuesta.data)
        self.assertIn(b'favicon.svg', respuesta.data)
        self.assertIn(b'id="placeholder-imagen-avanzada"', respuesta.data)
        self.assertNotIn(b"Groq", respuesta.data)
        self.assertIn("Registra un incremento o gradiente".encode(), respuesta.data)
        with self.client.get("/static/js/app.js") as script:
            self.assertEqual(script.status_code, 200)
            self.assertIn(b"data-apply-gradient", script.get_data())
            self.assertIn(b"data-salvage-percent", script.get_data())
            self.assertNotIn(b"Groq", script.get_data())
        self.assertNotIn(b"chart.umd.js", respuesta.data)

    def test_endpoint_de_salud_confirma_que_la_app_esta_disponible(self):
        respuesta = self.client.get("/api/salud")

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.get_json(), {"estado": "ok"})

    def test_resuelve_tir_y_muestra_calculo_van_a_tmar(self):
        respuesta = self.client.post("/api/resolver", json={
            "tipo_analisis": "simple",
            "tmar": 0.1,
            "proyectos": [{
                "nombre": "Proyecto A",
                "flujos": [-1000, 1000, 250],
            }],
        })

        self.assertEqual(respuesta.status_code, 200)
        resultado = respuesta.get_json()
        self.assertAlmostEqual(resultado["tir"][0], 0.20710678, places=6)
        self.assertAlmostEqual(resultado["van_a_tmar"], 115.70, places=2)
        self.assertTrue(any("VAN(10.00 %)" in paso["contenido"] for paso in resultado["pasos"]))

    def test_muestra_coeficientes_del_polinomio_como_numeros_legibles(self):
        respuesta = self.client.post("/api/resolver", json={
            "proyectos": [{
                "nombre": "Proyecto largo",
                "flujos": [
                    -350000, 32500, 30700, 28900, 27100, 25300,
                    23500, 21700, 19900, 18100, 366300,
                ],
            }],
        })

        self.assertEqual(respuesta.status_code, 200)
        paso = next(
            paso for paso in respuesta.get_json()["pasos"]
            if paso["titulo"] == "3. Resolver el polinomio de grado n"
        )
        self.assertIn(
            "[-350,000, 32,500, 30,700, 28,900",
            paso["contenido"],
        )
        self.assertIn("x^n a x^0", paso["contenido"])
        self.assertNotIn("np.float64", paso["contenido"])

    def test_agrupa_coeficientes_consecutivos_repetidos(self):
        respuesta = self.client.post("/api/resolver", json={
            "proyectos": [{
                "nombre": "Cuotas iguales",
                "flujos": [-28500, 0, 0, 0] + [950] * 30,
            }],
        })

        self.assertEqual(respuesta.status_code, 200)
        paso = next(
            paso for paso in respuesta.get_json()["pasos"]
            if paso["titulo"] == "3. Resolver el polinomio de grado n"
        )
        self.assertIn(
            "-28,500, 0 (repetido 3 veces), 950 (repetido 30 veces)",
            paso["contenido"],
        )

    def test_resuelve_ejercicio_del_libro_con_gradiente_y_salvamento(self):
        respuesta = self.client.post("/api/resolver", json={
            "tipo_analisis": "simple",
            "tmar": 0.08,
            "proyectos": [{
                "nombre": "Negocio con gradiente",
                "flujos": [-35000, 7800, 8400, 9000, 9600, 16200],
            }],
        })

        self.assertEqual(respuesta.status_code, 200)
        resultado = respuesta.get_json()
        self.assertAlmostEqual(resultado["tir"][0], 0.12369684, places=6)
        self.assertAlmostEqual(resultado["van_a_tmar"], 4650.09, places=2)
        self.assertIn("es conveniente", resultado["respuesta_final"])

    def test_compara_alternativas_incrementales(self):
        respuesta = self.client.post("/api/resolver", json={
            "tipo_analisis": "incremental",
            "tmar": 0.1,
            "proyectos": [
                {"nombre": "A", "flujos": [-1000, 600, 600]},
                {"nombre": "B", "flujos": [-1500, 1000, 1000]},
            ],
        })

        self.assertEqual(respuesta.status_code, 200)
        resultado = respuesta.get_json()
        self.assertEqual(resultado["tipo_analisis"], "incremental")
        self.assertIn("B", resultado["respuesta_final"])
        self.assertTrue(resultado["pasos_incremental"])

    def test_detecta_tir_multiple_y_muestra_comprobaciones(self):
        respuesta = self.client.post("/api/resolver", json={
            "proyectos": [{"nombre": "Mixto", "flujos": [-100, 230, -132]}],
        })

        self.assertEqual(respuesta.status_code, 200)
        resultado = respuesta.get_json()
        self.assertEqual(resultado["tir"], [0.1, 0.2])
        self.assertEqual(resultado["pasos"][-1]["titulo"], "6. Verificar las tasas encontradas")
        self.assertIn("VAN(10.00 %)", resultado["pasos"][-1]["contenido"])

    def test_rechaza_periodos_vacios_y_tmar_invalida(self):
        respuesta_flujo = self.client.post("/api/resolver", json={
            "proyectos": [{"nombre": "A", "flujos": [-1000, None]}],
        })
        respuesta_tmar = self.client.post("/api/resolver", json={
            "tmar": -1,
            "proyectos": [{"nombre": "A", "flujos": [-1000, 1200]}],
        })

        self.assertEqual(respuesta_flujo.status_code, 400)
        self.assertIn("debe ser numérico", respuesta_flujo.get_json()["error"])
        self.assertEqual(respuesta_tmar.status_code, 400)
        self.assertIn("mayor que -100%", respuesta_tmar.get_json()["error"])

    @patch("app.groq_service.analizar_problema")
    def test_analiza_enunciado_y_devuelve_flujos_para_revisar(self, analizar):
        esperado = {
            "tipo_analisis": "simple",
            "unidad_periodo": "anios",
            "tmar": None,
            "resumen": "Proyecto de dos periodos.",
            "proyectos": [{"nombre": "Proyecto A", "flujos": [-1000, 1200]}],
        }
        analizar.return_value = esperado

        respuesta = self.client.post(
            "/api/analizar",
            data={"texto": "Inversión de 1000 y retorno de 1200 en un año."},
        )

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.get_json(), esperado)
        analizar.assert_called_once_with(
            texto="Inversión de 1000 y retorno de 1200 en un año.",
            imagen_bytes=None,
            mime_type=None,
        )

    @patch("app.groq_service.analizar_problema")
    def test_analiza_imagen_sin_requerir_texto(self, analizar):
        analizar.return_value = {
            "tipo_analisis": "simple",
            "unidad_periodo": "anios",
            "tmar": None,
            "resumen": "Problema en imagen.",
            "proyectos": [{"nombre": "Proyecto A", "flujos": [-1000, 1200]}],
        }

        respuesta = self.client.post(
            "/api/analizar",
            data={"imagen": (BytesIO(b"contenido-falso"), "problema.png", "image/png")},
        )

        self.assertEqual(respuesta.status_code, 200)
        analizar.assert_called_once_with(
            texto=None,
            imagen_bytes=b"contenido-falso",
            mime_type="image/png",
        )

    def test_rechaza_imagen_de_tipo_no_admitido(self):
        respuesta = self.client.post(
            "/api/analizar",
            data={"imagen": (BytesIO(b"contenido"), "problema.txt", "text/plain")},
        )

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("JPG, PNG", respuesta.get_json()["error"])

    def test_rechaza_solicitud_de_analisis_vacia(self):
        respuesta = self.client.post("/api/analizar", data={})

        self.assertEqual(respuesta.status_code, 400)
        self.assertIn("enunciado", respuesta.get_json()["error"])

    @patch(
        "app.groq_service.analizar_problema",
        side_effect=groq_service.GroqServiceError("Configura GROQ_API_KEY."),
    )
    def test_expone_error_claro_si_falla_el_analisis(self, analizar):
        respuesta = self.client.post(
            "/api/analizar",
            json={"texto": "Inversión inicial y flujos."},
        )

        self.assertEqual(respuesta.status_code, 502)
        self.assertEqual(respuesta.get_json()["error"], "Configura GROQ_API_KEY.")
        analizar.assert_called_once()

    def test_rechaza_imagen_mayor_al_limite(self):
        respuesta = self.client.post(
            "/api/analizar",
            data={
                "imagen": (
                    BytesIO(b"x" * (4 * 1024 * 1024 + 1)),
                    "problema.png",
                    "image/png",
                )
            },
        )

        self.assertEqual(respuesta.status_code, 413)
        self.assertIn("4 MB", respuesta.get_json()["error"])


if __name__ == "__main__":
    unittest.main()
