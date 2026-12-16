// Datos de ejemplo de Agrótico Smart. Todo es inventado pero coherente entre vistas.
(function(){
  var AG = window.AG = window.AG || {};
  // Generador pseudoaleatorio estable (misma semilla, mismos datos en cada carga)
  function rnd(seed){ var x = seed % 2147483647; if (x <= 0) x += 2147483646; return function(){ x = x * 16807 % 2147483647; return (x - 1) / 2147483646; }; }
  AG.rnd = rnd;
  function hashStr(s){ var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) + 1; }

  AG.usuario = { nombre: "Esteban", finca: "El Mirador", ubicacion: "Orosi, Cartago", correo: "tu@correo.com", iniciales: "EM", modeloIA: "DeepSeek", idioma: "es-CR" };

  // Sensores que mide el robot AS01 (BMP390, SCD30, LTR390 y humedad capacitiva de suelo, más estación)
  AG.sensores = [
    { k: "temp",   nombre: "Temperatura ambiente", corto: "Temperatura", unidad: "°C",   dec: 1, min: 0,   max: 40,     optimo: [18, 26],   sensor: "BMP390" },
    { k: "hum",    nombre: "Humedad relativa",     corto: "Humedad",     unidad: "%",    dec: 0, min: 0,   max: 100,    optimo: [60, 85],   sensor: "SCD30" },
    { k: "co2",    nombre: "Concentración de CO2", corto: "CO2",         unidad: "ppm",  dec: 0, min: 300, max: 1000,   optimo: [350, 600], sensor: "SCD30" },
    { k: "lux",    nombre: "Luz solar",            corto: "Luz",         unidad: "lux",  dec: 0, min: 0,   max: 100000, optimo: [20000, 70000], sensor: "LTR390" },
    { k: "uv",     nombre: "Índice UV",            corto: "UV",          unidad: "",     dec: 0, min: 0,   max: 11,     optimo: [0, 7],     sensor: "LTR390" },
    { k: "suelo",  nombre: "Humedad del suelo",    corto: "Suelo",       unidad: "%",    dec: 0, min: 0,   max: 100,    optimo: [40, 70],   sensor: "Capacitivo" },
    { k: "tsuelo", nombre: "Temperatura del suelo",corto: "T. suelo",    unidad: "°C",   dec: 1, min: 0,   max: 35,     optimo: [16, 24],   sensor: "DS18B20" },
    { k: "presion",nombre: "Presión atmosférica",  corto: "Presión",     unidad: "hPa",  dec: 0, min: 760, max: 1020,   optimo: [780, 1013], sensor: "BMP390" },
    { k: "viento", nombre: "Velocidad del viento", corto: "Viento",      unidad: "m/s",  dec: 1, min: 0,   max: 15,     optimo: [0, 6],     sensor: "Estación" },
    { k: "lluvia", nombre: "Precipitación",        corto: "Lluvia",      unidad: "mm",   dec: 1, min: 0,   max: 50,     optimo: [0, 20],    sensor: "Estación" },
    { k: "rad",    nombre: "Radiación solar",      corto: "Radiación",   unidad: "W/m²", dec: 0, min: 0,   max: 1100,   optimo: [200, 900], sensor: "Estación" }
  ];
  AG.sensor = function(k){ for (var i = 0; i < AG.sensores.length; i++) if (AG.sensores[i].k === k) return AG.sensores[i]; };

  // Robots vinculados. x,y son coordenadas en el mapa de Costa Rica (viewBox 300x210)
  AG.robots = [
    { id: "AS01", nombre: "AS01 · Parcela cafetal", uuid: "a3f291c4-0d7e-4b1a-9c2e-11f0e8d2c701", estado: "activo", lugar: "Orosi, Cartago", altitud: 1390, cultivo: "Café", lat: 9.80, lng: -83.85, x: 172, y: 94, bateria: 86, senal: 4, lecturas: 9214, instalado: "2026-08-04",
      ahora: { temp: 21.4, hum: 78, co2: 412, lux: 38200, uv: 7, suelo: 38, tsuelo: 19.2, presion: 862, viento: 2.4, lluvia: 0.6, rad: 640 } },
    { id: "AS02", nombre: "AS02 · Huerta de hortalizas", uuid: "7be055a1-c2f9-4d33-8a17-5e9b0c4d2a18", estado: "activo", lugar: "Tarrazú, San José", altitud: 1650, cultivo: "Tomate", lat: 9.65, lng: -84.02, x: 162, y: 104, bateria: 64, senal: 3, lecturas: 6871, instalado: "2026-09-12",
      ahora: { temp: 19.8, hum: 82, co2: 405, lux: 41600, uv: 8, suelo: 44, tsuelo: 17.9, presion: 836, viento: 3.1, lluvia: 1.2, rad: 702 } },
    { id: "AS03", nombre: "AS03 · Potrero alto", uuid: "e41d08bb-3a62-4f8e-b5d0-7c13a9e64b05", estado: "mantenimiento", lugar: "Zarcero, Alajuela", altitud: 1740, cultivo: "Papa", lat: 10.18, lng: -84.39, x: 142, y: 73, bateria: 12, senal: 1, lecturas: 2347, instalado: "2026-10-01",
      ahora: { temp: 17.2, hum: 88, co2: 398, lux: 29800, uv: 6, suelo: 52, tsuelo: 15.4, presion: 826, viento: 4.6, lluvia: 3.4, rad: 512 } }
  ];
  AG.robot = function(id){ for (var i = 0; i < AG.robots.length; i++) if (AG.robots[i].id === id) return AG.robots[i]; };

  // Serie de un sensor: horas hacia atrás, un punto cada "paso" minutos. Ciclo de día con ruido estable.
  AG.serie = function(robotId, k, horas, paso){
    horas = horas || 24; paso = paso || 30;
    var r = AG.robot(robotId) || AG.robots[0], s = AG.sensor(k), base = r.ahora[k];
    var R = rnd(hashStr(robotId + k + horas)), n = Math.round(horas * 60 / paso) + 1, ahora = Date.now(), out = [];
    var amp = { temp: 4.2, hum: 12, co2: 30, lux: 36000, uv: 4, suelo: 3, tsuelo: 2, presion: 2, viento: 1.6, lluvia: 1.2, rad: 420 }[k] || 1;
    var deriva = 0;
    for (var i = 0; i < n; i++){
      var t = new Date(ahora - (n - 1 - i) * paso * 60000);
      var hora = (t.getUTCHours() - 6 + 24) % 24 + t.getUTCMinutes() / 60; // hora de Costa Rica
      var dia = Math.sin((hora - 8) / 24 * Math.PI * 2); // pico a mediodía
      var luz = Math.max(0, Math.sin((hora - 6) / 12 * Math.PI)); // 6 a 18
      deriva += (R() - .5) * amp * .05;
      var v;
      if (k === "lux" || k === "rad" || k === "uv") v = base * .15 + amp * luz * (0.75 + R() * .3);
      else if (k === "hum") v = base - dia * amp * .6 + deriva + (R() - .5) * 2;
      else if (k === "lluvia") v = (hora > 13 && hora < 18 && R() > .55) ? R() * amp * 3 : 0;
      else if (k === "suelo") v = base + deriva - (i / n) * 2 + (R() - .5);
      else v = base + dia * amp * .5 + deriva + (R() - .5) * amp * .08;
      v = Math.max(s.min, Math.min(s.max, v));
      out.push({ t: t, v: +v.toFixed(s.dec) });
    }
    out[out.length - 1].v = base;
    return out;
  };

  AG.alertas = [
    { id: 1, robot: "AS03", nivel: "alerta", titulo: "Batería baja en AS03", texto: "Queda 12 %. Conviene limpiar el panel solar o cambiar la batería.", hace: "hace 20 min" },
    { id: 2, robot: "AS01", nivel: "alerta", titulo: "Suelo seco en la parcela del cafetal", texto: "La humedad bajó a 38 %, debajo del 40 % que necesita el café.", hace: "hace 1 h" },
    { id: 3, robot: "AS02", nivel: "info", titulo: "Lluvia fuerte jueves y viernes", texto: "Entre 75 y 80 % de probabilidad. Revisá los drenajes de la huerta.", hace: "hace 3 h" }
  ];

  // Pronóstico de 7 días para Orosi
  AG.pronostico = [
    { dia: "Mié", max: 23, min: 14, lluvia: 40, mm: 2,  viento: 9,  hum: 74, cielo: "mixto" },
    { dia: "Jue", max: 21, min: 15, lluvia: 80, mm: 18, viento: 12, hum: 88, cielo: "lluvia" },
    { dia: "Vie", max: 20, min: 14, lluvia: 75, mm: 14, viento: 14, hum: 86, cielo: "lluvia" },
    { dia: "Sáb", max: 22, min: 13, lluvia: 30, mm: 1,  viento: 10, hum: 72, cielo: "nublado" },
    { dia: "Dom", max: 25, min: 13, lluvia: 10, mm: 0,  viento: 7,  hum: 64, cielo: "sol" },
    { dia: "Lun", max: 24, min: 14, lluvia: 20, mm: 0,  viento: 8,  hum: 66, cielo: "sol" },
    { dia: "Mar", max: 22, min: 15, lluvia: 55, mm: 6,  viento: 11, hum: 79, cielo: "mixto" }
  ];

  // Condiciones óptimas por cultivo (como en el formulario de clima del panel original)
  AG.cultivos = [
    { nombre: "Café",      temp: [18, 24], hum: [70, 85], lluvia: "1.600–2.400 mm/año", suelo: [45, 65], ph: [5.0, 6.0], altitud: "1.000–1.700 m" },
    { nombre: "Tomate",    temp: [18, 27], hum: [60, 80], lluvia: "600–1.200 mm/año",   suelo: [50, 70], ph: [5.8, 6.8], altitud: "0–2.000 m" },
    { nombre: "Papa",      temp: [12, 20], hum: [70, 90], lluvia: "500–800 mm/ciclo",   suelo: [55, 75], ph: [5.0, 6.5], altitud: "1.500–3.000 m" },
    { nombre: "Chile dulce",temp: [20, 28], hum: [60, 75], lluvia: "600–1.200 mm/año",  suelo: [50, 70], ph: [6.0, 7.0], altitud: "0–1.800 m" },
    { nombre: "Frijol",    temp: [18, 25], hum: [60, 75], lluvia: "300–500 mm/ciclo",   suelo: [40, 60], ph: [5.5, 6.5], altitud: "0–2.000 m" },
    { nombre: "Fresa",     temp: [15, 22], hum: [65, 80], lluvia: "600–900 mm/año",     suelo: [55, 70], ph: [5.5, 6.5], altitud: "1.300–2.200 m" },
    { nombre: "Lechuga",   temp: [15, 20], hum: [60, 80], lluvia: "400–600 mm/ciclo",   suelo: [60, 75], ph: [6.0, 7.0], altitud: "0–2.500 m" },
    { nombre: "Culantro",  temp: [17, 25], hum: [60, 80], lluvia: "500–800 mm/ciclo",   suelo: [50, 65], ph: [6.0, 7.0], altitud: "0–2.500 m" }
  ];

  // Precios de mercado (como el módulo de la rama de precios). Colones por unidad.
  AG.precios = [
    { producto: "Café en fruta", unidad: "kg", region: "Los Santos", actual: 1480, anterior: 1434 },
    { producto: "Tomate",        unidad: "kg", region: "CENADA",     actual: 920,  anterior: 970 },
    { producto: "Papa",          unidad: "kg", region: "CENADA",     actual: 640,  anterior: 631 },
    { producto: "Chile dulce",   unidad: "kg", region: "CENADA",     actual: 1150, anterior: 1065 },
    { producto: "Culantro",      unidad: "rollo", region: "CENADA",  actual: 230,  anterior: 236 },
    { producto: "Frijol",        unidad: "kg", region: "CENADA",     actual: 1320, anterior: 1310 },
    { producto: "Fresa",         unidad: "kg", region: "Poás",       actual: 2600, anterior: 2480 },
    { producto: "Lechuga",       unidad: "unidad", region: "CENADA", actual: 410,  anterior: 455 }
  ];
  AG.historialPrecio = function(producto, dias){
    dias = dias || 30; var p = null;
    for (var i = 0; i < AG.precios.length; i++) if (AG.precios[i].producto === producto) p = AG.precios[i];
    if (!p) return [];
    var R = rnd(hashStr(producto + dias)), out = [], v = p.anterior * (1 - (p.actual - p.anterior) / p.anterior * 1.5), ahora = Date.now();
    for (var d = dias - 1; d >= 0; d--){
      v += (p.actual - v) / (d + 2) + (R() - .5) * p.actual * .025;
      out.push({ t: new Date(ahora - d * 86400000), v: Math.round(d === 0 ? p.actual : v) });
    }
    return out;
  };

  // Noticias del agro (como el módulo de la rama de noticias)
  AG.noticias = [
    { id: 1, cat: "Clima",      fuente: "IMN",              hace: "hace 2 h",  titulo: "Se esperan lluvias fuertes en el Valle Central a partir del jueves", resumen: "Un sistema de baja presión traerá aguaceros por la tarde en Cartago, San José y Heredia." },
    { id: 2, cat: "Café",       fuente: "ICAFE",            hace: "ayer",      titulo: "Productores de Cartago adelantan la cosecha por el buen grano", resumen: "La maduración llegó dos semanas antes en las zonas altas de Orosi y Paraíso." },
    { id: 3, cat: "Tecnología", fuente: "TEC",              hace: "hace 3 días", titulo: "Sensores de suelo ayudan a fincas pequeñas a ahorrar agua", resumen: "Un estudio en Zarcero midió hasta 30 % menos riego con mediciones de humedad cada hora." },
    { id: 4, cat: "Mercado",    fuente: "CNP",              hace: "hace 4 días", titulo: "El chile dulce sube en CENADA por la baja oferta de diciembre", resumen: "El kilo pasó de ₡1.065 a ₡1.150 en una semana." },
    { id: 5, cat: "Clima",      fuente: "IMN",              hace: "hace 5 días", titulo: "El verano llega más seco al Pacífico Norte", resumen: "Se esperan lluvias por debajo del promedio entre enero y marzo." },
    { id: 6, cat: "Plagas",     fuente: "MAG",              hace: "hace 6 días", titulo: "Aumentan los casos de roya en cafetales de altura", resumen: "La humedad alta de noviembre favoreció al hongo. Revisá el envés de las hojas." },
    { id: 7, cat: "Mercado",    fuente: "CNP",              hace: "hace 1 semana", titulo: "La papa se mantiene estable pese a la temporada de lluvias", resumen: "El precio en CENADA se movió menos de 2 % en el último mes." }
  ];

  // Análisis de IA por robot (misma forma que el tipo AIAnalysis del panel original)
  AG.analisis = {
    AS01: { modelo_ia: "deepseek-chat", confianza_analisis: 0.86, fecha_analisis: "2026-12-15",
      analisis_general: "La parcela del cafetal está sana pero el suelo viene secándose desde hace cinco días. La humedad del aire alta en las noches favorece la roya si no se ventila la plantación.",
      condiciones_terreno: { ph_estimado: 5.6, materia_organica: 4.8, textura: "Franco arcillosa", drenaje: "Bueno", nitrogeno: 62, fosforo: 38, potasio: 71 },
      predicciones_climaticas: {
        proximos_30_dias:  { temperatura_promedio: 20.8, precipitacion_esperada: "180–240 mm", humedad_relativa: 81, dias_lluvia: 16 },
        proximos_90_dias:  { temperatura_promedio: 21.4, precipitacion_esperada: "320–410 mm", humedad_relativa: 76, dias_lluvia: 34 },
        proximos_180_dias: { temperatura_promedio: 21.9, precipitacion_esperada: "900–1.150 mm", humedad_relativa: 78, dias_lluvia: 82 } },
      cultivos_recomendados: [
        { nombre: "Café (mantener)", epoca_siembra: "Ya sembrado", probabilidad_exito: 0.92, razon: "Altitud, temperatura y suelo están en el rango ideal." },
        { nombre: "Frijol en calle", epoca_siembra: "Enero", probabilidad_exito: 0.74, razon: "Aporta nitrógeno entre las hileras y se cosecha antes de mayo." },
        { nombre: "Plátano de sombra", epoca_siembra: "Mayo", probabilidad_exito: 0.68, razon: "Da sombra al café joven y un ingreso extra." } ],
      plan_seis_meses: { mes_1: "Riego de apoyo y monitoreo de roya.", mes_2: "Cosecha principal y control de broca.", mes_3: "Poda de producción y abono con potasio.", mes_4: "Encalado ligero para subir el pH a 5,8.", mes_5: "Fertilización con nitrógeno al inicio de lluvias.", mes_6: "Deshierba y siembra de sombra." },
      factores_riesgo: ["Roya por humedad nocturna sobre 85 %", "Suelo debajo de 40 % en días secos", "Lluvia fuerte en cosecha que tumba grano"],
      oportunidades_optimizacion: ["Regar solo cuando el suelo baje de 40 %: ahorro estimado de 25 % de agua", "Cosechar en los días secos del pronóstico", "Vender en enero, cuando el precio suele subir"] },
    AS02: { modelo_ia: "deepseek-chat", confianza_analisis: 0.81, fecha_analisis: "2026-12-15",
      analisis_general: "La huerta tiene buena luz y suelo húmedo. El riesgo principal es el exceso de agua jueves y viernes.",
      condiciones_terreno: { ph_estimado: 6.2, materia_organica: 5.6, textura: "Franca", drenaje: "Moderado", nitrogeno: 70, fosforo: 52, potasio: 64 },
      predicciones_climaticas: {
        proximos_30_dias:  { temperatura_promedio: 19.4, precipitacion_esperada: "200–260 mm", humedad_relativa: 84, dias_lluvia: 18 },
        proximos_90_dias:  { temperatura_promedio: 19.9, precipitacion_esperada: "340–420 mm", humedad_relativa: 79, dias_lluvia: 36 },
        proximos_180_dias: { temperatura_promedio: 20.3, precipitacion_esperada: "950–1.200 mm", humedad_relativa: 80, dias_lluvia: 85 } },
      cultivos_recomendados: [
        { nombre: "Tomate bajo techo", epoca_siembra: "Enero", probabilidad_exito: 0.83, razon: "Con techo se evita el exceso de lluvia y se aprovecha la luz." },
        { nombre: "Lechuga", epoca_siembra: "Diciembre", probabilidad_exito: 0.79, razon: "Ciclo corto y temperatura fresca ideal." },
        { nombre: "Culantro", epoca_siembra: "Diciembre", probabilidad_exito: 0.72, razon: "Buen precio y tolera la humedad." } ],
      plan_seis_meses: { mes_1: "Siembra de lechuga y culantro.", mes_2: "Montaje del techo para tomate.", mes_3: "Trasplante de tomate.", mes_4: "Tutorado y control de tizón.", mes_5: "Primera cosecha de tomate.", mes_6: "Rotación con frijol." },
      factores_riesgo: ["Encharcamiento con más de 15 mm por día", "Tizón tardío con humedad sobre 85 %"],
      oportunidades_optimizacion: ["Drenaje en las camas antes del jueves", "Escalonar siembras para vender cada semana"] },
    AS03: { modelo_ia: "deepseek-chat", confianza_analisis: 0.58, fecha_analisis: "2026-12-12",
      analisis_general: "Hay pocos datos recientes porque el robot está en mantenimiento. El análisis usa las lecturas hasta el 12 de diciembre.",
      condiciones_terreno: { ph_estimado: 5.3, materia_organica: 6.1, textura: "Franco limosa", drenaje: "Bueno", nitrogeno: 58, fosforo: 44, potasio: 49 },
      predicciones_climaticas: {
        proximos_30_dias:  { temperatura_promedio: 16.8, precipitacion_esperada: "220–280 mm", humedad_relativa: 87, dias_lluvia: 19 },
        proximos_90_dias:  { temperatura_promedio: 17.2, precipitacion_esperada: "360–450 mm", humedad_relativa: 83, dias_lluvia: 38 },
        proximos_180_dias: { temperatura_promedio: 17.6, precipitacion_esperada: "1.000–1.250 mm", humedad_relativa: 84, dias_lluvia: 88 } },
      cultivos_recomendados: [
        { nombre: "Papa", epoca_siembra: "Febrero", probabilidad_exito: 0.77, razon: "Clima frío y suelo rico en materia orgánica." },
        { nombre: "Fresa", epoca_siembra: "Marzo", probabilidad_exito: 0.65, razon: "Altitud buena, pero necesita cobertura plástica." } ],
      plan_seis_meses: { mes_1: "Reparar el robot y cambiar la batería.", mes_2: "Preparar el terreno y encalar.", mes_3: "Siembra de papa.", mes_4: "Aporque y control de gota.", mes_5: "Monitoreo de plagas.", mes_6: "Cosecha." },
      factores_riesgo: ["Datos incompletos por el mantenimiento", "Gota de la papa con lluvias seguidas"],
      oportunidades_optimizacion: ["Volver a tener lecturas cada 5 minutos", "Usar semilla certificada"] }
  };
})();
