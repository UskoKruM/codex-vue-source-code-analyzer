# 🔎 Analizador de código fuente

Aplicación web para inspeccionar proyectos de programación comprimidos en `.zip` o `.rar`. El análisis ocurre por completo en un Web Worker aislado dentro del navegador: extrae el contenido, identifica archivos de código, cuenta las líneas no vacías y presenta la distribución por lenguaje, extensión y archivo.

El nombre visible de la aplicación se toma de `VITE_APP_NAME`, definido en `.env`.

## ✨ Funcionalidad

- Carga mediante selector de archivos o arrastrar y soltar.
- Lectura local de archivos ZIP con JSZip y RAR con `node-unrar-js`/WebAssembly.
- Procesamiento aislado en un Web Worker, con cancelación manual accesible y límite de tiempo.
- Validación de formato, tamaño y contenido con Zod.
- Conteo de líneas con contenido; las líneas vacías o compuestas solo por espacios no se contabilizan.
- Detección de más de 40 extensiones y nombres especiales como `Dockerfile` y `Makefile`.
- Resumen de líneas, archivos, lenguajes, extensiones, tamaño e ignorados.
- Distribución porcentual por lenguaje y por extensión.
- Tabla detallada con búsqueda, filtro, ordenación y carga progresiva.
- Exportación del detalle en CSV y TXT, con neutralización de fórmulas para hojas de cálculo.
- Reinicio del informe para analizar otro proyecto sin recargar la aplicación.
- Modo claro/oscuro persistente, detección inicial del sistema y transiciones suaves.
- Interfaz responsive, accesible por teclado y compatible con preferencias de movimiento reducido.
- Animaciones de entrada mediante `animate.css`.

## 🔒 Privacidad y límites

Los archivos no se envían a un backend ni a servicios externos. La extracción y el análisis se ejecutan en la sesión actual del navegador.

Para proteger la memoria del navegador se aplican estos límites:

- Archivo comprimido: 100 MB como máximo.
- Cantidad de entradas: 10,000 como máximo.
- Tamaño total declarado dentro del archivo: 1 GB como máximo, incluyendo entradas que después se omitan.
- Archivo fuente individual extraído: 5 MB como máximo.
- Suma de archivos fuente extraídos: 50 MB como máximo.
- Ratio máximo de compresión para archivos fuente: 200:1.
- La cuota RAR se aplica también a cada bloque real que WebAssembly intenta escribir, antes de reservarlo en memoria, y el tamaño final debe coincidir con su cabecera.
- El proceso aislado se puede cancelar y termina automáticamente si supera los 2 minutos.
- La firma binaria debe coincidir con el formato declarado y cada entrada ZIP se valida mediante CRC durante la extracción.
- Se rechazan rutas internas absolutas, inseguras, duplicadas después de normalizar separadores, excesivamente largas o con caracteres de control.
- Se omiten binarios y directorios generados o de dependencias como `node_modules`, `dist`, `build`, `.git`, `coverage`, `vendor`, `.nuxt` y `.next`.
- Los archivos RAR cifrados, sólidos o multipartes no se procesan desde esta interfaz.

## 🧰 Tecnologías

- Vue 3 + Composition API + TypeScript estricto.
- Vite 8.
- Tailwind CSS 4 y `@nuxt/ui` 4.
- Zod 4 para schemas.
- JSZip y `node-unrar-js` para extracción.
- Roboto descargada durante el build con `vite-plugin-webfont-dl`.
- `animate.css` para transiciones de entrada.
- ESLint 10 y configuración TypeScript/Vue con información de tipos.
- Vitest 5, Vue Test Utils y jsdom para pruebas unitarias.
- Playwright para pruebas E2E en Chromium contra el build real de producción.

Las dependencias fueron revisadas el 1 de diciembre de 2026 usando versiones compatibles con Node 24. TypeScript se mantiene en `6.0.3`: TypeScript 7 todavía no es compatible con la cadena actual de `vue-tsc` y `typescript-eslint`.

## ✅ Requisitos

- Node.js `^24.0.0`.
- npm `>=12.0.0`.

