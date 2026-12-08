# TIR+ — Calculadora de Tasa Interna de Retorno

Aplicación académica para resolver ejercicios de VAN y TIR. Permite ingresar
los flujos manualmente o pedir a Groq que los extraiga de un enunciado escrito
y/o una imagen. Groq solo organiza los datos: el cálculo final de VAN, TIR y la
comparación incremental siempre se realiza con Python.

## Funcionalidades

- TIR de un proyecto, incluyendo la búsqueda de raíces reales múltiples.
- Desarrollo de la ecuación del VAN y pasos de resolución.
- Cálculo del VAN a una TMAR opcional y evaluación de conveniencia.
- Comparación incremental de dos o más alternativas con una TMAR.
- Gráficos de los flujos y de la curva VAN/tasa.
- Análisis avanzado de texto e imágenes con Groq, con revisión y edición de
  los flujos antes de resolver.
- Guía paso a paso para ingresar inversiones, ingresos, costos, salvamento,
  periodos y TMAR.
- Preferencia de tema claro, oscuro o según el sistema.
- Iconos SVG para navegación, herramientas y selección del tema, con favicon y
  logo de TIR+ propios.
- Banner WebP en la portada que ilustra la inversión inicial y los flujos futuros.
- Periodos y alternativas añadibles desde la interfaz, sin un máximo fijo de proyectos.
- Asistentes para registrar una inversión, repetir ingresos/costos en un rango de periodos
  y sumar un valor de salvamento o venta al periodo final, además de generar flujos con un
  gradiente aritmético opcional.
- Gráficos dibujados en el navegador, sin CDN ni conexión a internet durante el uso.

El signo depende del punto de vista: dinero recibido positivo y pagado negativo.
En una inversión típica, el desembolso inicial es negativo; para calcular el interés
de un préstamo desde quien lo recibe, el préstamo es positivo y sus cuotas negativas.
Los ingresos se ingresan positivos y los costos negativos. El asistente de flujos repetidos puede reemplazar el flujo
de un rango o sumarse a los valores existentes cuando coinciden varios conceptos
en un periodo. El asistente de salvamento suma el valor ingresado al último periodo.
La tabla siempre muestra el flujo final que usará el motor. También se puede editar
cualquier celda directamente. Las tasas se interpretan en la unidad de los periodos
(por ejemplo, periodos mensuales producen una TIR mensual).
El asistente de gradiente aritmético es opcional: genera los flujos desde el periodo 1
con la fórmula `A + (t - 1) × G` hasta el periodo indicado. `A` es el flujo del primer
periodo y `G` el cambio fijo por periodo; un valor negativo representa una disminución.
La unidad de los periodos debe coincidir con la del gradiente. El salvamento se aplica
por separado al último periodo.
El selector permite indicar años o meses: al trabajar con meses, la TIR también
se muestra como tasa efectiva anual equivalente y la TMAR ingresada como anual
se convierte a su equivalente mensual. Para otra unidad, selecciona «Otra / no
especificada». Puedes indicar opcionalmente cuántos periodos de esa unidad hay
por año (por ejemplo, 24 quincenas); así se muestra la TIR por periodo y su tasa
efectiva anual equivalente, y la TMAR anual se convierte a la tasa del periodo.
Si dejas ese dato vacío, la TIR y la TMAR se interpretan por periodo.

La entrada manual funciona sin una clave de IA. La función avanzada envía el
texto y/o la imagen a Groq para proponer flujos; revisa esos valores antes de
resolver. Para cálculos financieros previos que no aparecen como flujos
(por ejemplo, determinar una cuota o impuestos), calcula ese importe e ingrésalo
en el periodo correspondiente.

## Requisitos

- Python 3.11, 3.12 o 3.13.
- Una clave de Groq solo si se utilizarán las funciones avanzadas.
- Conexión a internet para consultar Groq. La entrada manual y los gráficos
  dibujados en el navegador funcionan sin ese servicio.

## Instalación y ejecución

### Windows (PowerShell)

Instala Python 3.11, 3.12 o 3.13 desde <https://www.python.org/downloads/> y
abre PowerShell en la carpeta del proyecto. Si aún no tienes el código, clona
el repositorio y entra a su carpeta:

```powershell
git clone https://github.com/ChecoAgudo/tir_calculator.git
cd tir_calculator
```

Después crea el entorno virtual e instala las dependencias:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe app.py
```

Si tienes Python 3.11 o 3.12 en lugar de 3.13, cambia `py -3.13` por
`py -3.11` o `py -3.12`. No es necesario activar el entorno virtual: los
comandos usan directamente su intérprete y así evitan problemas con la
política de ejecución de PowerShell. Deja esa ventana abierta mientras uses
la aplicación; para detenerla pulsa `Ctrl+C`.

### macOS / Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
cp .env.example .env
python app.py
```

