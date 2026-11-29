# -*- coding: utf-8 -*-
"""Interfaz Streamlit para resolver ejercicios de VAN y TIR."""
from __future__ import annotations

from math import isfinite
from numbers import Real

import pandas as pd
import streamlit as st

import solver


FUNDAMENTO = (
    "La Tasa Interna de Retorno (TIR) es la tasa i que hace que el "
    "Valor Actual Neto (VAN) sea cero: VAN(i) = Σ CFₜ / (1+i)ᵗ = 0. "
    "Cada flujo ingresado representa el monto neto de su periodo; suma "
    "en la tabla cualquier ingreso, costo, gradiente o valor de "
    "salvamento correspondiente a ese periodo."
)


def validar_datos(
    tipo_analisis: str,
    proyectos: list[dict],
    tmar: float | None,
) -> tuple[str, list[dict], float | None]:
    """Valida las entradas compartidas por la interfaz y el motor de cálculo."""
    if tipo_analisis not in ("simple", "incremental"):
        raise ValueError("El tipo de análisis debe ser simple o incremental.")
    if not isinstance(proyectos, list):
        raise ValueError("Agrega al menos un proyecto con sus flujos de caja.")

    minimo = 2 if tipo_analisis == "incremental" else 1
    if len(proyectos) < minimo:
        raise ValueError(
            "El análisis incremental requiere al menos dos alternativas."
            if tipo_analisis == "incremental"
            else "Agrega un proyecto para resolver."
        )
    if tipo_analisis == "simple" and len(proyectos) != 1:
        raise ValueError("El análisis simple debe contener un solo proyecto.")

    proyectos_validos = []
    for indice, proyecto in enumerate(proyectos, start=1):
        if not isinstance(proyecto, dict):
            raise ValueError(f"El proyecto {indice} no tiene un formato válido.")

        nombre = str(proyecto.get("nombre") or f"Proyecto {indice}").strip()
        flujos = proyecto.get("flujos")
        if not isinstance(flujos, list) or len(flujos) < 2:
            raise ValueError(
                f"{nombre} necesita al menos dos periodos de flujo de caja."
            )

        flujos_validos = []
        for periodo, monto in enumerate(flujos):
            if isinstance(monto, bool) or not isinstance(monto, Real):
                raise ValueError(
                    f"El monto del periodo {periodo} de {nombre} debe ser numérico."
                )
            try:
                valor = float(monto)
            except OverflowError as exc:
                raise ValueError(
                    f"El monto del periodo {periodo} de {nombre} está fuera de rango."
                ) from exc
            if not isfinite(valor):
                raise ValueError(
                    f"El monto del periodo {periodo} de {nombre} debe ser finito."
                )
            flujos_validos.append(valor)

        if not any(flujos_validos):
            raise ValueError(f"{nombre} no puede tener todos sus flujos en cero.")
        proyectos_validos.append({"nombre": nombre, "flujos": flujos_validos})

    if tmar is not None:
        if isinstance(tmar, bool) or not isinstance(tmar, Real):
            raise ValueError("La TMAR debe ser un porcentaje numérico.")
        try:
            tmar = float(tmar)
        except OverflowError as exc:
            raise ValueError("La TMAR está fuera de rango.") from exc
        if not isfinite(tmar) or tmar <= -1:
            raise ValueError("La TMAR debe ser mayor que -100%.")
    if tipo_analisis == "incremental" and tmar is None:
        raise ValueError("El análisis incremental requiere una TMAR.")

    return tipo_analisis, proyectos_validos, tmar


