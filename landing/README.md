# Landing de Agrótico Smart

Landing de una sola página con un hero del valle renderizado en Blender y una vista del panel con la interfaz de Agrótico Smart. Todo usa datos de ejemplo.

- `dist/index.html`: la landing lista para abrir, en un solo archivo (fuentes, imágenes y el vuelo de la intro van adentro).
- `dist/panel.html`: el panel completo con datos de ejemplo.
- `src/`: el código de la landing. `template.html` es la página, `gl.js` el hero en WebGL, `scroll.js` el scroll (normal del navegador, salvo la primera pantalla) y `panel.js` la vista del panel.
- `panel-app/`: el código del panel completo (`build_panel.py` arma `panel.html`).
- `blender/`: los scripts que renderizan el valle y las tomas de las secciones.

Para volver a armar `dist/index.html` hace falta `node_modules` con gsap y los cuadros del vuelo renderizados en Blender, que no están en el repositorio por su peso.