## 🚀 Instalación y ejecución

```bash
npm install
npm run dev
```

La aplicación se abre por defecto en `http://localhost:3000`.

Para crear y previsualizar el build de producción:

```bash
npm run build
npm run preview
```

## ⚙️ Variables de entorno

Crea `.env` a partir del ejemplo incluido y define el nombre de la aplicación:

```dotenv
VITE_APP_NAME=mi-analizador
VITE_BASE_PATH=/
```

El schema exige un nombre no vacío compuesto por letras, números, espacios, guion o guion bajo. Para desplegar bajo una subruta, configura una ruta absoluta terminada en `/`, por ejemplo `VITE_BASE_PATH=/tools/source-analyzer/`. Vite, el router y los recursos públicos utilizarán el mismo prefijo.

## 🧪 Scripts disponibles

| Comando                       | Descripción                                          |
| ----------------------------- | ---------------------------------------------------- |
| `npm run dev`                 | Inicia Vite en modo desarrollo.                      |
| `npm run build`               | Genera el bundle de producción en `dist/`.           |
| `npm run preview`             | Sirve el build generado.                             |
| `npm run lint`                | Ejecuta ESLint sobre TypeScript y Vue.               |
| `npm run lint:fix`            | Corrige automáticamente reglas aplicables.           |
| `npm run typecheck`           | Ejecuta el análisis estático con `vue-tsc`.          |
| `npm run test`                | Ejecuta las pruebas unitarias.                       |
| `npm run test:unit`           | Ejecuta Vitest una vez.                              |
| `npm run test:unit:watch`     | Ejecuta Vitest en modo observación.                  |
| `npm run test:coverage`       | Genera cobertura en `coverage/`.                     |
| `npm run test:coverage:watch` | Mantiene Vitest y la cobertura en observación.       |
| `npm run test:e2e`            | Compila producción y ejecuta Playwright en Chromium. |
| `npm run test:e2e:ui`         | Compila producción y abre la interfaz de Playwright. |
| `npm run test:all`            | Ejecuta pruebas unitarias, build y E2E.              |

Antes de la primera ejecución E2E puede ser necesario instalar el navegador administrado por Playwright:

```bash
npx playwright install chromium
```

## 🗂️ Estructura

```text
src/
├── assets/                 # CSS global, tokens y diseño responsive
├── components/             # Carga, resumen, gráficos, breakdowns y tabla
├── composables/            # Tema y flujo reactivo de análisis
├── config/                 # Lectura y validación del entorno
├── schemas/                # Schemas Zod del archivo comprimido
├── types/                  # Contratos del dominio
├── utils/                  # Extracción, detección, conteo y formato
├── workers/                # Worker aislado, protocolo y cliente cancelable
├── App.vue
└── main.ts
tests/
├── e2e/                    # Flujo completo en navegador
├── unit/
│   ├── components/         # Presentación, accesibilidad y ciclo de vida de gráficos
│   ├── composables/        # Estado, concurrencia, cancelación y tema
│   ├── schemas/            # Límites exactos y entradas inválidas
│   ├── utils/              # Extracción, seguridad, conteo y exportación
│   └── workers/            # Protocolo, errores, timeout y terminación
├── global-setup.ts         # Servidor preview administrado durante las E2E
├── playwright.config.ts
└── setup.ts
```

Las pruebas reflejan la organización de `src` para facilitar localizar el test asociado a cada módulo.

## 🔄 Flujo técnico

1. `archiveFileSchema` valida tipo lógico, extensión, contenido y tamaño.
2. `readArchive` selecciona el lector ZIP o RAR.
3. Un Web Worker extraíble y terminable ejecuta el procesamiento sin bloquear la interfaz.
4. Cada entrada se normaliza, se filtra por ruta/extensión y se comprueba para evitar contenido binario.
5. El contador UTF-8 procesa los bloques incrementalmente y descarta el código fuente después de obtener líneas y tamaño.
6. `analyzeProjectFiles` genera métricas por archivo y agregaciones por lenguaje y extensión.
7. Los componentes reciben únicamente el reporte tipado, nunca el contenido de los archivos fuente.