def resolver_ejercicio(
    tipo_analisis: str,
    proyectos: list[dict],
    tmar: float | None,
) -> dict:
    """Calcula TIR, VAN y desarrollo para un proyecto o varias alternativas."""
    tipo, proyectos_validos, tasa = validar_datos(
        tipo_analisis, proyectos, tmar
    )
    if tipo == "incremental":
        detalle_individual = []
        for proyecto in proyectos_validos:
            resultado = solver.encontrar_tir(proyecto["flujos"])
            detalle_individual.append({
                "nombre": proyecto["nombre"],
                "flujos": proyecto["flujos"],
                "tir": resultado["tir"],
                "clasificacion": resultado["clasificacion"],
                "van_a_tmar": round(solver.van(proyecto["flujos"], tasa), 2),
                "pasos": resultado["pasos"]
                + solver.pasos_van(proyecto["flujos"], tasa),
            })

        incremental = solver.analisis_incremental(proyectos_validos, tasa)
        return {
            "fundamento_teorico": FUNDAMENTO,
            "tipo_analisis": "incremental",
            "tmar": tasa,
            "proyectos": detalle_individual,
            "pasos_incremental": incremental["pasos"],
            "respuesta_final": (
                "La mejor alternativa según el análisis incremental "
                f"(TMAR = {solver.fmt_pct(tasa)}) es: "
                f"{incremental['mejor_proyecto']}."
            ),
        }

    proyecto = proyectos_validos[0]
    resultado = solver.encontrar_tir(proyecto["flujos"])
    tasas = resultado["tir"]
    if tasas:
        respuesta_final = (
            f"TIR = {solver.fmt_pct(tasas[0])}."
            if len(tasas) == 1
            else "El proyecto tiene TIR múltiple. Valores candidatos: "
            + ", ".join(solver.fmt_pct(tasa_candidata) for tasa_candidata in tasas)
            + "."
        )
    else:
        respuesta_final = "El proyecto no tiene una TIR real válida."

    van_a_tmar = None
    if tasa is not None:
        van_a_tmar = solver.van(proyecto["flujos"], tasa)
        resultado["pasos"].extend(solver.pasos_van(proyecto["flujos"], tasa))
        respuesta_final += (
            f" A la TMAR ({solver.fmt_pct(tasa)}), el VAN es "
            f"{solver.fmt_money(van_a_tmar)}; la inversión "
            f"{'es' if van_a_tmar >= 0 else 'no es'} conveniente."
        )

    return {
        "fundamento_teorico": FUNDAMENTO,
        "tipo_analisis": "simple",
        "tmar": tasa,
        "proyecto": proyecto,
        "clasificacion": resultado["clasificacion"],
        "pasos": resultado["pasos"],
        "tir": tasas,
        "van_a_tmar": van_a_tmar,
        "respuesta_final": respuesta_final,
    }


def _nuevo_proyecto(nombre: str, flujos: list[float]) -> dict:
    return {
        "id": st.session_state["siguiente_id"],
        "nombre": nombre,
        "flujos": flujos,
        "salvamento_aplicado": 0.0,
    }


def _aumentar_version_editor() -> None:
    st.session_state["version_editor"] += 1


def _mostrar_pasos(pasos: list[dict]) -> None:
    for paso in pasos:
        st.markdown(f"**{paso['titulo']}**")
        st.write(paso["contenido"])


def _describir_tasa(tasa: float, unidad: str) -> str:
    porcentaje = solver.fmt_pct(tasa)
    if unidad == "Meses":
        anual = ((1 + tasa) ** 12 - 1) * 100
        return f"{porcentaje} mensual (equivale a {anual:.2f} % efectivo anual)"
    if unidad == "Años":
        return f"{porcentaje} anual"
    return f"{porcentaje} por periodo"


