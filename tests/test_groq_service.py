import json
import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import groq_service


class FakeCompletions:
    def __init__(self, content):
        self.content = content
        self.request = None

    def create(self, **kwargs):
        self.request = kwargs
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=self.content))]
        )


def resultado_valido():
    return {
        "tipo_analisis": "simple",
        "unidad_periodo": "anios",
        "tmar": 0.1,
        "resumen": "Inversión con un ingreso al final del año.",
        "proyectos": [{"nombre": "Proyecto A", "flujos": [-1000, 1200]}],
    }


class GroqServiceTests(unittest.TestCase):
    def test_extrae_json_desde_texto_y_solicita_formato_json(self):
        completions = FakeCompletions(json.dumps(resultado_valido()))
        cliente = SimpleNamespace(
            chat=SimpleNamespace(completions=completions)
        )
        with patch.object(groq_service, "_cliente", cliente):
            with patch.dict(os.environ, {"GROQ_MODEL": "qwen/test"}):
                resultado = groq_service.analizar_problema(texto="Calcula la TIR.")

        self.assertEqual(resultado["proyectos"][0]["flujos"], [-1000.0, 1200.0])
        self.assertEqual(completions.request["model"], "qwen/test")
        self.assertEqual(completions.request["response_format"], {"type": "json_object"})
        self.assertEqual(
            completions.request["messages"][1]["content"],
            "Calcula la TIR.",
        )

    def test_envia_imagen_codificada_a_groq(self):
        completions = FakeCompletions(json.dumps(resultado_valido()))
        cliente = SimpleNamespace(
            chat=SimpleNamespace(completions=completions)
        )
        with patch.object(groq_service, "_cliente", cliente):
            groq_service.analizar_problema(
                texto="Lee los flujos.",
                imagen_bytes=b"image-data",
                mime_type="image/png",
            )

        contenido = completions.request["messages"][1]["content"]
        self.assertEqual(contenido[0]["text"], "Lee los flujos.")
        self.assertEqual(
            contenido[1]["image_url"]["url"],
            "data:image/png;base64,aW1hZ2UtZGF0YQ==",
        )

    def test_rechaza_flujos_que_no_sean_numericos(self):
        datos = resultado_valido()
        datos["proyectos"][0]["flujos"] = [-1000, None]

        with self.assertRaisesRegex(groq_service.GroqServiceError, "monto numérico"):
            groq_service._validar_resultado(datos)

    def test_informa_cuando_groq_no_identifica_los_datos_con_confianza(self):
        datos = {"error": "No se distingue la inversión inicial."}

        with self.assertRaisesRegex(
            groq_service.GroqServiceError,
            "No se distingue la inversión inicial",
        ):
            groq_service._validar_resultado(datos)

    def test_rechaza_tipo_de_analisis_mal_formado(self):
        datos = resultado_valido()
        datos["tipo_analisis"] = []

        with self.assertRaisesRegex(
            groq_service.GroqServiceError,
            "tipo de análisis",
        ):
            groq_service._validar_resultado(datos)

    def test_rechaza_montos_fuera_de_rango(self):
        datos = resultado_valido()
        datos["proyectos"][0]["flujos"] = [-1000, 10**400]

        with self.assertRaisesRegex(groq_service.GroqServiceError, "fuera de rango"):
            groq_service._validar_resultado(datos)

    def test_informa_cuando_falta_la_clave(self):
        with patch.object(groq_service, "_cliente", None):
            with patch.dict(os.environ, {"GROQ_API_KEY": ""}):
                with self.assertRaisesRegex(groq_service.GroqServiceError, "GROQ_API_KEY"):
                    groq_service.analizar_problema(texto="Calcula la TIR.")


if __name__ == "__main__":
    unittest.main()
