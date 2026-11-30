# -*- coding: utf-8 -*-
"""Extracción estructurada de flujos de caja con Groq."""
from __future__ import annotations

import base64
import json
import math
import os
import re
from typing import Any

from dotenv import load_dotenv
from groq import APIConnectionError, APIStatusError, APITimeoutError, Groq


load_dotenv()

_cliente: Groq | None = None
_MODELO_PREDETERMINADO = "qwen/qwen3.8-27b"
_INSTRUCCIONES = """
Eres un asistente de Ingeniería Económica. Lee el enunciado y/o la imagen
y extrae sus flujos de caja. No calcules la TIR, el VAN ni la decisión final:
eso lo hará un programa matemático independiente.

Responde únicamente con un objeto JSON con esta forma:
{
  "tipo_analisis": "simple" o "incremental",
  "unidad_periodo": "anios", "meses" o "otro",
  "tmar": número decimal o null,
  "resumen": descripción breve en español,
  "error": mensaje de error en español o null,
  "proyectos": [
    {"nombre": "Proyecto A", "flujos": [-1000, 600, 600]}
  ]
}

Reglas:
- El periodo 0 es la inversión inicial y normalmente es negativa.
- Incluye un monto neto numérico en cada periodo, sin fórmulas ni celdas vacías.
- Suma el valor de venta o salvamento al flujo ordinario del último periodo,
  sin crear un periodo adicional.
- En análisis incremental incluye todas las alternativas y usa la misma
  cantidad de periodos para cada una; completa con cero cuando corresponda.
- Usa "simple" para un proyecto y "incremental" para comparar alternativas.
- "tmar" debe expresarse como decimal (13 % = 0.13). Si los flujos son
  mensuales y la TMAR se da por mes, devuelve su equivalente efectivo anual,
  porque la interfaz convierte la TMAR anual a mensual. Para "otro", devuelve
  la tasa por periodo.
- Si una cifra o dato no puede identificarse con confianza, no inventes un
  valor: indica el problema en "resumen", escribe el motivo en "error" y deja
  "proyectos" como una lista vacía.
"""


class GroqServiceError(Exception):
    """Error legible durante la configuración o extracción con Groq."""


def _cliente_groq() -> Groq:
    global _cliente
    if _cliente is None:
        api_key = os.getenv("GROQ_API_KEY", "").strip()
        if not api_key:
            raise GroqServiceError(
                "No está configurada GROQ_API_KEY. Añádela al archivo .env "
                "o a las variables de entorno del servidor."
            )
        _cliente = Groq(
            api_key=api_key,
            timeout=90,
            max_retries=0,
        )
    return _cliente


def _limpiar_json(texto: str) -> dict[str, Any]:
    limpio = re.sub(r"^```(?:json)?", "", texto.strip(), flags=re.IGNORECASE).strip()
    limpio = re.sub(r"```$", "", limpio).strip()
    try:
        resultado = json.loads(limpio)
    except json.JSONDecodeError as exc:
        raise GroqServiceError(
            "Groq no devolvió datos estructurados. Prueba con un texto o una "
            "imagen más claros."
        ) from exc
    if not isinstance(resultado, dict):
        raise GroqServiceError("Groq devolvió un resultado con formato inválido.")
    return resultado