def _mostrar_resultado(
    resultado: dict,
    unidad: str,
    tmar_ingresada: float | None,
) -> None:
    st.header("Solución")
    st.write(resultado["fundamento_teorico"])
    if tmar_ingresada is not None:
        referencia = (
            f"{tmar_ingresada * 100:.2f} % anual"
            if unidad != "Otra / no especificada"
            else f"{tmar_ingresada * 100:.2f} % por periodo"
        )
        aplicada = (
            f"; aplicada como {resultado['tmar'] * 100:.4f} % mensual"
            if unidad == "Meses"
            else ""
        )
        st.caption(f"TMAR ingresada: {referencia}{aplicada}.")

    if resultado["tipo_analisis"] == "incremental":
        for proyecto in resultado["proyectos"]:
            with st.expander(f"Resultado individual: {proyecto['nombre']}", expanded=True):
                st.dataframe(
                    pd.DataFrame({
                        "Periodo": range(len(proyecto["flujos"])),
                        "Flujo neto": proyecto["flujos"],
                    }),
                    hide_index=True,
                    width="stretch",
                )
                st.write(f"Clasificación: {proyecto['clasificacion']['tipo']}")
                tasas = proyecto["tir"]
                st.write(
                    "TIR: "
                    + (
                        "; ".join(_describir_tasa(tasa, unidad) for tasa in tasas)
                        if tasas
                        else "No se encontró una TIR real válida."
                    )
                )
                st.write(f"VAN a TMAR: {solver.fmt_money(proyecto['van_a_tmar'])}")
                with st.expander("Desarrollo del cálculo"):
                    _mostrar_pasos(proyecto["pasos"])

        st.subheader("Desarrollo del análisis incremental")
        for paso in resultado["pasos_incremental"]:
            _mostrar_pasos([paso])
            if paso.get("detalle_van"):
                with st.expander(f"Detalle de VAN: {paso['titulo']}"):
                    _mostrar_pasos(paso["detalle_van"])
    else:
        proyecto = resultado["proyecto"]
        st.subheader("Datos del ejercicio")
        st.write(f"Proyecto: {proyecto['nombre']}")
        st.dataframe(
            pd.DataFrame({
                "Periodo": range(len(proyecto["flujos"])),
                "Flujo neto": proyecto["flujos"],
            }),
            hide_index=True,
            width="stretch",
        )
        st.subheader("Clasificación de la inversión")
        st.write(resultado["clasificacion"]["tipo"])
        st.write(resultado["clasificacion"]["explicacion"])
        st.subheader("Desarrollo paso a paso")
        _mostrar_pasos(resultado["pasos"])
        if unidad == "Meses" and resultado["tir"]:
            anualizadas = "; ".join(
                _describir_tasa(tasa, unidad) for tasa in resultado["tir"]
            )
            st.info(f"Equivalencia efectiva anual: {anualizadas}.")

    st.success(resultado["respuesta_final"])

    st.header("Gráficos")
    proyectos = (
        resultado["proyectos"]
        if resultado["tipo_analisis"] == "incremental"
        else [resultado["proyecto"]]
    )
    series_flujo = {
        proyecto["nombre"]: pd.Series(
            proyecto["flujos"],
            index=range(len(proyecto["flujos"])),
        )
        for proyecto in proyectos
    }
    flujo_df = pd.DataFrame(series_flujo)
    flujo_df.index.name = "Periodo"
    st.subheader("Flujos de caja")
    st.bar_chart(flujo_df, width="stretch")

    tasas_van = {}
    for proyecto in proyectos:
        curva = solver.curva_van(proyecto["flujos"])
        tasas_van[proyecto["nombre"]] = pd.Series(
            [punto["van"] for punto in curva],
            index=[punto["tasa"] * 100 for punto in curva],
        )
    van_df = pd.DataFrame(tasas_van)
    van_df.index.name = "Tasa de descuento (%)"
    st.subheader("Curva VAN / tasa de descuento")
    st.line_chart(van_df, width="stretch")