Abre <http://localhost:5000> para usar la aplicación. Para comprobar que está
funcionando, abre <http://localhost:5000/api/salud>; debe responder
`{"estado":"ok"}`. Si el puerto 5000 está ocupado, detén la otra aplicación
que lo utiliza y vuelve a iniciar esta.

Edita `.env` y añade tu clave real de Groq:

```text
GROQ_API_KEY=tu_clave_de_groq
GROQ_MODEL=qwen/qwen3.8-27b
```

No subas `.env` a GitHub. Si no configuras la clave, la resolución manual
seguirá funcionando; la pestaña avanzada mostrará un error claro al intentar
consultar Groq.

## Uso

1. Selecciona TIR individual o comparación incremental. En modo incremental
   aparecen dos alternativas; usa «Agregar alternativa» para añadir más.
2. Usa el asistente de inversión para escribir el monto positivo; la aplicación
   lo registra negativo en el periodo 0. Si calculas un préstamo desde quien lo
   recibe, escribe el préstamo positivo directamente en la tabla y las cuotas
   negativas.
3. Para un beneficio o costo repetido, especifica los periodos inicial y final
   y el monto por periodo. Usa «Reemplazar» para llenar el rango o «Sumar» cuando
   deseas combinarlo con un flujo ya ingresado.
4. Si los flujos cambian en una cantidad fija, usa «Ingreso con gradiente aritmético»:
   escribe el flujo del periodo 1 (`A`), el incremento o decremento por periodo (`G`)
   y el último periodo (`N`). El asistente genera `A`, `A + G`, `A + 2G`…; úsalo
   únicamente cuando el ejercicio incluya un gradiente.
5. Si hay salvamento o venta, escribe su valor en el asistente correspondiente.
   Se suma al flujo del último periodo; no lo vuelvas a incluir en la tabla.
6. Ingresa directamente en la tabla los flujos que varían entre periodos. Usa
   «Agregar periodo» o «Quitar último periodo» para ajustar la duración. Todas
   las alternativas mantienen el mismo número de periodos. En periodos sin
   movimientos (por ejemplo, antes de la primera cuota), escribe `0`.
7. Introduce la TMAR como porcentaje (por ejemplo, `13` para 13%). Es obligatoria
   para el análisis incremental. Con periodos en meses se interpreta como tasa
   anual y se convierte automáticamente a mensual. En otra unidad, indica
   periodos por año si la TMAR está expresada como anual; si no, se usa por periodo.
8. Pulsa «Resolver ejercicio» para consultar los pasos, el resultado y los
   gráficos.

Para usar «Funciones avanzadas», escribe el problema, adjunta una imagen legible
o usa ambas entradas y pulsa «Analizar con Groq». Revisa los flujos que se
copian a «Ingreso de datos», corrige cualquier lectura y luego pulsa
«Resolver ejercicio». Groq no calcula la TIR. La pestaña «Guía de ayuda»
explica con ejemplos cómo representar los flujos.

## Ejemplo

Para una inversión de 1000, un beneficio de 1000 en el periodo 1 y otro de 250
en el periodo 2, aplica una inversión inicial de `1000` y registra los flujos
restantes en la tabla. La solución es aproximadamente `20.71 %` por periodo.
Si la TMAR es 10 %, el VAN a esa TMAR permite evaluar la conveniencia.

Para una inversión de 35 000, un ingreso anual inicial de 7 800, incremento
de 600 por año durante 5 años y salvamento de 6 000, el asistente produce los
flujos `-35000, 7800, 8400, 9000, 9600, 16200`. El último flujo suma el ingreso
del año 5 (`7800 + 4 × 600`) y el salvamento. Con una TMAR de 8 %, la TIR es
aproximadamente `12.37 %` y el VAN es `$4,650.09`.

## Identidad visual e iconos

Los recursos visuales de la interfaz se guardan en `static/img/`:

- `favicon.svg`: icono que aparece en la pestaña del navegador. La referencia
  está en el `<head>` de `templates/index.html`.
- `tir-logo.svg`: logo horizontal de la barra superior. Puedes reemplazar el
  archivo por tu propio diseño manteniendo ese nombre y la proporción horizontal.
- `icons.svg`: colección de iconos pequeños en formato SVG. Cada icono es un
  `<symbol>` con un identificador, por ejemplo `icon-home` o `icon-sun`.
- `hero-cashflows.webp`: ilustración de la portada que explica los egresos e
  ingresos por periodo. Puedes cambiar la imagen manteniendo el mismo nombre.

Para agregar un icono de navegación, primero crea un `<symbol>` en
`static/img/icons.svg` con `viewBox="0 0 24 24"` y trazo `currentColor`. Después,
úsalo en el botón correspondiente de `templates/index.html`:

```html
<svg class="icon" aria-hidden="true">
  <use href="{{ url_for('static', filename='img/icons.svg') }}#icon-home"></use>
</svg>
```

Conserva el texto del botón para que la navegación siga siendo comprensible y
accesible; `aria-hidden="true"` oculta solamente el dibujo decorativo a los
lectores de pantalla. El menú de tema usa `icon-monitor`, `icon-sun` e
`icon-moon`. Si cambias sus identificadores, actualiza también el mapeo de
`aplicarTema` en `static/js/app.js`. Los botones que se crean dinámicamente
desde JavaScript usan `svgIcono("identificador")` para mantener los mismos
iconos y estilos.

El icono de imagen vacío de «Funciones avanzadas» es un símbolo de `icons.svg`;
al seleccionar un archivo válido se reemplaza por su vista previa. Para que el
favicon nuevo aparezca después de cambiarlo, actualiza o recarga la página sin
caché del navegador.

## Pruebas

En Windows (PowerShell):

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

En macOS / Linux, con el entorno virtual activado:

```bash
python -m unittest discover -s tests
```

## Despliegue

La entrada manual funciona sin variables de entorno. Para usar las funciones
avanzadas configura `GROQ_API_KEY` y, opcionalmente, `GROQ_MODEL` en el entorno
del despliegue. El archivo `.python-version` fija Python 3.12 para los
despliegues; la versión de NumPy de `requirements.txt` también permite instalar
el proyecto con Python 3.13 en desarrollo local.

### Render — opción recomendada para un despliegue gratuito

El repositorio incluye `render.yaml` con el plan gratuito, el comando de
instalación y el comando de inicio.

1. Sube el proyecto a un repositorio de GitHub. Comprueba que `render.yaml`,
   `.python-version` y `requirements.txt` estén en la raíz.
2. Crea una cuenta en Render y conecta GitHub.
3. En el Dashboard selecciona **New → Blueprint** y elige este repositorio y
   la rama que quieras desplegar.
4. Render leerá `render.yaml`. Revisa que el servicio `tir-calculadora` muestre
   el plan **Free** y confirma la aplicación del Blueprint.
5. Espera a que el despliegue termine y abre la URL `.onrender.com` que Render
   muestra para el servicio.
6. Comprueba la página principal y visita `/api/salud`; debe responder
   `{"estado":"ok"}`.

Si el nombre `tir-calculadora` ya está ocupado en Render, cambia `name` en
`render.yaml`, sube el cambio y vuelve a aplicar el Blueprint. También puedes
crear un **Web Service** manualmente usando:

- Root Directory: `.`
- Build Command: `pip install -r requirements.txt`
- Start Command: `gunicorn app:app`
- Instance Type: **Free**

Los servicios gratuitos de Render se duermen después de 15 minutos sin tráfico
y el siguiente acceso puede tardar alrededor de un minuto en iniciar. El sistema
de archivos del servicio no es persistente; esta aplicación no guarda ejercicios
ni necesita una base de datos. El plan gratuito tiene límites de uso que Render
puede actualizar.

### Vercel

El proyecto ya incluye `vercel.json`, `api/index.py` y `.python-version`. La
configuración enruta la aplicación Flask a una función Python y sirve los
archivos de `static/`.

1. Sube el proyecto a GitHub, incluyendo `vercel.json`, `api/index.py`,
   `templates/`, `static/`, `requirements.txt` y `.python-version`.
2. Inicia sesión en Vercel y selecciona **Add New → Project**.
3. Importa el repositorio de GitHub y confirma que **Root Directory** sea la
   raíz del repositorio.
4. Deja que Vercel use `vercel.json`; no establezcas un Output Directory ni
   reemplaces la configuración de builds/rutas del proyecto.
5. Si Vercel solicita un framework, selecciona **Other** para mantener los
   builds y las rutas de `vercel.json`. Agrega `GROQ_API_KEY` y `GROQ_MODEL` en
   **Settings → Environment Variables**. Mantén la clave como secreto; no la
   incluyas en Git.
6. Pulsa **Deploy**. Cuando termine, abre la URL que Vercel asigna y prueba
   también `/api/salud`.

Cada `push` a la rama conectada genera un nuevo despliegue. También puedes
importar el repositorio desde la CLI de Vercel. Si la página carga sin estilos,
revisa los logs y confirma que el directorio raíz y el `vercel.json` incluidos
en el despliegue son los de este proyecto.

El plan Hobby de Vercel aparece actualmente como $0/mes en su [página de
precios](https://vercel.com/pricing); revisa allí las condiciones y límites
vigentes. Vercel ejecuta Flask como una función serverless, mientras que Render
mantiene un servicio web que puede dormir cuando está inactivo. Para este
proyecto, Render suele ser el camino más directo porque el repositorio ya
contiene un Blueprint gratuito configurado.