def _validar_resultado(datos: dict[str, Any]) -> dict[str, Any]:
    error = datos.get("error")
    if error:
        mensaje = error.strip() if isinstance(error, str) else ""
        raise GroqServiceError(
            mensaje[:300] or "Groq no pudo identificar con confianza los datos."
        )

    tipo = datos.get("tipo_analisis")
    if not isinstance(tipo, str) or tipo not in {"simple", "incremental"}:
        raise GroqServiceError("No se pudo identificar el tipo de análisis.")

    unidad = datos.get("unidad_periodo")
    if not isinstance(unidad, str) or unidad not in {"anios", "meses", "otro"}:
        raise GroqServiceError("No se pudo identificar la unidad de los periodos.")

    proyectos = datos.get("proyectos")
    if not isinstance(proyectos, list):
        raise GroqServiceError("No se reconocieron flujos de caja en el problema.")
    minimo = 2 if tipo == "incremental" else 1
    if len(proyectos) < minimo or (tipo == "simple" and len(proyectos) != 1):
        raise GroqServiceError(
            "La cantidad de proyectos extraída no corresponde al tipo de análisis."
        )

    proyectos_validos = []
    for indice, proyecto in enumerate(proyectos, start=1):
        if not isinstance(proyecto, dict):
            raise GroqServiceError(f"El proyecto {indice} tiene un formato inválido.")
        flujos = proyecto.get("flujos")
        if not isinstance(flujos, list) or len(flujos) < 2:
            raise GroqServiceError(
                f"El proyecto {indice} necesita al menos dos periodos."
            )
        flujos_validos = []
        for periodo, monto in enumerate(flujos):
            if isinstance(monto, bool) or not isinstance(monto, (int, float)):
                raise GroqServiceError(
                    f"No se identificó un monto numérico para el periodo {periodo}."
                )
            try:
                valor = float(monto)
            except OverflowError as exc:
                raise GroqServiceError(
                    f"El monto del periodo {periodo} está fuera de rango."
                ) from exc
            if not math.isfinite(valor):
                raise GroqServiceError(
                    f"El monto del periodo {periodo} no es un número finito."
                )
            flujos_validos.append(valor)
        if not any(flujos_validos):
            raise GroqServiceError(f"El proyecto {indice} tiene todos sus flujos en cero.")
        nombre = str(proyecto.get("nombre") or f"Proyecto {indice}").strip()
        proyectos_validos.append({"nombre": nombre[:60], "flujos": flujos_validos})

    tmar = datos.get("tmar")
    if tmar is not None:
        if isinstance(tmar, bool) or not isinstance(tmar, (int, float)):
            raise GroqServiceError("La TMAR extraída no es numérica.")
        try:
            tmar = float(tmar)
        except OverflowError as exc:
            raise GroqServiceError("La TMAR extraída está fuera de rango.") from exc
        if not math.isfinite(tmar) or tmar <= -1:
            raise GroqServiceError("La TMAR extraída no es válida.")
    if tipo == "incremental" and tmar is None:
        raise GroqServiceError(
            "El análisis incremental necesita una TMAR. Agrégala al enunciado "
            "o ingrésala manualmente."
        )

    resumen = datos.get("resumen")
    return {
        "tipo_analisis": tipo,
        "unidad_periodo": unidad,
        "tmar": tmar,
        "resumen": str(resumen or "Revisa los flujos extraídos antes de resolver.")[:500],
        "proyectos": proyectos_validos,
    }


def analizar_problema(
    texto: str | None = None,
    imagen_bytes: bytes | None = None,
    mime_type: str | None = None,
) -> dict[str, Any]:
    contenido_texto = texto.strip() if texto else ""
    if not contenido_texto:
        contenido_texto = "Analiza el problema de Ingeniería Económica de la imagen."

    if imagen_bytes is not None:
        imagen_base64 = base64.b64encode(imagen_bytes).decode("ascii")
        contenido_usuario: str | list[dict[str, Any]] = [
            {"type": "text", "text": contenido_texto},
            {
                "type": "image_url",
                "image_url": {
                    "url": f"data:{mime_type};base64,{imagen_base64}",
                },
            },
        ]
    else:
        contenido_usuario = contenido_texto

    try:
        respuesta = _cliente_groq().chat.completions.create(
            model=os.getenv("GROQ_MODEL", _MODELO_PREDETERMINADO),
            messages=[
                {"role": "system", "content": _INSTRUCCIONES},
                {"role": "user", "content": contenido_usuario},
            ],
            temperature=0.1,
            max_completion_tokens=2048,
            response_format={"type": "json_object"},
        )
    except APIStatusError as exc:
        if exc.status_code == 401:
            mensaje = "Groq rechazó la clave. Revisa GROQ_API_KEY."
        elif exc.status_code == 429:
            mensaje = "Groq alcanzó el límite de solicitudes o de uso disponible."
        elif exc.status_code == 404:
            mensaje = "Groq no encontró el modelo configurado en GROQ_MODEL."
        else:
            mensaje = f"Groq respondió con el estado HTTP {exc.status_code}."
        raise GroqServiceError(mensaje) from exc
    except APITimeoutError as exc:
        raise GroqServiceError(
            "La solicitud a Groq tardó demasiado. Intenta nuevamente."
        ) from exc
    except APIConnectionError as exc:
        raise GroqServiceError(
            "No se pudo conectar con Groq. Revisa la conexión a internet."
        ) from exc

    try:
        contenido = respuesta.choices[0].message.content
    except (AttributeError, IndexError, TypeError) as exc:
        raise GroqServiceError("Groq no devolvió una respuesta utilizable.") from exc
    if not contenido:
        raise GroqServiceError("Groq devolvió una respuesta vacía.")
    return _validar_resultado(_limpiar_json(contenido))