def main() -> None:
    st.set_page_config(
        page_title="TIR+ | Calculadora de VAN y TIR",
        page_icon="📈",
        layout="wide",
    )
    st.title("TIR+ | Calculadora de VAN y TIR")
    st.write(
        "Ingresa los flujos de caja y consulta la TIR, el VAN, "
        "el desarrollo de los cálculos y sus gráficos."
    )
    st.info(
        "El periodo 0 suele ser una inversión negativa; registra los ingresos "
        "como positivos y los costos como negativos. Los cálculos se realizan "
        "localmente en Python y no se envían a servicios externos."
    )

    if "proyectos" not in st.session_state:
        st.session_state["siguiente_id"] = 1
        st.session_state["proyectos"] = [
            _nuevo_proyecto("Proyecto A", [-1000.0, 0.0])
        ]
        st.session_state["siguiente_id"] = 2
        st.session_state["version_editor"] = 0

    with st.sidebar:
        st.header("Configuración")
        tipo_ui = st.selectbox(
            "Tipo de análisis",
            ("TIR de un proyecto", "Comparar alternativas (incremental)"),
        )
        incremental = tipo_ui == "Comparar alternativas (incremental)"
        unidad = st.selectbox(
            "Unidad de cada periodo",
            ("Años", "Meses", "Otra / no especificada"),
        )
        tmar_habilitada = incremental or st.checkbox(
            "Evaluar el proyecto con una TMAR",
            value=False,
        )
        tmar_porcentaje = (
            st.number_input(
                "TMAR (%)",
                min_value=-99.99,
                value=10.0,
                step=1.0,
                help=(
                    "Se ingresa como tasa anual y se convierte a mensual."
                    if unidad == "Meses"
                    else "Para periodos no especificados se interpreta por periodo."
                )
                + " La tasa debe ser mayor que -100 %.",
            )
            if tmar_habilitada
            else None
        )

    proyectos: list[dict] = st.session_state["proyectos"]
    if incremental and len(proyectos) < 2:
        proyectos.append(_nuevo_proyecto("Proyecto B", list(proyectos[0]["flujos"])))
        st.session_state["siguiente_id"] += 1
    proyectos_visibles = proyectos if incremental else proyectos[:1]
    st.header("Ingreso de datos")
    st.caption(
        "Edita directamente la tabla. Todas las alternativas comparten "
        "la misma cantidad de periodos; deja explícitamente en 0 los periodos "
        "sin flujo."
    )

    for indice, proyecto in enumerate(proyectos_visibles):
        with st.container(border=True):
            encabezado = st.columns([4, 1])
            proyecto["nombre"] = encabezado[0].text_input(
                "Nombre de la alternativa",
                value=proyecto["nombre"],
                key=f"nombre_{proyecto['id']}",
                max_chars=60,
            )
            if incremental and len(proyectos_visibles) > 2 and indice > 1:
                if encabezado[1].button(
                    "Eliminar",
                    key=f"eliminar_{proyecto['id']}",
                ):
                    proyectos.remove(proyecto)
                    _aumentar_version_editor()
                    st.rerun()

            version = st.session_state["version_editor"]
            key_editor = f"flujos_{proyecto['id']}_{version}"
            editor = st.data_editor(
                pd.DataFrame(
                    [proyecto["flujos"]],
                    columns=[f"Periodo {p}" for p in range(len(proyecto["flujos"]))],
                ),
                key=key_editor,
                num_rows="fixed",
                hide_index=True,
                width="stretch",
                column_config={
                    columna: st.column_config.NumberColumn(
                        columna,
                        format="%.2f",
                        help="Flujo neto del periodo (ingreso + / costo -).",
                    )
                    for columna in [
                        f"Periodo {p}" for p in range(len(proyecto["flujos"]))
                    ]
                },
            )
            proyecto["flujos"] = [
                float(editor.iloc[0, periodo])
                for periodo in range(editor.shape[1])
            ]

            with st.expander("Asistentes para los flujos"):
                inv_col, rango_col, salv_col = st.columns(3)
                inversion = inv_col.number_input(
                    "Inversión inicial (monto positivo)",
                    min_value=0.0,
                    value=0.0,
                    key=f"inversion_{proyecto['id']}",
                )
                aplicar_inversion = inv_col.button(
                    "Aplicar inversión",
                    key=f"aplicar_inversion_{proyecto['id']}",
                )

                inicio = rango_col.number_input(
                    "Desde el periodo",
                    min_value=1,
                    value=1,
                    step=1,
                    key=f"inicio_{proyecto['id']}",
                )
                fin = rango_col.number_input(
                    "Hasta el periodo",
                    min_value=1,
                    value=1,
                    step=1,
                    key=f"fin_{proyecto['id']}",
                )
                monto_rango = rango_col.number_input(
                    "Monto por periodo (+ ingreso / - costo)",
                    value=0.0,
                    key=f"monto_rango_{proyecto['id']}",
                )
                modo_rango = rango_col.selectbox(
                    "Aplicar el monto",
                    ("Reemplazar", "Sumar"),
                    key=f"modo_rango_{proyecto['id']}",
                )
                aplicar_rango = rango_col.button(
                    "Aplicar al rango",
                    key=f"aplicar_rango_{proyecto['id']}",
                )

                salvamento = salv_col.number_input(
                    "Salvamento o venta final",
                    value=0.0,
                    key=f"salvamento_{proyecto['id']}",
                )
                aplicar_salvamento = salv_col.button(
                    "Sumar al último periodo",
                    key=f"aplicar_salvamento_{proyecto['id']}",
                )

            if aplicar_inversion:
                proyecto["flujos"][0] = -abs(inversion)
                _aumentar_version_editor()
                st.rerun()
            if aplicar_salvamento:
                ultimo = len(proyecto["flujos"]) - 1
                proyecto["flujos"][ultimo] += (
                    salvamento - proyecto["salvamento_aplicado"]
                )
                proyecto["salvamento_aplicado"] = salvamento
                _aumentar_version_editor()
                st.rerun()
            if aplicar_rango:
                if fin < inicio:
                    st.error(
                        "El periodo inicial del rango no puede superar el periodo final."
                    )
                else:
                    while len(proyectos[0]["flujos"]) <= fin:
                        for alternativa in proyectos:
                            ultimo = len(alternativa["flujos"]) - 1
                            flujo_base = (
                                alternativa["flujos"][ultimo]
                                - alternativa["salvamento_aplicado"]
                            )
                            alternativa["flujos"][ultimo] = flujo_base
                            alternativa["flujos"].append(
                                alternativa["salvamento_aplicado"]
                            )
                    for periodo in range(inicio, fin + 1):
                        if modo_rango == "Sumar":
                            proyecto["flujos"][periodo] += monto_rango
                        else:
                            proyecto["flujos"][periodo] = monto_rango
                            if periodo == len(proyecto["flujos"]) - 1:
                                proyecto["flujos"][periodo] += (
                                    proyecto["salvamento_aplicado"]
                                )
                    _aumentar_version_editor()
                    st.rerun()

    accion_cols = st.columns(3)
    if accion_cols[0].button("Agregar periodo"):
        for proyecto in proyectos:
            ultimo = len(proyecto["flujos"]) - 1
            flujo_base = (
                proyecto["flujos"][ultimo] - proyecto["salvamento_aplicado"]
            )
            proyecto["flujos"][ultimo] = flujo_base
            proyecto["flujos"].append(proyecto["salvamento_aplicado"])
        _aumentar_version_editor()
        st.rerun()
    if accion_cols[1].button(
        "Quitar último periodo",
        disabled=len(proyectos[0]["flujos"]) <= 2,
    ):
        for proyecto in proyectos:
            ultimo = len(proyecto["flujos"]) - 1
            proyecto["flujos"].pop()
            proyecto["flujos"][-1] += proyecto["salvamento_aplicado"]
            proyecto["salvamento_aplicado"] = 0.0
        _aumentar_version_editor()
        st.rerun()
    if incremental and accion_cols[2].button("Agregar alternativa"):
        st.session_state["proyectos"].append(
            _nuevo_proyecto(
                f"Proyecto {len(proyectos) + 1}",
                list(proyectos[0]["flujos"]),
            )
        )
        st.session_state["siguiente_id"] += 1
        st.rerun()

    st.caption(
        f"{len(proyectos[0]['flujos'])} periodos, desde 0 hasta "
        f"{len(proyectos[0]['flujos']) - 1}. "
        f"Cada periodo representa {unidad.lower()}."
    )

    entrada_actual = {
        "tipo": "incremental" if incremental else "simple",
        "unidad": unidad,
        "tmar_porcentaje": tmar_porcentaje,
        "proyectos": [
            {"nombre": proyecto["nombre"], "flujos": list(proyecto["flujos"])}
            for proyecto in proyectos_visibles
        ],
    }
    if st.session_state.get("entrada_resultado") != entrada_actual:
        st.session_state.pop("resultado", None)

    if st.button("Resolver ejercicio", type="primary", width="stretch"):
        tmar = None if tmar_porcentaje is None else tmar_porcentaje / 100
        if tmar is not None and unidad == "Meses":
            tmar = (1 + tmar) ** (1 / 12) - 1
        try:
            resultado = resolver_ejercicio(
                "incremental" if incremental else "simple",
                entrada_actual["proyectos"],
                tmar,
            )
        except ValueError as exc:
            st.error(str(exc))
        else:
            st.session_state["resultado"] = resultado
            st.session_state["entrada_resultado"] = entrada_actual
            st.session_state["unidad_resultado"] = unidad
            st.session_state["tmar_ingresada"] = (
                None if tmar_porcentaje is None else tmar_porcentaje / 100
            )

    if "resultado" in st.session_state:
        st.divider()
        _mostrar_resultado(
            st.session_state["resultado"],
            st.session_state["unidad_resultado"],
            st.session_state["tmar_ingresada"],
        )


if __name__ == "__main__":
    main()
