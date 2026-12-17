<p align="center">
  <img src="docs/readme/logo.svg" alt="Agrótico Smart" width="220">
</p>

<h3 align="center">Tu finca, leída de cerca.</h3>

<p align="center">
  Monitoreo agrícola inteligente para fincas de altura en Costa Rica: robots con sensores en la parcela,<br>
  clima local, alertas y un asistente con IA que te dice cuándo regar, cubrir o cosechar.
</p>

<p align="center">
  <b>Campeón regional de Samsung Solve for Tomorrow 2025 · Latinoamérica</b>
</p>

<p align="center">
  <img alt="Next.js 14" src="https://img.shields.io/badge/Next.js-14-17200f">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-24391a">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-5f7f2b">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind-3-5f7f2b">
  <img alt="MySQL" src="https://img.shields.io/badge/MySQL-8-24391a">
  <img alt="Vercel" src="https://img.shields.io/badge/Vercel-deploy-17200f">
</p>

<p align="center">
  <img src="docs/readme/hero.jpg" alt="El valle del hero de la landing, renderizado en Blender" width="100%">
</p>

---

## Qué es

Agrótico Smart nació en el Colegio Técnico Profesional Don Bosco, en Costa Rica. Un robot con sensores se queda en la parcela y mide cada cinco minutos la humedad del suelo, la temperatura, la luz y el CO2. Esos datos llegan a una aplicación web donde el productor ve su finca completa en una sola pantalla y recibe recomendaciones claras en lugar de números sueltos.

En noviembre de 2025 el proyecto fue nombrado **Campeón Regional de Samsung Solve for Tomorrow 2025 para Latinoamérica**, en la final realizada en el Palacio Bolívar, Ciudad de Panamá.

Este repositorio reúne dos piezas que comparten un mismo diseño:

| | Qué es | Dónde vive |
|---|---|---|
| **La aplicación** | El dashboard en Next.js: robots, clima, asistente con IA y ajustes, conectado a MySQL | `src/`, `lib/` |
| **La landing** | La página de presentación con el valle en 3D y una vista previa del panel | `landing/` |

## La aplicación

<p align="center">
  <img src="docs/readme/panel.jpg" alt="Vista general del dashboard de Agrótico Smart" width="49%">
  <img src="docs/readme/app-inicio.jpg" alt="Inicio de la aplicación con el resumen de la finca" width="49%">
</p>

- **Dashboard:** el estado de la finca de un vistazo, con lecturas en vivo, indicadores de suelo, batería y tanque, y gráficas de los últimos días.
- **Robots:** cada robot con su ubicación, su señal y el historial de sus sensores (`/robot/[id]`).
- **Clima:** pronóstico local y lluvia esperada para planear riego y cosecha (`/clima`).
- **Asistente con IA:** análisis de los datos de la finca y respuestas en lenguaje simple, con el SDK de IA de Vercel y DeepSeek (`/ai`).
- **Cuentas y vinculación:** inicio de sesión y vinculación de cada robot a la cuenta por su UUID.
- **Ajustes:** preferencias del usuario y del asistente (`/settings`).

### Correrla en local

Necesitás Node 18 o superior y una base de datos MySQL.

```bash
git clone https://github.com/EstebanCanales/agrotico-smart-dashboard.git
cd agrotico-smart-dashboard
npm install
cp env.example .env.local   # completá las variables
npm run dev                 # http://localhost:3000
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo de Next.js |
| `npm run build` y `npm run start` | Compila y sirve la versión de producción |
| `npm run lint` | Revisa el código con ESLint |

### Variables de entorno

Copiá `env.example` a `.env.local` y completá:

| Variable | Para qué sirve |
|---|---|
| `DATABASE_URL` | Conexión a MySQL |
| `JWT_SECRET` | Firma de las sesiones |
| `DEEPSEEK_API_KEY` | El asistente con IA (opcional) |
| `NEXTAUTH_URL`, `NEXTAUTH_SECRET` | Autenticación |
| `VERCEL_URL` | URL pública al desplegar en Vercel |

Las credenciales van siempre en variables de entorno y nunca dentro del código.

## La landing

<p align="center">
  <img src="docs/readme/premio.jpg" alt="Sección del premio de Samsung Solve for Tomorrow en la landing" width="60%">
</p>

La primera pantalla es una intro: la cámara baja volando sobre un valle de altura renderizado en Blender, con pasto y árboles que se mueven con el viento. Después el scroll es el normal del navegador y la página presenta las funciones, cómo se instala, los cultivos y una vista del panel con la interfaz de Agrótico.

- `landing/dist/index.html` es la landing lista para abrir, en un solo archivo.
- `landing/dist/panel.html` es el panel completo con datos de ejemplo.
- `landing/src/` tiene el código: `template.html` (la página), `gl.js` (el hero en WebGL), `scroll.js` (GSAP y ScrollTrigger) y `panel.js` (la vista del panel).
- `landing/panel-app/` arma `panel.html` con `build_panel.py`.
- `landing/blender/` contiene los scripts que renderizan el valle y las tomas de cada sección.

Para verla basta con abrir `landing/dist/index.html` en el navegador. Volver a armarla necesita GSAP en `node_modules` y los cuadros del vuelo renderizados en Blender, que no están en el repositorio por su peso.

## Diseño

La landing y la aplicación usan la misma paleta, tomada del campo:

| Papel | Hoja | Tinta | Musgo | Helecho | Lima | Cielo |
|---|---|---|---|---|---|---|
| `#f1ede2` | `#fbf9f3` | `#17200f` | `#24391a` | `#5f7f2b` | `#d3ea6a` | `#5b7f95` |

La tipografía es Inter Tight, y las superficies de vidrio sobre fotos usan un verde oscuro translúcido con texto blanco.

## Estructura

```
agrotico-smart-dashboard/
├── src/
│   ├── app/          # rutas: dashboard, robot/[id], clima, ai, settings, auth y api
│   ├── actions/      # server actions (base de datos e IA)
│   ├── components/   # componentes, incluido el set de shadcn/ui
│   └── contexts/ hooks/ lib/ styles/
├── lib/              # conexión a la base de datos
├── landing/          # la landing y su vista del panel
├── public/           # logo e íconos
└── docs/readme/      # imágenes de este README
```

## Hoja de ruta

- Interfaz adaptada por completo a celular, tableta y computadora.
- Diseño limpio, con íconos y flujos fáciles de entender.
- Inicio de sesión y vinculación del robot por su UUID.
- Paleta oficial de Agrótico en toda la plataforma.
- Server Actions de Next.js para toda la comunicación con la base de datos.
- Validación y seguridad reforzadas en cada paso crítico.
- Prompts optimizados y un chat interactivo con el SDK de IA de Vercel.

## Equipo

Proyecto desarrollado por estudiantes del Colegio Técnico Profesional Don Bosco, Costa Rica.
