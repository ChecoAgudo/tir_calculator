// ============================================================
// app.js — manual cash flow entry and local charts for TIR+
// ============================================================

const coloresGrafico = ["#2F6FED", "#C23B3B", "#1F8A5F", "#B5690B", "#7353BA", "#0E7490"];
let ultimoResultado = null;
let proyectos = [nuevoProyecto("Proyecto A", 2)];

const tabButtons = document.querySelectorAll(".tab-btn");
const tabPanels = document.querySelectorAll(".tab-panel");
const tipoAnalisis = document.getElementById("tipo-analisis");
const unidadPeriodo = document.getElementById("unidad-periodo");
const inputTmar = document.getElementById("input-tmar");
const listaProyectos = document.getElementById("proyectos-entrada");
const btnAgregarProyecto = document.getElementById("btn-agregar-proyecto");
const btnAgregarPeriodo = document.getElementById("btn-agregar-periodo");
const btnQuitarPeriodo = document.getElementById("btn-quitar-periodo");
const btnResolver = document.getElementById("btn-resolver");
const etiquetaBotonResolver = btnResolver.querySelector("[data-button-label]");
const errorEntrada = document.getElementById("analizar-error");
const contenedorDatos = document.getElementById("datos-extraidos");
const contenedorSolucion = document.getElementById("solucion-detallada");
const selectorTema = document.getElementById("theme-picker");
const opcionesTema = selectorTema.querySelectorAll("[data-theme-choice]");
const iconoTemaActual = document.getElementById("theme-current-icon");
const preferenciaSistema = window.matchMedia("(prefers-color-scheme: dark)");
const CLAVE_TEMA = "tir-calculator-theme";
let preferenciaTemaActual = "sistema";

function aplicarTema(preferencia, guardar = true) {
  const tema = preferencia === "sistema"
    ? (preferenciaSistema.matches ? "oscuro" : "claro")
    : preferencia;
  preferenciaTemaActual = preferencia;
  document.documentElement.dataset.theme = tema;
  opcionesTema.forEach(opcion => {
    opcion.setAttribute("aria-pressed", String(opcion.dataset.themeChoice === preferencia));
  });
  const iconosTema = { sistema: "monitor", claro: "sun", oscuro: "moon" };
  iconoTemaActual.setAttribute(
    "href",
    `${selectorTema.dataset.iconSprite}#icon-${iconosTema[preferencia]}`,
  );
  if (guardar) localStorage.setItem(CLAVE_TEMA, preferencia);
  if (ultimoResultado && document.getElementById("tab-graficos").classList.contains("is-active")) {
    renderGraficos(ultimoResultado);
  }
}

const temaGuardado = localStorage.getItem(CLAVE_TEMA);
aplicarTema(["sistema", "claro", "oscuro"].includes(temaGuardado) ? temaGuardado : "sistema", false);
opcionesTema.forEach(opcion => opcion.addEventListener("click", () => {
  aplicarTema(opcion.dataset.themeChoice);
  selectorTema.open = false;
}));
document.addEventListener("click", evento => {
  if (!selectorTema.contains(evento.target)) selectorTema.open = false;
});
document.addEventListener("keydown", evento => {
  if (evento.key === "Escape" && selectorTema.open) {
    selectorTema.open = false;
    selectorTema.querySelector("summary").focus();
  }
});
preferenciaSistema.addEventListener("change", () => {
  if (preferenciaTemaActual === "sistema") aplicarTema("sistema", false);
});

function nuevoProyecto(nombre, cantidadPeriodos) {
  return {
    nombre,
    flujos: Array(cantidadPeriodos).fill(""),
    inversion: "",
    salvamento: "",
    salvamentoPorcentaje: "",
    salvamentoAplicado: 0,
    periodoDesde: "1",
    periodoHasta: "1",
    montoRepetido: "",
    modoRango: "reemplazar",
    gradienteBase: "",
    gradiente: "",
    periodoGradienteHasta: "",
    modoGradiente: "reemplazar",
  };
}

function irA(nombreTab) {
  tabButtons.forEach(b => b.classList.toggle("is-active", b.dataset.tab === nombreTab));
  tabPanels.forEach(p => p.classList.toggle("is-active", p.id === `tab-${nombreTab}`));
  if (nombreTab === "graficos" && ultimoResultado) renderGraficos(ultimoResultado);
}

tabButtons.forEach(btn => btn.addEventListener("click", () => irA(btn.dataset.tab)));
document.getElementById("btn-comenzar").addEventListener("click", () => irA("resolucion"));

