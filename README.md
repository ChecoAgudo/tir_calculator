# TIR+ — Calculadora de VAN y TIR

Aplicación académica para calcular la Tasa Interna de Retorno (TIR), el Valor
Actual Neto (VAN) y comparar alternativas de inversión. La interfaz está
construida con Streamlit y el motor de cálculo se ejecuta localmente en Python.
No requiere API, claves de proveedores externos ni una base de datos.

## Funcionalidades

- TIR de un proyecto, incluida la detección de raíces reales múltiples.
- Desarrollo de la ecuación del VAN y pasos de resolución.
- Cálculo del VAN a una TMAR opcional y evaluación de conveniencia.
- Comparación incremental de dos o más alternativas con TMAR obligatoria.
- Tabla editable de flujos, con periodos compartidos entre alternativas.
- Asistentes para registrar una inversión inicial, repetir un flujo en un rango
  y sumar un valor de salvamento o venta al último periodo.
- Gráficos de flujos de caja y de la curva VAN/tasa.
- TIR mensual y su equivalencia efectiva anual; la TMAR anual se convierte a
  tasa mensual para los ejercicios con periodos mensuales.

El periodo 0 suele ser una inversión negativa. Ingresa los ingresos como
positivos y los costos como negativos. Los asistentes para inversión, flujos
repetidos y salvamento actualizan la tabla; puedes editar cualquier celda
directamente. Cuando no existe flujo en un periodo, ingresa `0`.

La aplicación resuelve flujos numéricos; no interpreta enunciados, imágenes ni
fórmulas simbólicas. Si el enunciado requiere cálculos previos que no forman
parte del motor (por ejemplo, impuestos o cuotas), calcula esos importes y
regístralos como flujos.

## Requisitos

- Python 3.12 (versión indicada en `.python-version`).
- `pip` para instalar las dependencias de `requirements.txt`.

## Instalación y ejecución local

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
streamlit run app.py
```

### macOS / Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
streamlit run app.py
```

Streamlit abrirá la aplicación en el navegador; normalmente la dirección es
<http://localhost:8501>. Para detenerla, pulsa `Ctrl+C` en la terminal.

## Uso

1. En la barra lateral, selecciona TIR individual o análisis incremental.
2. Indica si los periodos representan años, meses u otra unidad. La TMAR es
   opcional para un proyecto individual y obligatoria en el análisis incremental.
   Escríbela como porcentaje: por ejemplo, `13` representa 13 %.
3. Edita los flujos netos por periodo. El periodo 0 corresponde al flujo inicial.
   Usa `Agregar periodo` o `Quitar último periodo` para cambiar la duración.
4. En modo incremental, agrega las alternativas necesarias. Todas conservan la
   misma cantidad de periodos.
5. Si resulta práctico, usa los asistentes para aplicar inversión inicial,
   flujos repetidos o salvamento. Revisa el resultado en la tabla editable.
6. Pulsa **Resolver ejercicio** para consultar la clasificación, el desarrollo,
   la respuesta y los gráficos.

Para periodos mensuales, la TMAR se interpreta como tasa anual y se convierte
automáticamente a mensual. Para otra unidad/no especificada, la TMAR se ingresa
directamente por periodo.

## Ejemplo

En un proyecto con inversión inicial de 1000, beneficio de 1000 en el periodo 1
y beneficio de 250 en el periodo 2, ingresa los flujos `-1000`, `1000` y `250`.
La TIR es aproximadamente `20.71 %` por periodo. Si la TMAR es 10 %, el VAN a
esa tasa permite evaluar la conveniencia.

## Pruebas

```bash
python -m unittest discover -s tests
```

## Despliegue con Streamlit Community Cloud

La opción recomendada es desplegar desde el repositorio de GitHub usando
[Streamlit Community Cloud](https://share.streamlit.io/). El proyecto incluye
`requirements.txt` para instalar Streamlit, Pandas, PyArrow y NumPy. La versión
de Python para el despliegue se selecciona desde la configuración avanzada de
la aplicación; elige Python 3.12 para mantenerla alineada con `.python-version`.

1. Sube el proyecto a un repositorio de GitHub.
2. Inicia sesión en Streamlit Community Cloud con GitHub y autoriza el acceso
   al repositorio.
3. Selecciona **Create app** y elige el repositorio, la rama y `app.py` como
   archivo principal.
4. En **Advanced settings**, selecciona Python 3.12.
5. Pulsa **Deploy**. Streamlit instalará las dependencias y publicará la URL
   de la aplicación.
6. Abre esa URL y prueba un cálculo individual y, si lo necesitas, uno
   incremental.

No hay que configurar variables secretas ni servicios externos. La aplicación
no conserva los ejercicios después de cerrar la sesión. Cada cambio subido a la
rama desplegada puede publicarse desde el panel de Streamlit Community Cloud.

### Ejecución en otro servicio

Si se usa un servicio que permita ejecutar procesos web de Python, el comando
de inicio es:

```bash
streamlit run app.py --server.address 0.0.0.0 --server.port $PORT
```

Configura `$PORT` con el puerto asignado por el proveedor. En Windows, usa el
comando de entorno equivalente que admita ese proveedor.