El porcentaje se calcula sobre el total de líneas no vacías:

```text
porcentaje = (líneas del grupo / líneas totales) × 100
```

## 🧩 Extender lenguajes

Las asociaciones se mantienen en `src/utils/language-map.ts`. Para añadir soporte, incorpora una entrada a `languageByExtension` con el nombre y color del lenguaje. Los nombres de archivo sin extensión se incorporan en `languageByFilename`.

## 🛡️ Calidad

La configuración activa TypeScript estricto, ESLint con reglas informadas por tipos, Vitest con reporte de cobertura y Playwright con capturas/trazas en fallos. Las E2E compilan primero la aplicación, levantan el preview mediante un setup global y cierran el servidor al terminar. El paralelismo está limitado a cuatro workers en local y dos en CI para conservar estabilidad sin perder velocidad.

La suite actual contiene 129 pruebas unitarias y 15 pruebas E2E. La cobertura medida con V8 es:

| Métrica    | Cobertura |
| ---------- | --------: |
| Statements |    90.72% |
| Branches   |    84.41% |
| Functions  |    89.13% |
| Lines      |    90.98% |

Se validan, entre otros escenarios:

- Archivos fuente vacíos, binarios, formatos incorrectos y proyectos sin código compatible.
- ZIP dañados, CRC inválido, ratios de compresión sospechosos y exceso de entradas.
- RAR cifrados, sólidos, multipartes, fallos al cargar WebAssembly y diferencias entre tamaños declarados y extraídos.
- Rutas absolutas, traversal, caracteres de control y colisiones después de normalizar separadores.
- Límites por archivo, acumulados y totales, incluyendo entradas que finalmente se omiten.
- Conteo incremental UTF-8 a través de bloques arbitrarios.
- Cancelación, sustitución de análisis, timeout, errores y terminación del Web Worker.
- Renderizado responsive de gráficos, cambios de tema, redimensionado y liberación de recursos ECharts.
- Búsqueda, filtros, ordenación, carga progresiva, exportaciones seguras y neutralización de fórmulas.
- Reinicio de un informe y análisis posterior de un segundo proyecto.

El flujo recomendado antes de integrar cambios es:

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm run test:e2e
```

# 🌍 Por si deseas contactarme 👨‍💻 :

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Oscar_Garcia-0077B5?style=for-the-badge&logo=linkedin&logoColor=white&labelColor=101010)](https://pe.linkedin.com/in/uskokrum2010)
[![YouTube](https://img.shields.io/badge/YouTube-UskoKruM2010-FF0000?style=for-the-badge&logo=youtube&logoColor=white&labelColor=101010)](https://youtube.com/uskokrum2010)
[![Twitter](https://img.shields.io/badge/Twitter-@uskokrum2010-1DA1F2?style=for-the-badge&logo=twitter&logoColor=white&labelColor=101010)](https://twitter.com/uskokrum2010)
[![Instagram](https://img.shields.io/badge/Instagram-@uskokrum2010-E4405F?style=for-the-badge&logo=instagram&logoColor=white&labelColor=101010)](https://instagram.com/uskokrum2010)
[![Facebook](https://img.shields.io/badge/Facebook-@uskokrum2010-1877F2?style=for-the-badge&logo=facebook&logoColor=white&labelColor=101010)](https://facebook.com/uskokrum2010)
[![Udemy](https://img.shields.io/badge/Udemy-Oscar_Garcia-EC5252?style=for-the-badge&logo=udemy&logoColor=white&labelColor=101010)](https://www.udemy.com/course/sql-para-administracion-de-bases-de-datos-con-mysql/)
[![Web](https://img.shields.io/badge/My_Website-uskokrum2010.com-14a1f0?style=for-the-badge&logo=dev.to&logoColor=white&labelColor=101010)](https://uskokrum2010.com)
[![Email](https://img.shields.io/badge/uskokrum2010@gmail.com-mi_email_personal-D14836?style=for-the-badge&logo=gmail&logoColor=white&labelColor=101010)](mailto:uskokrum2010@gmail.com)