function escaparHtml(valor) {
  return String(valor).replace(/[&<>"']/g, caracter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[caracter]);
}

function svgIcono(nombre) {
  return `<svg class="icon" aria-hidden="true"><use href="${selectorTema.dataset.iconSprite}#icon-${nombre}"></use></svg>`;
}

function numeroActual(valor) {
  return String(valor).trim() === "" ? 0 : Number(valor);
}

function renderProyectos() {
  const cantidadPeriodos = proyectos[0].flujos.length;
  const asistentesAbiertos = new Set(
    Array.from(listaProyectos.querySelectorAll("details[data-project-assistant][open]"))
      .map(details => Number(details.dataset.projectAssistant)),
  );
  const unidad = unidadPeriodo.value === "anios"
    ? "años"
    : unidadPeriodo.value === "meses" ? "meses" : "periodos";
  listaProyectos.innerHTML = proyectos.map((proyecto, indice) => `
    <article class="project-card" data-project-card="${indice}">
      <div class="project-heading">
        <label>
          <span>Nombre de la alternativa</span>
          <input type="text" data-project-name="${indice}" value="${escaparHtml(proyecto.nombre)}" maxlength="60">
        </label>
        ${proyectos.length > 2 && indice > 0
          ? `<button class="btn btn--ghost btn--remove" data-remove-project="${indice}" type="button">${svgIcono("trash")}Eliminar alternativa</button>`
          : ""}
      </div>

      <details class="project-assistants" data-project-assistant="${indice}"
        ${asistentesAbiertos.has(indice) || proyecto.asistentesAbiertos ? "open" : ""}>
        <summary>Asistentes para ingresar datos del enunciado</summary>
        <div class="assistant-grid">
          <section class="assistant-card">
            <h4>Inversión inicial</h4>
            <p>Escribe el monto positivo; se registrará como salida negativa en el periodo 0.</p>
            <label>Inversión <input type="number" step="any" data-investment="${indice}"
              value="${escaparHtml(proyecto.inversion)}" placeholder="Ej. 570000"></label>
            <button class="btn btn--ghost" type="button" data-apply-investment="${indice}">${svgIcono("trending-down")}Aplicar inversión</button>
          </section>

          <section class="assistant-card">
            <h4>Flujo que se repite</h4>
            <p>Usa un monto positivo para ingresos y negativo para costos. Los periodos se amplían automáticamente.</p>
            <div class="assistant-fields">
              <label>Desde el periodo<input type="number" min="1" step="1" data-range-start="${indice}"
                value="${escaparHtml(proyecto.periodoDesde)}"></label>
              <label>Hasta el periodo<input type="number" min="1" step="1" data-range-end="${indice}"
                value="${escaparHtml(proyecto.periodoHasta)}"></label>
              <label>Monto por periodo<input type="number" step="any" data-range-amount="${indice}"
                value="${escaparHtml(proyecto.montoRepetido)}" placeholder="Ej. 25000"></label>
              <label>Cómo aplicar
                <select data-range-mode="${indice}">
                  <option value="reemplazar" ${proyecto.modoRango === "reemplazar" ? "selected" : ""}>Reemplazar el flujo base</option>
                  <option value="sumar" ${proyecto.modoRango === "sumar" ? "selected" : ""}>Sumar al flujo existente</option>
                </select>
              </label>
            </div>
            <button class="btn btn--ghost" type="button" data-apply-range="${indice}">${svgIcono("repeat")}Aplicar monto al rango</button>
          </section>

          <section class="assistant-card">
            <h4>Ingreso con gradiente aritmético</h4>
            <p>Genera A, A + G, A + 2G… desde el periodo 1. Es opcional; usa G negativo para una disminución.</p>
            <div class="assistant-fields">
              <label>Flujo del periodo 1 (A)<input type="number" step="any" data-gradient-base="${indice}"
                value="${escaparHtml(proyecto.gradienteBase)}" placeholder="Ej. 7800"></label>
              <label>Incremento por periodo (G)<input type="number" step="any" data-gradient="${indice}"
                value="${escaparHtml(proyecto.gradiente)}" placeholder="Ej. 600"></label>
              <label>Hasta el periodo (N)<input type="number" min="1" step="1" data-gradient-end="${indice}"
                value="${escaparHtml(proyecto.periodoGradienteHasta)}" placeholder="Ej. 5"></label>
              <label>Cómo aplicar
                <select data-gradient-mode="${indice}">
                  <option value="reemplazar" ${proyecto.modoGradiente === "reemplazar" ? "selected" : ""}>Reemplazar flujo base</option>
                  <option value="sumar" ${proyecto.modoGradiente === "sumar" ? "selected" : ""}>Sumar al flujo existente</option>
                </select>
              </label>
            </div>
            <button class="btn btn--ghost" type="button" data-apply-gradient="${indice}">${svgIcono("chart")}Aplicar gradiente</button>
          </section>

          <section class="assistant-card">
            <h4>Salvamento o venta final</h4>
            <p>Ingresa el monto o un porcentaje de la inversión inicial; se suma al último periodo. Completa solo una opción.</p>
            <label>Valor final <input type="number" step="any" data-salvage="${indice}"
              value="${escaparHtml(proyecto.salvamento)}" placeholder="Ej. 800000"></label>
            <label>Porcentaje de la inversión inicial (%) <input type="number" min="0" step="any"
              data-salvage-percent="${indice}" value="${escaparHtml(proyecto.salvamentoPorcentaje)}"
              placeholder="Ej. 30"></label>
            <button class="btn btn--ghost" type="button" data-apply-salvage="${indice}">${svgIcono("plus")}Sumar al último periodo</button>
          </section>
        </div>
      </details>

      <div class="table-scroll">
        <table class="datos-tabla">
          <thead><tr><th>Flujo neto por periodo</th>${Array.from({ length: cantidadPeriodos }, (_, periodo) =>
            `<th>${periodo === 0 ? "0 (inicial)" : periodo}</th>`).join("")}</tr></thead>
          <tbody><tr><th>Ingreso (+) / costo (-)</th>${proyecto.flujos.map((monto, periodo) => `
            <td><input type="number" step="any" data-project="${indice}" data-period="${periodo}"
              aria-label="${escaparHtml(proyecto.nombre)}, periodo ${periodo}"
              placeholder="${periodo === 0 ? "Ej. -570000" : "Ej. 25000"}"
              value="${escaparHtml(monto)}"></td>
          `).join("")}</tr></tbody>
        </table>
      </div>
    </article>
  `).join("");

  const ultimoPeriodo = cantidadPeriodos - 1;
  document.getElementById("periodos-resumen").textContent =
    `${cantidadPeriodos} periodos: desde el 0 hasta el ${ultimoPeriodo}. ` +
    `Cada paso representa ${unidad}, según el enunciado.`;
  btnAgregarProyecto.hidden = tipoAnalisis.value !== "incremental";
  btnQuitarPeriodo.disabled = cantidadPeriodos <= 2;
}

function extenderProyecto(proyecto) {
  const ultimo = proyecto.flujos.length - 1;
  const flujoBase = numeroActual(proyecto.flujos[ultimo]) - proyecto.salvamentoAplicado;
  proyecto.flujos[ultimo] = flujoBase === 0 ? "" : flujoBase;
  proyecto.flujos.push(proyecto.salvamentoAplicado || "");
}

function agregarPeriodo() {
  proyectos.forEach(extenderProyecto);
  renderProyectos();
}

function quitarPeriodo() {
  if (proyectos[0].flujos.length <= 2) return;
  proyectos.forEach(proyecto => {
    const ultimo = proyecto.flujos.length - 1;
    proyecto.flujos.pop();
    const nuevoUltimo = proyecto.flujos.length - 1;
    proyecto.flujos[nuevoUltimo] = numeroActual(proyecto.flujos[nuevoUltimo]) +
      proyecto.salvamentoAplicado;
    if (proyecto.flujos[nuevoUltimo] === 0) proyecto.flujos[nuevoUltimo] = "";
  });
  renderProyectos();
}

btnAgregarPeriodo.addEventListener("click", agregarPeriodo);
btnQuitarPeriodo.addEventListener("click", quitarPeriodo);

tipoAnalisis.addEventListener("change", () => {
  proyectos = proyectos.slice(0, 1);
  if (tipoAnalisis.value === "incremental") {
    proyectos.push(nuevoProyecto("Proyecto B", proyectos[0].flujos.length));
  }
  renderProyectos();
});

function actualizarAyudaTmar() {
  const ayuda = document.getElementById("tmar-hint");
  ayuda.textContent = unidadPeriodo.value === "meses"
    ? "anual; se convierte a mensual"
    : unidadPeriodo.value === "anios"
      ? "escribe la tasa anual"
      : "escribe la tasa por periodo";
  renderProyectos();
}

unidadPeriodo.addEventListener("change", actualizarAyudaTmar);

btnAgregarProyecto.addEventListener("click", () => {
  proyectos.push(nuevoProyecto(`Proyecto ${proyectos.length + 1}`, proyectos[0].flujos.length));
  renderProyectos();
});

const textoAvanzado = document.getElementById("input-texto-avanzado");
const imagenAvanzada = document.getElementById("input-imagen-avanzada");
const vistaPreviaAvanzada = document.getElementById("preview-imagen-avanzada");
const marcadorVistaPrevia = document.getElementById("placeholder-imagen-avanzada");
const btnAnalizarAvanzado = document.getElementById("btn-analizar-avanzado");
const etiquetaBotonAnalizar = btnAnalizarAvanzado.querySelector("[data-button-label]");
const errorAvanzado = document.getElementById("error-avanzado");
const estadoAvanzado = document.getElementById("estado-avanzado");
const datosIaImportados = document.getElementById("datos-ia-importados");
const LIMITE_IMAGEN_BYTES = 4 * 1024 * 1024;
let urlVistaPrevia = null;

imagenAvanzada.addEventListener("change", () => {
  errorAvanzado.hidden = true;
  const archivo = imagenAvanzada.files[0];
  if (urlVistaPrevia) URL.revokeObjectURL(urlVistaPrevia);
  urlVistaPrevia = null;
  vistaPreviaAvanzada.hidden = true;
  marcadorVistaPrevia.hidden = false;
  vistaPreviaAvanzada.removeAttribute("src");
  if (!archivo) return;

  const tiposImagen = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!tiposImagen.includes(archivo.type)) {
    imagenAvanzada.value = "";
    mostrarError(errorAvanzado, "Elige una imagen JPG, PNG, WEBP o GIF.");
    return;
  }
  if (archivo.size > LIMITE_IMAGEN_BYTES) {
    imagenAvanzada.value = "";
    mostrarError(errorAvanzado, "La imagen no puede superar los 4 MB.");
    return;
  }

  urlVistaPrevia = URL.createObjectURL(archivo);
  vistaPreviaAvanzada.src = urlVistaPrevia;
  vistaPreviaAvanzada.hidden = false;
  marcadorVistaPrevia.hidden = true;
});

function cargarFlujosExtraidos(datos) {
  if (!datos || !Array.isArray(datos.proyectos) || !datos.proyectos.length) {
    throw new Error("El asistente inteligente no devolvió proyectos para revisar.");
  }

  const esIncremental = datos.tipo_analisis === "incremental";
  if (esIncremental && datos.proyectos.length < 2) {
    throw new Error("El análisis incremental necesita al menos dos alternativas.");
  }
  if (!esIncremental && (datos.tipo_analisis !== "simple" || datos.proyectos.length !== 1)) {
    throw new Error("La respuesta del asistente inteligente tiene un tipo de análisis no válido.");
  }

  const periodos = Math.max(...datos.proyectos.map(proyecto =>
    Array.isArray(proyecto.flujos) ? proyecto.flujos.length : 0));
  if (periodos < 2 || datos.proyectos.some(proyecto =>
    !Array.isArray(proyecto.flujos) ||
    proyecto.flujos.length < 2 ||
    proyecto.flujos.some(monto => typeof monto !== "number" || !Number.isFinite(monto)))) {
    throw new Error("Revisa los flujos: cada periodo debe tener un monto numérico.");
  }

  tipoAnalisis.value = esIncremental ? "incremental" : "simple";
  unidadPeriodo.value = ["anios", "meses", "otro"].includes(datos.unidad_periodo)
    ? datos.unidad_periodo
    : "otro";
  if (datos.tmar !== null && datos.tmar !== undefined) {
    const tmar = Number(datos.tmar);
    if (!Number.isFinite(tmar) || tmar <= -1) {
      throw new Error("La TMAR extraída no es válida; corrígela manualmente.");
    }
    inputTmar.value = String(tmar * 100);
  } else {
    inputTmar.value = "";
  }
  if (esIncremental && !inputTmar.value) {
    throw new Error("El análisis incremental necesita una TMAR. Agrégala en la entrada manual.");
  }

  proyectos = datos.proyectos.map((proyecto, indice) => {
    const proyectoEntrada = nuevoProyecto(
      String(proyecto.nombre || `Proyecto ${indice + 1}`).slice(0, 60),
      periodos,
    );
    proyectoEntrada.flujos = Array.from({ length: periodos }, (_, periodo) =>
      periodo < proyecto.flujos.length ? String(proyecto.flujos[periodo]) : "0");
    return proyectoEntrada;
  });

  ultimoResultado = null;
  document.getElementById("graficos-empty").hidden = false;
  ["chart-flujo", "chart-van"].forEach(id => {
    const canvas = document.getElementById(id);
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  });
  renderProyectos();
  const resumen = String(datos.resumen || "Revisa los flujos extraídos antes de resolver.");
  datosIaImportados.textContent = `Datos sugeridos por el asistente inteligente. ${resumen} Verifica y corrige la tabla antes de resolver.`;
  datosIaImportados.hidden = false;
  irA("resolucion");
}

btnAnalizarAvanzado.addEventListener("click", async () => {
  errorAvanzado.hidden = true;
  estadoAvanzado.hidden = true;
  const texto = textoAvanzado.value.trim();
  const archivo = imagenAvanzada.files[0];
  if (!texto && !archivo) {
    mostrarError(errorAvanzado, "Escribe el problema, adjunta una imagen o proporciona ambos.");
    return;
  }

  const formulario = new FormData();
  if (texto) formulario.append("texto", texto);
  if (archivo) formulario.append("imagen", archivo);
  btnAnalizarAvanzado.disabled = true;
  etiquetaBotonAnalizar.textContent = "Analizando con asistente inteligente...";

  try {
    const respuesta = await fetch("/api/analizar", { method: "POST", body: formulario });
    const resultado = await respuesta.json();
    if (!respuesta.ok) {
      const mensaje = respuesta.status === 502
        ? "El asistente inteligente no pudo procesar la solicitud. Verifica la configuración del servicio e inténtalo nuevamente."
        : resultado.error || "No se pudo analizar el problema.";
      throw new Error(mensaje);
    }
    cargarFlujosExtraidos(resultado);
  } catch (error) {
    mostrarError(errorAvanzado, error.message || "No se pudo completar el análisis.");
  } finally {
    btnAnalizarAvanzado.disabled = false;
    etiquetaBotonAnalizar.textContent = "Analizar con asistente inteligente";
  }
});

listaProyectos.addEventListener("input", evento => {
  const objetivo = evento.target;
  if (objetivo.matches("[data-project-name]")) {
    proyectos[Number(objetivo.dataset.projectName)].nombre = objetivo.value;
    return;
  }
  if (objetivo.matches("[data-project][data-period]")) {
    const proyecto = proyectos[Number(objetivo.dataset.project)];
    proyecto.flujos[Number(objetivo.dataset.period)] = objetivo.value;
    if (Number(objetivo.dataset.period) === proyecto.flujos.length - 1) {
      proyecto.salvamentoAplicado = 0;
    }
    return;
  }
  const propiedades = [
    ["data-investment", "inversion"],
    ["data-salvage", "salvamento"],
    ["data-salvage-percent", "salvamentoPorcentaje"],
    ["data-range-start", "periodoDesde"],
    ["data-range-end", "periodoHasta"],
    ["data-range-amount", "montoRepetido"],
    ["data-gradient-base", "gradienteBase"],
    ["data-gradient", "gradiente"],
    ["data-gradient-end", "periodoGradienteHasta"],
  ];
  for (const [atributo, propiedad] of propiedades) {
    if (objetivo.matches(`[${atributo}]`)) {
      proyectos[Number(objetivo.getAttribute(atributo))][propiedad] = objetivo.value;
      return;
    }
  }
});

listaProyectos.addEventListener("change", evento => {
  const objetivo = evento.target;
  if (objetivo.matches("[data-range-mode]")) {
    proyectos[Number(objetivo.dataset.rangeMode)].modoRango = objetivo.value;
  } else if (objetivo.matches("[data-gradient-mode]")) {
    proyectos[Number(objetivo.dataset.gradientMode)].modoGradiente = objetivo.value;
  }
});

function mostrarError(elemento, mensaje) {
  elemento.textContent = mensaje;
  elemento.hidden = false;
}

function leerMonto(valor, etiqueta) {
  if (String(valor).trim() === "") throw new Error(`Ingresa el monto para ${etiqueta}.`);
  const monto = Number(valor);
  if (!Number.isFinite(monto)) throw new Error(`El monto para ${etiqueta} no es válido.`);
  return monto;
}

function aplicarAsistente(evento) {
  const boton = evento.target.closest(
    "[data-apply-investment], [data-apply-range], [data-apply-gradient], [data-apply-salvage]",
  );
  if (!boton) return;
  errorEntrada.hidden = true;
  const indice = Number(
    boton.dataset.applyInvestment ?? boton.dataset.applyRange ??
    boton.dataset.applyGradient ?? boton.dataset.applySalvage,
  );
  const proyecto = proyectos[indice];

  try {
    if (boton.hasAttribute("data-apply-investment")) {
      proyecto.flujos[0] = -Math.abs(leerMonto(proyecto.inversion, "la inversión inicial"));
    } else if (boton.hasAttribute("data-apply-salvage")) {
      const tieneMonto = String(proyecto.salvamento).trim() !== "";
      const tienePorcentaje = String(proyecto.salvamentoPorcentaje).trim() !== "";
      if (tieneMonto === tienePorcentaje) {
        throw new Error("Ingresa el valor final o su porcentaje sobre la inversión inicial, pero no ambos.");
      }

      let salvamento;
      if (tienePorcentaje) {
        const porcentaje = leerMonto(proyecto.salvamentoPorcentaje, "el porcentaje de salvamento");
        if (porcentaje < 0) {
          throw new Error("El porcentaje de salvamento no puede ser negativo.");
        }
        const inversionInicial = String(proyecto.flujos[0]).trim() !== ""
          ? proyecto.flujos[0]
          : proyecto.inversion;
        const base = Math.abs(leerMonto(inversionInicial, "la inversión inicial para calcular el salvamento"));
        salvamento = base * porcentaje / 100;
        if (!Number.isFinite(salvamento)) {
          throw new Error("El salvamento calculado está fuera de rango.");
        }
      } else {
        salvamento = leerMonto(proyecto.salvamento, "el valor de salvamento o venta");
      }
      const ultimo = proyecto.flujos.length - 1;
      proyecto.flujos[ultimo] = numeroActual(proyecto.flujos[ultimo]) -
        proyecto.salvamentoAplicado + salvamento;
      proyecto.salvamentoAplicado = salvamento;
    } else if (boton.hasAttribute("data-apply-gradient")) {
      const base = leerMonto(proyecto.gradienteBase, "el flujo del periodo 1 (A)");
      const gradiente = leerMonto(proyecto.gradiente, "el gradiente (G)");
      const hasta = Number(proyecto.periodoGradienteHasta);
      if (!Number.isInteger(hasta) || hasta < 1) {
        throw new Error("Indica un último periodo válido (N), igual o mayor que 1.");
      }

      while (proyectos[0].flujos.length <= hasta) agregarPeriodoSinRenderizar();
      for (let periodo = 1; periodo <= hasta; periodo++) {
        const flujoGradiente = base + (periodo - 1) * gradiente;
        if (!Number.isFinite(flujoGradiente)) {
          throw new Error(`El flujo calculado para el periodo ${periodo} está fuera de rango.`);
        }
        if (proyecto.modoGradiente === "sumar") {
          proyecto.flujos[periodo] = numeroActual(proyecto.flujos[periodo]) + flujoGradiente;
        } else {
          const salvamentoAlFinal = periodo === proyecto.flujos.length - 1
            ? proyecto.salvamentoAplicado
            : 0;
          proyecto.flujos[periodo] = flujoGradiente + salvamentoAlFinal;
        }
      }
    } else {
      const desde = Number(proyecto.periodoDesde);
      const hasta = Number(proyecto.periodoHasta);
      const monto = leerMonto(proyecto.montoRepetido, "el flujo que se repite");
      if (!Number.isInteger(desde) || desde < 1 ||
          !Number.isInteger(hasta) || hasta < desde) {
        throw new Error("Indica un rango válido: el periodo inicial debe ser 1 o mayor y no superar el final.");
      }

      while (proyectos[0].flujos.length <= hasta) agregarPeriodoSinRenderizar();
      for (let periodo = desde; periodo <= hasta; periodo++) {
        const actual = numeroActual(proyecto.flujos[periodo]);
        if (proyecto.modoRango === "sumar") {
          proyecto.flujos[periodo] = actual + monto;
        } else {
          const salvamentoAlFinal = periodo === proyecto.flujos.length - 1
            ? proyecto.salvamentoAplicado
            : 0;
          proyecto.flujos[periodo] = monto + salvamentoAlFinal;
        }
      }
    }
    renderProyectos();
  } catch (error) {
    mostrarError(errorEntrada, error.message);
  }
}

function agregarPeriodoSinRenderizar() {
  proyectos.forEach(extenderProyecto);
}

listaProyectos.addEventListener("click", evento => {
  const botonEliminar = evento.target.closest("[data-remove-project]");
  if (botonEliminar) {
    proyectos.splice(Number(botonEliminar.dataset.removeProject), 1);
    renderProyectos();
    return;
  }
  aplicarAsistente(evento);
});

function obtenerDatosEntrada() {
  const proyectosNormalizados = proyectos.map((proyecto, indice) => {
    const nombre = proyecto.nombre.trim() || `Proyecto ${indice + 1}`;
    const flujos = proyecto.flujos.map((monto, periodo) => {
      if (String(monto).trim() === "") {
        throw new Error(`Ingresa el flujo del periodo ${periodo} en ${nombre}.`);
      }
      const valor = Number(monto);
      if (!Number.isFinite(valor)) {
        throw new Error(`El flujo del periodo ${periodo} en ${nombre} no es válido.`);
      }
      return valor;
    });
    return { nombre, flujos };
  });

  const tmarTexto = inputTmar.value.trim();
  const tmarIngresada = tmarTexto === "" ? null : Number(tmarTexto) / 100;
  if (tmarIngresada !== null && !Number.isFinite(tmarIngresada)) {
    throw new Error("Ingresa un porcentaje TMAR válido.");
  }
  if (tmarIngresada !== null && tmarIngresada <= -1) {
    throw new Error("La TMAR debe ser mayor que -100 %.");
  }
  const tmar = tmarIngresada === null
    ? null
    : unidadPeriodo.value === "meses"
      ? (1 + tmarIngresada) ** (1 / 12) - 1
      : tmarIngresada;

  return {
    tipo_analisis: tipoAnalisis.value,
    unidad_periodo: unidadPeriodo.value,
    tmar,
    tmar_ingresada: tmarIngresada,
    proyectos: proyectosNormalizados,
  };
}

btnResolver.addEventListener("click", async () => {
  errorEntrada.hidden = true;
  let datos;
  try {
    datos = obtenerDatosEntrada();
  } catch (error) {
    mostrarError(errorEntrada, error.message);
    return;
  }

  btnResolver.disabled = true;
  etiquetaBotonResolver.textContent = "Resolviendo...";
  try {
    const respuesta = await fetch("/api/resolver", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    const resultado = await respuesta.json();
    if (!respuesta.ok) {
      mostrarError(errorEntrada, resultado.error || "No se pudo resolver el ejercicio.");
      return;
    }

    ultimoResultado = resultado;
    renderDatos(datos);
    renderSolucion(resultado, datos);
    irA("solucion");
  } catch (error) {
    mostrarError(errorEntrada, `Error de conexión con el servidor: ${error.message}`);
  } finally {
    btnResolver.disabled = false;
    etiquetaBotonResolver.textContent = "Resolver ejercicio";
  }
});

function renderDatos(datos) {
  const proyectosHtml = datos.proyectos.map(proyecto => `
    <h3>${escaparHtml(proyecto.nombre)}</h3>
    <div class="table-scroll"><table class="datos-tabla">
      <thead><tr><th>Periodo</th>${proyecto.flujos.map((_, periodo) =>
        `<th>${periodo}</th>`).join("")}</tr></thead>
      <tbody><tr><th>Flujo neto</th>${proyecto.flujos.map(monto =>
        `<td>${escaparHtml(monto)}</td>`).join("")}</tr></tbody>
    </table></div>
  `).join("");
  const tipo = datos.tipo_analisis === "incremental" ? "Análisis incremental" : "TIR individual";
  const unidad = datos.unidad_periodo === "anios"
    ? "años"
    : datos.unidad_periodo === "meses" ? "meses" : "periodos";
  let tmar = "";
  if (datos.tmar !== null) {
    const referencia = datos.unidad_periodo === "otro"
      ? `${(datos.tmar * 100).toFixed(2)} % por periodo`
      : `${(datos.tmar_ingresada * 100).toFixed(2)} % anual`;
    const aplicada = datos.unidad_periodo === "meses"
      ? `; aplicada como ${(datos.tmar * 100).toFixed(4)} % mensual`
      : "";
    tmar = `<span class="badge">TMAR: ${referencia}${aplicada}</span>`;
  }
  contenedorDatos.innerHTML =
    `<p><span class="badge">${tipo}</span> <span class="badge">Periodos: ${unidad}</span> ${tmar}</p>${proyectosHtml}`;
}

function renderPasos(pasos) {
  return pasos.map(paso => {
    const contenido = renderizarContenidoPaso(paso.contenido);
    return `
      <div class="paso">
        <h4>${escaparHtml(paso.titulo)}</h4>
        ${contenido}
      </div>
    `;
  }).join("");
}

function renderizarContenidoPaso(contenido) {
  const dinero = "-?\\$[\\d,]+\\.\\d{2}";
  const numero = "-?[\\d,]+\\.\\d{2,4}";
  const porcentaje = "-?[\\d,]+\\.\\d{2} %";
  const reglas = [
    {
      patron: new RegExp(`0 = ${dinero}/\\(1\\+i\\)\\^\\d+(?: \\+ ${dinero}/\\(1\\+i\\)\\^\\d+)*`, "g"),
      display: true,
      latex: expresion => {
        const terminos = Array.from(expresion.matchAll(new RegExp(`(${dinero})/\\(1\\+i\\)\\^(\\d+)`, "g")));
        const fracciones = terminos.map(([, monto, periodo]) =>
          `\\frac{${formatearDineroLatex(monto)}}{(1+i)^{${periodo}}}`);
        const filas = [];
        for (let indice = 0; indice < fracciones.length; indice += 2) {
          const inicio = indice === 0 ? "0 &= " : "&\\quad + ";
          filas.push(`${inicio}${fracciones.slice(indice, indice + 2).join(" + ")}`);
        }
        return `\\begin{aligned}${filas.join("\\\\")}\\end{aligned}`;
      },
    },
    {
      patron: new RegExp(`VA_(\\d+) = (${dinero}) / \\(1 \\+ (-?[\\d.]+)\\)\\^(\\d+) = (${dinero})`, "g"),
      display: true,
      latex: (_expresion, periodo, flujo, tasa, exponente, valorActual) =>
        `\\mathrm{VA}_{${periodo}} = \\frac{${formatearDineroLatex(flujo)}}{(1+${tasa})^{${exponente}}} = ${formatearDineroLatex(valorActual)}`,
    },
    {
      patron: new RegExp(`0 = (?:\\(${dinero}\\)·x\\^\\d+)(?: \\+ \\(${dinero}\\)·x\\^\\d+)*`, "g"),
      display: true,
      latex: expresion => {
        const terminos = Array.from(expresion.matchAll(new RegExp(`\\((${dinero})\\)·x\\^(\\d+)`, "g")));
        const polinomio = terminos.map(([, coeficiente, grado]) =>
          `\\left(${formatearDineroLatex(coeficiente)}\\right)x^{${grado}}`);
        return `0 = ${polinomio.join(" + ")}`;
      },
    },
    {
      patron: new RegExp(`a = (${dinero}), b = (${dinero}), c = (${dinero})\\s+→\\s+Discriminante = b² − 4ac = (${numero}) − \\((${numero})\\) = (${numero})`, "g"),
      display: true,
      latex: (_expresion, a, b, c, cuadradoB, cuatroAC, discriminante) =>
        `\\begin{aligned}a &= ${formatearDineroLatex(a)} \\\\ b &= ${formatearDineroLatex(b)} \\\\ c &= ${formatearDineroLatex(c)} \\\\ \\Delta &= b^2 - 4ac \\\\ &= ${formatearNumeroLatex(cuadradoB)} - \\left(${formatearNumeroLatex(cuatroAC)}\\right) = ${formatearNumeroLatex(discriminante)}\\end{aligned}`,
    },
    {
      patron: /x = \(−b ± √Δ\) \/ \(2a\)\s+→\s+x₁ = (-?[\d,]+\.\d{6}) ,\s+x₂ = (-?[\d,]+\.\d{6})/g,
      display: true,
      latex: (_expresion, x1, x2) =>
        `x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a} \\quad x_1 = ${formatearNumeroLatex(x1)} \\quad x_2 = ${formatearNumeroLatex(x2)}`,
    },
    {
      patron: new RegExp(`VAN_incremental\\((${porcentaje})\\) = (${dinero})`, "g"),
      latex: (_expresion, tasa, valor) =>
        `\\operatorname{VAN}_{\\mathrm{incremental}}(${formatearPorcentajeLatex(tasa)}) = ${formatearDineroLatex(valor)}`,
    },
    {
      patron: new RegExp(`VAN\\((${porcentaje})\\) = (${dinero})`, "g"),
      latex: (_expresion, tasa, valor) =>
        `\\operatorname{VAN}(${formatearPorcentajeLatex(tasa)}) = ${formatearDineroLatex(valor)}`,
    },
    {
      patron: new RegExp(`x = 1 \\+ (-?[\\d.]+) = (-?[\\d.]+)`, "g"),
      latex: (_expresion, tasa, x) => `x = 1 + (${tasa}) = ${x}`,
    },
    {
      patron: new RegExp(`(${porcentaje}) (≥|<) TMAR \\((${porcentaje})\\)`, "g"),
      latex: (_expresion, tasa, operador, tmar) =>
        `${formatearPorcentajeLatex(tasa)} ${operador === "≥" ? "\\geq" : "<"} \\operatorname{TMAR}(${formatearPorcentajeLatex(tmar)})`,
    },
    {
      patron: /Tasas candidatas: (-?[\d,]+\.\d{2} %)(?:, -?[\d,]+\.\d{2} %)*/g,
      latex: expresion => {
        const tasas = expresion.match(/-?[\d,]+\.\d{2} %/g) || [];
        return `\\text{Tasas candidatas: } ${tasas.map(formatearPorcentajeLatex).join(", ")}`;
      },
    },
    {
      patron: /ΔFlujo = \[-?\d+(?:\.\d+)?(?:, -?\d+(?:\.\d+)?)*\]/g,
      latex: expresion => {
        const flujos = expresion.match(/-?\d+(?:\.\d+)?/g) || [];
        return `\\Delta \\mathrm{Flujo} = \\left[${flujos.join(", ")}\\right]`;
      },
    },
    {
      patron: /x\^[n\d]+|P\(x\) = 0/g,
      latex: expresion => expresion === "P(x) = 0"
        ? "P(x) = 0"
        : `x^{${expresion.slice(2)}}`,
    },
    {
      patron: /\[-?[\d,]+(?:\.\d+)?(?:, -?[\d,]+(?:\.\d+)?)*\]/g,
      latex: expresion => {
        const coeficientes = expresion.slice(1, -1).split(", ");
        return `\\left[${coeficientes.map(formatearNumeroLatex).join(", ")}\\right]`;
      },
    },
    {
      patron: new RegExp(porcentaje, "g"),
      latex: formatearPorcentajeLatex,
    },
    {
      patron: new RegExp(dinero, "g"),
      latex: formatearDineroLatex,
    },
  ];

  const coincidencias = reglas.flatMap(regla =>
    Array.from(contenido.matchAll(regla.patron), coincidencia => ({
      inicio: coincidencia.index,
      fin: coincidencia.index + coincidencia[0].length,
      latex: regla.latex(...coincidencia),
      display: Boolean(regla.display),
    })),
  ).sort((a, b) => a.inicio - b.inicio || b.fin - a.fin);

  let html = "";
  let texto = "";
  let cursor = 0;
  for (const coincidencia of coincidencias) {
    if (coincidencia.inicio < cursor) continue;
    texto += escaparHtml(contenido.slice(cursor, coincidencia.inicio));
    const formula = katex.renderToString(coincidencia.latex, {
      displayMode: coincidencia.display,
      throwOnError: true,
    });
    if (coincidencia.display) {
      if (texto.trim()) html += `<p>${texto}</p>`;
      texto = "";
      html += `<div class="paso__formula paso__formula--display" role="region" aria-label="Ecuación matemática" tabindex="0">${formula}</div>`;
    } else {
      texto += `<span class="paso__formula paso__formula--inline">${formula}</span>`;
    }
    cursor = coincidencia.fin;
  }
  texto += escaparHtml(contenido.slice(cursor));
  if (texto.trim()) html += `<p>${texto}</p>`;
  return html || `<p>${escaparHtml(contenido)}</p>`;
}

function formatearNumeroLatex(numero) {
  return numero.replace(/,/g, "{,}");
}

function formatearDineroLatex(dinero) {
  return formatearNumeroLatex(dinero.replace("$", "\\$"));
}

function formatearPorcentajeLatex(porcentaje) {
  return `${formatearNumeroLatex(porcentaje.replace(" %", ""))}\\%`;
}

function describirTasa(tasa, unidad) {
  const porcentaje = `${(tasa * 100).toFixed(2)} %`;
  if (unidad === "meses") {
    const anual = ((1 + tasa) ** 12 - 1) * 100;
    return `${porcentaje} mensual (equivale a ${anual.toFixed(2)} % efectivo anual)`;
  }
  return unidad === "anios" ? `${porcentaje} anual` : `${porcentaje} por periodo`;
}

function renderSolucion(resultado, datos) {
  let html = `<h3>Fundamento teórico</h3><p>${escaparHtml(resultado.fundamento_teorico)}</p>`;

  if (resultado.tipo_analisis === "incremental") {
    resultado.proyectos.forEach(proyecto => {
      const nombre = escaparHtml(proyecto.nombre);
      const tasas = proyecto.tir.length
        ? proyecto.tir.map(tasa => describirTasa(tasa, datos.unidad_periodo)).join("; ")
        : "N/D";
      html += `<h3>${nombre}</h3>`;
      html += `<p><span class="badge ${proyecto.clasificacion.cambios_signo > 1 ? "badge--mixta" : ""}">`;
      html += `${escaparHtml(proyecto.clasificacion.tipo)}</span> TIR: ${tasas}; `;
      html += `VAN a TMAR: ${Number(proyecto.van_a_tmar).toFixed(2)}</p>`;
      html += `<h4>Desarrollo de ${nombre}</h4>${renderPasos(proyecto.pasos)}`;
    });
    html += "<h3>Desarrollo del análisis incremental</h3>";
    resultado.pasos_incremental.forEach(paso => {
      html += renderPasos([paso]);
      if (paso.detalle_van) html += renderPasos(paso.detalle_van);
    });
  } else {
    html += "<h3>Clasificación de la inversión</h3>";
    html += `<p><span class="badge ${resultado.clasificacion.cambios_signo > 1 ? "badge--mixta" : ""}">`;
    html += `${escaparHtml(resultado.clasificacion.tipo)}</span></p>`;
    html += `<p>${escaparHtml(resultado.clasificacion.explicacion)}</p>`;
    html += "<h3>Desarrollo paso a paso</h3>";
    html += renderPasos(resultado.pasos);
    if (datos.unidad_periodo === "meses" && resultado.tir.length) {
      html += `<p class="entry-note"><strong>Equivalencia efectiva anual:</strong> ${resultado.tir
        .map(tasa => describirTasa(tasa, datos.unidad_periodo)).join("; ")}.</p>`;
    }
  }

  html += `<div class="respuesta-final">${escaparHtml(resultado.respuesta_final)}</div>`;
  contenedorSolucion.innerHTML = html;
}

function prepararCanvas(canvas) {
  const rectangulo = canvas.getBoundingClientRect();
  if (!rectangulo.width) return null;
  const escala = window.devicePixelRatio || 1;
  const alto = 320;
  canvas.width = Math.round(rectangulo.width * escala);
  canvas.height = Math.round(alto * escala);
  const contexto = canvas.getContext("2d");
  const estilos = getComputedStyle(document.documentElement);
  contexto.setTransform(escala, 0, 0, escala, 0, 0);
  contexto.clearRect(0, 0, rectangulo.width, alto);
  contexto.font = "12px system-ui, sans-serif";
  contexto.fillStyle = estilos.getPropertyValue("--c-ink-soft").trim();
  contexto.strokeStyle = estilos.getPropertyValue("--c-border").trim();
  return { contexto, ancho: rectangulo.width, alto };
}

function formatoCompacto(valor) {
  return new Intl.NumberFormat("es", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(valor);
}

function dibujarEjes(contexto, ancho, alto, minimo, maximo, margen) {
  const { izquierda, derecha, arriba, abajo } = margen;
  const altoGrafico = alto - arriba - abajo;
  const anchoGrafico = ancho - izquierda - derecha;
  const rango = maximo - minimo || 1;
  contexto.textAlign = "right";
  contexto.textBaseline = "middle";
  for (let i = 0; i <= 4; i++) {
    const valor = maximo - (rango * i / 4);
    const y = arriba + altoGrafico * i / 4;
    contexto.beginPath();
    contexto.moveTo(izquierda, y);
    contexto.lineTo(ancho - derecha, y);
    contexto.stroke();
    contexto.fillText(formatoCompacto(valor), izquierda - 8, y);
  }
  contexto.beginPath();
  contexto.moveTo(izquierda, arriba);
  contexto.lineTo(izquierda, alto - abajo);
  contexto.lineTo(ancho - derecha, alto - abajo);
  contexto.stroke();
  return {
    izquierda,
    arriba,
    anchoGrafico,
    altoGrafico,
    y: valor => arriba + (maximo - valor) / rango * altoGrafico,
  };
}

function distribucionLeyenda(cantidad, ancho) {
  const columnas = Math.max(1, Math.floor((ancho - 76) / 150));
  const filas = Math.ceil(cantidad / columnas);
  return { columnas, filas, alto: filas * 16 + 14 };
}

function dibujarFlujos(canvas, series) {
  const lienzo = prepararCanvas(canvas);
  if (!lienzo) return;
  const { contexto, ancho, alto } = lienzo;
  const valores = series.flatMap(serie => serie.datos.map(dato => dato.monto));
  const minimo = Math.min(0, ...valores);
  const maximo = Math.max(0, ...valores);
  const leyenda = distribucionLeyenda(series.length, ancho);
  const margen = { izquierda: 62, derecha: 14, arriba: Math.max(34, leyenda.alto), abajo: 42 };
  const ejes = dibujarEjes(contexto, ancho, alto, minimo, maximo, margen);
  const periodos = Math.max(...series.map(serie => serie.datos.length));
  const anchoGrupo = ejes.anchoGrafico / periodos;
  const anchoBarra = Math.max(2, Math.min(28, anchoGrupo * 0.72 / series.length));
  const yCero = ejes.y(0);

  series.forEach((serie, indiceSerie) => {
    contexto.fillStyle = coloresGrafico[indiceSerie % coloresGrafico.length];
    serie.datos.forEach((dato, indicePeriodo) => {
      const xCentro = ejes.izquierda + anchoGrupo * (indicePeriodo + 0.5);
      const x = xCentro + (indiceSerie - (series.length - 1) / 2) * anchoBarra - anchoBarra / 2;
      const yValor = ejes.y(dato.monto);
      contexto.fillRect(x, Math.min(yCero, yValor), anchoBarra, Math.max(1, Math.abs(yCero - yValor)));
    });
  });

  contexto.textAlign = "center";
  contexto.textBaseline = "top";
  const saltoEtiqueta = Math.max(1, Math.ceil(periodos / 10));
  for (let periodo = 0; periodo < periodos; periodo += saltoEtiqueta) {
    const x = ejes.izquierda + anchoGrupo * (periodo + 0.5);
    contexto.fillText(`t${periodo}`, x, alto - margen.abajo + 8);
  }
  dibujarLeyenda(contexto, series.map((serie, i) => ({
    nombre: serie.nombre,
    color: coloresGrafico[i % coloresGrafico.length],
  })), ancho, leyenda.columnas);
}

function dibujarCurvas(canvas, series) {
  const lienzo = prepararCanvas(canvas);
  if (!lienzo) return;
  const { contexto, ancho, alto } = lienzo;
  const valores = series.flatMap(serie => serie.datos.map(dato => dato.van));
  let minimo = Math.min(0, ...valores);
  let maximo = Math.max(0, ...valores);
  if (minimo === maximo) {
    minimo -= 1;
    maximo += 1;
  }
  const leyenda = distribucionLeyenda(series.length, ancho);
  const margen = { izquierda: 62, derecha: 14, arriba: Math.max(42, leyenda.alto), abajo: 42 };
  const ejes = dibujarEjes(contexto, ancho, alto, minimo, maximo, margen);
  const puntos = Math.max(...series.map(serie => serie.datos.length));
  const anchoGrupo = ejes.anchoGrafico / Math.max(1, puntos - 1);

  series.forEach((serie, indice) => {
    contexto.strokeStyle = coloresGrafico[indice % coloresGrafico.length];
    contexto.lineWidth = 2;
    contexto.beginPath();
    serie.datos.forEach((dato, punto) => {
      const x = ejes.izquierda + anchoGrupo * punto;
      const y = ejes.y(dato.van);
      if (punto === 0) contexto.moveTo(x, y);
      else contexto.lineTo(x, y);
    });
    contexto.stroke();
  });

  contexto.fillStyle = getComputedStyle(document.documentElement)
    .getPropertyValue("--c-ink-soft").trim();
  contexto.textAlign = "center";
  contexto.textBaseline = "top";
  const tasas = series[0].datos;
  const saltoEtiqueta = Math.max(1, Math.ceil(tasas.length / 8));
  for (let i = 0; i < tasas.length; i += saltoEtiqueta) {
    const x = ejes.izquierda + anchoGrupo * i;
    contexto.fillText(`${(tasas[i].tasa * 100).toFixed(0)}%`, x, alto - margen.abajo + 8);
  }
  dibujarLeyenda(contexto, series.map((serie, i) => ({
    nombre: serie.nombre,
    color: coloresGrafico[i % coloresGrafico.length],
  })), ancho, leyenda.columnas);
}

function dibujarLeyenda(contexto, elementos, ancho, columnas) {
  contexto.font = "12px system-ui, sans-serif";
  contexto.textAlign = "left";
  contexto.textBaseline = "middle";
  elementos.forEach((elemento, indice) => {
    const columna = indice % columnas;
    const fila = Math.floor(indice / columnas);
    const x = 68 + columna * (ancho - 78) / columnas;
    const y = 12 + fila * 16;
    contexto.fillStyle = elemento.color;
    contexto.fillRect(x, y - 5, 10, 10);
    contexto.fillStyle = getComputedStyle(document.documentElement)
      .getPropertyValue("--c-ink-soft").trim();
    const nombre = elemento.nombre.length > 18
      ? `${elemento.nombre.slice(0, 16)}…`
      : elemento.nombre;
    contexto.fillText(nombre, x + 15, y);
  });
}

function renderGraficos(resultado) {
  const vacio = document.getElementById("graficos-empty");
  vacio.hidden = true;
  const datosProyectos = resultado.tipo_analisis === "incremental"
    ? resultado.proyectos
    : [{
        nombre: resultado.proyecto.nombre,
        grafico_flujo: resultado.graficos.flujo_caja,
        grafico_van: resultado.graficos.curva_van,
      }];
  const seriesFlujos = datosProyectos.map(proyecto => ({
    nombre: proyecto.nombre,
    datos: proyecto.grafico_flujo,
  }));
  const seriesVan = datosProyectos.map(proyecto => ({
    nombre: proyecto.nombre,
    datos: proyecto.grafico_van,
  }));
  dibujarFlujos(document.getElementById("chart-flujo"), seriesFlujos);
  dibujarCurvas(document.getElementById("chart-van"), seriesVan);
}

window.addEventListener("resize", () => {
  if (ultimoResultado && document.getElementById("tab-graficos").classList.contains("is-active")) {
    renderGraficos(ultimoResultado);
  }
});

renderProyectos();
