<div align="center">

<img src="docs/readme/logo.svg" alt="Agrótico Smart" height="72" />

<br /><br />

# La tierra tiene memoria.
### *Robots con sensores para las fincas de Costa Rica, y un panel que te dice qué hacer hoy.*

<br />

[**Ver la landing**](https://agrotico-smart.vercel.app) &nbsp;·&nbsp; [**Abrir la app**](https://agrotico-smart.vercel.app/panel.html)

<br />

</div>

<div align="center">
  <img src="docs/readme/banner.webp" alt="Agrótico Smart: vuelo sobre el valle de cafetal renderizado en Blender" width="100%" />
</div>

<br />

> **Agrótico Smart** pone robots con sensores en cada parcela. Miden el suelo, el aire y la lluvia cada cinco minutos, y el panel convierte esas lecturas en una sola frase: qué necesita tu finca hoy.

<br />

<div align="center">
  <img src="docs/readme/app.jpg" alt="Agrótico Smart, inicio de la app" width="100%" />
</div>

---

<div align="center">

### Qué hace

</div>

<br />

**Robots en el campo**: humedad del suelo, temperatura, CO2 y batería de cada robot, en vivo y con su historia de las últimas 24 horas.

**Clima por parcela**: pronóstico de 72 horas y de siete días para el lugar exacto de cada robot.

**Alertas que se entienden**: suelo seco, batería baja o lluvia fuerte, cada una con lo que conviene hacer.

**Asistente IA**: preguntale a tu finca en español y te responde con los datos de tus robots.

**Precios y noticias**: lo que se paga hoy por el café y las hortalizas, y lo que pasa en el agro tico.

<br />

<div align="center">
  <img src="docs/readme/premio.jpg" alt="Campeones regionales de Samsung Solve for Tomorrow 2025" width="100%" />
</div>

---

<div align="center">

### 11 sensores · 5 min entre lecturas · 72 h de pronóstico · Campeones de Latinoamérica 2025

*Hecho en el Colegio Técnico Profesional Don Bosco, Costa Rica.*

</div>

---

<details>
<summary><b>Cómo correrlo</b></summary>

<br />

La app de Next.js vive en la raíz del repo:

```bash
bun install
cp env.example .env.local   # completá las variables
bun dev
```

La landing y la app de demostración están en `landing/`. Las páginas listas para publicar están en `landing/dist` y no necesitan compilarse.

</details>

<details>
<summary><b>Pendientes del equipo</b></summary>

<br />

Responsive
• La interfaz debe adaptarse a celular, tableta y computadora.
Simplicidad
• Diseño limpio y fácil de entender.
• Uso de íconos y flujos intuitivos para mejorar la experiencia del usuario.
Intuitiva
• Integrar todos los elementos de forma coherente para maximizar la eficiencia y la usabilidad.
Autenticación / Vinculación
• Implementar un sistema de inicio de sesión.
• El usuario deberá ingresar el UUID del robot para vincularlo con su cuenta y acceder a sus datos.
Identidad visual
• Utilizar la paleta de colores oficial de Agrotico para mantener coherencia de marca.
Plataforma Web
• Todo debe funcionar en la web.
• Usar Server Actions de Next.js para la comunicación entre la base de datos y la aplicación.
Seguridad
• Fortalecer la seguridad en cada etapa del flujo.
• Verificar y validar todos los pasos críticos.
Inteligencia Artificial
• Optimizar los prompts.
• Implementar un chat interactivo usando el nuevo SDK de IA de Vercel con características mejoradas.

</details>

<br />

<div align="center">

*Hecho con Next.js · React · TypeScript · Tailwind CSS · GSAP · WebGL · Blender*

<br />

© 2026 Agrótico Smart

</div>
