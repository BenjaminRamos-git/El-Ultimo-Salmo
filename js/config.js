// Configuracion general del juego
const CFG = {
  JUGADOR: { velocidad: 5.5, radio: 0.45, alturaOjos: 1.7 },
  ZOMBI: { vida: 2, distanciaAtaque: 1.2, frenteEnZNegativo: true },
  TIPOS_ZOMBI: {
    // Modelos con esqueleto: alturaModelo = altura real del modelo animado (en sus unidades),
    // sueloY y centro = punto de apoyo de los pies, anim = nombres de los clips dentro del GLB.
    normal: {
      archivo: 'models/zombie.glb', altura: 2.1, alturaModelo: 3.1, sueloY: 0, centro: { x: 0, z: 0 },
      mitadGrosor: 0.29, frenteEnZNegativo: false, velocidadCaminar: 1.2,
      anim: { idle: 'idle01', walk: 'walk01', smash: 'attack01' }
    },
    rapido: {
      archivo: 'models/zombie_fast.glb', altura: 2.2, alturaModelo: 1.6, sueloY: 0, centro: { x: 0, z: 0 },
      mitadGrosor: 0.25, frenteEnZNegativo: false, velocidadCaminar: 2.4, soloEscopeta: true,
      // este modelo trae un solo clip (ciclo de caminata): en reposo se queda congelado en un instante con las piernas juntas
      anim: { idle: 'anim', walk: 'anim' }, idleCongelado: 1.6
    }
  },
  PUERTAS: [
    { z: -88,  normal: 2, rapido: 0 },
    { z: -160, normal: 3, rapido: 1 },
    { z: -200, normal: 4, rapido: 2 }
  ],
  MUNICION_CAJA: { pistola: 6, escopeta: 4 },
  // la extraccion esta al fondo de la sala del jefe y se activa al derrotarlo
  EXTRACCION: { x: 0, z: -381, radio: 5, activa: false },
  // laberinto: cuadricula de cols x filas celdas que empieza en z0 (se genera siempre igual por la semilla)
  LABERINTO: { z0: -262, celda: 8, cols: 5, filas: 8, entrada: 2, salida: 3, semilla: 7, alto: 4.5 },
  SALA_JEFE: { zFin: -392 },
  JEFE: {
    archivo: 'models/boss_zombie.glb', altura: 3.8, alturaModelo: 2.1,
    vida: 50, dano: { pistola: 1, escopeta: 4 },
    x: 0, z: -358, entradaZ: -331,
    velocidad: 3.3, velocidadFuria: 4.6, alcanceAtaque: 3.6, alcanceGolpe: 4.2, tiempoGolpe: 0.6,
    primerSumon: 6, tiempoSumon: 14, cantidadSumon: 2, maxInvocados: 6,
    anim: {
      idle: 'fast.qc_skeleton|idle_angry', walk: 'fast.qc_skeleton|a_walkn', run: 'fast.qc_skeleton|Run',
      ataque: 'fast.qc_skeleton|BR2_Attack', rugido: 'fast.qc_skeleton|BR2_Roar'
    }
  },
  // zombis y cajas del laberinto por celda (f = fila, c = columna)
  ZOMBIS_LABERINTO: [
    { f: 1, c: 0 }, { f: 1, c: 4 }, { f: 2, c: 2 }, { f: 3, c: 1 }, { f: 3, c: 3 },
    { f: 4, c: 4 }, { f: 5, c: 0 }, { f: 5, c: 2 }, { f: 6, c: 4 }, { f: 7, c: 1 },
    { tipo: 'rapido', f: 4, c: 1 }, { tipo: 'rapido', f: 6, c: 3 }
  ],
  CAJAS_LABERINTO: [
    { tipo: 'escopeta', f: 2, c: 4 }, { tipo: 'pistola', f: 3, c: 2 }, { tipo: 'escopeta', f: 5, c: 3 },
    { tipo: 'pistola', f: 6, c: 0 }, { tipo: 'pistola', f: 4, c: 0 }, { tipo: 'escopeta', f: 7, c: 4 }
  ],

  ARMAS: {
    pistola:  { nombre: 'PISTOLA',  archivo: 'models/pistol.glb',  balas: 10, enfriamiento: 0.25, alcance: 70, largo: 1.0,
                cal: { x: -0.19, y: 0.01, z: 0, rotX: 0, rotY: 0, escala: 1.10 } },
    escopeta: { nombre: 'ESCOPETA', archivo: 'models/shotgun.glb', balas: 5,  enfriamiento: 0.9,  alcance: 30, largo: 1.35,
                cal: { x: -0.15, y: 0.03, z: 0, rotX: 0, rotY: 0, escala: 1.61 } }
  },
  ZOMBIS_INICIALES: [
    { x: -6,  z: -45,  detectar: 26, velocidad: 2.6 }, { x: 10, z: -58,  detectar: 26, velocidad: 2.6 },
    { x: -12, z: -68,  detectar: 26, velocidad: 3.0 }, { x: 11, z: -93,  detectar: 26, velocidad: 3.2 },
    { x: 8,   z: -98,  detectar: 26, velocidad: 2.6 }, { x: -8, z: -107, detectar: 26, velocidad: 3.0 },
    { x: 10,  z: -116, detectar: 26, velocidad: 2.8 }, { x: -6, z: -126, detectar: 26, velocidad: 3.0 },
    { x: 8,   z: -136, detectar: 26, velocidad: 3.4 }, { x: -10, z: -166, detectar: 26, velocidad: 3.0 },
    { x: 12,  z: -180, detectar: 26, velocidad: 2.8 }, { x: -10, z: -194, detectar: 26, velocidad: 4.4 },
    { x: -10, z: -215, detectar: 26, velocidad: 3.0 }, { x: 10, z: -218, detectar: 26, velocidad: 3.0 },
    { x: 0,   z: -228, detectar: 26, velocidad: 4.2 },
    { tipo: 'rapido', x: -10, z: -148, detectar: 26, velocidad: 5.0 },
    { tipo: 'rapido', x: 6,   z: -222, detectar: 26, velocidad: 5.0 }
  ],
  CAJAS_MUNICION: [
    { tipo: 'pistola', x: -16, z: -30 },  { tipo: 'escopeta', x: 14, z: -55 },
    { tipo: 'pistola', x: -8,  z: -95 },  { tipo: 'pistola', x: -10, z: -114 },
    { tipo: 'escopeta', x: -12, z: -135 }, { tipo: 'pistola', x: 12, z: -165 },
    { tipo: 'escopeta', x: -12, z: -181 }, { tipo: 'pistola', x: 10, z: -210 },
    { tipo: 'escopeta', x: 14, z: -150 }, { tipo: 'escopeta', x: 12, z: -205 },
    { tipo: 'pistola', x: -12, z: -125 }, { tipo: 'pistola', x: -12, z: -225 }
  ],
  SONIDOS: {
    pistola:  { archivo: 'audio/disparo_pistola.mp3',  volumen: 0.8 },
    escopeta: { archivo: 'audio/disparo_escopeta.mp3', volumen: 0.7 }
  },
  MUSICA: {
    menu: { archivo: 'audio/musica_menu.mp3', volumen: 0.35 },
    1: { archivo: 'audio/musica_nivel1.mp3', volumen: 0.35 },
    2: { archivo: 'audio/musica_nivel2.mp3', volumen: 0.35 },
    3: { archivo: 'audio/musica_nivel3.mp3', volumen: 0.40 }
  },
  MODELOS_MUNICION: {
    pistola:  { archivo: 'models/ammo_pistol.glb',  tamano: 0.8, color: 0xffcc00 },
    escopeta: { archivo: 'models/ammo_shotgun.glb', tamano: 0.5, color: 0xff4444 }
  },
  OBJETOS_ESCENA: {
    autos: {
      archivo: 'models/police_cars.glb', largo: 4.6,
      variantes: [
        { nodo: 'Object004', descartar: 'Object005', giroGrados: -14,  altura: 1.25, colision: { ancho: 1.9, profundidad: 4.5 },
          limites: { min: { x: -121.3, y: 0.6,  z: -293.8 }, max: { x: 112.0, y: 153.7, z: 284.8 } } },
        { nodo: 'Object005', descartar: 'Object004', giroGrados: -1.5, altura: 1.5,  colision: { ancho: 2.1, profundidad: 4.4 },
          limites: { min: { x: 129.2,  y: -0.7, z: -389.6 }, max: { x: 439.7, y: 196.3, z: 170.3 } } }
      ]
    },
    barrera: { archivo: 'models/barrier.glb', descartar: 'Ground', largo: 2.4 }
  },
  AUTOS: [
    { v: 0, x: -8,  z: -30,  giro: 0 },   { v: 1, x: 6,   z: -38,  giro: 90 },  { v: 0, x: -4,  z: -52,  giro: 12 },
    { v: 1, x: 12,  z: -64,  giro: 180 }, { v: 0, x: -14, z: -74,  giro: 90 },
    { v: 1, x: -14, z: -232, giro: 0 },   { v: 0, x: 12,  z: -212, giro: 90 }
  ],
  BARRERAS: [
    [-18.8, -15, 90], [-16.4, -15, 90], [-14, -15, 90], [-11.6, -15, 90], [-9.2, -15, 90],
    [-6.8, -15, 90], [-4.4, -15, 90], [-2, -15, 90], [0.4, -15, 90],
    [18.8, -22, 90], [16.4, -22, 90], [14, -22, 90], [11.6, -22, 90], [9.2, -22, 90],
    [6.8, -22, 90], [4.4, -22, 90], [2, -22, 90], [-0.4, -22, 90],
    [-12, -42, 90], [4, -46, 0], [-2.8, -61, 90], [-0.4, -61, 90], [10, -70, 0],
    [11, -96, 90], [-6, -154, 90], [6, -154, 90],
    [-3, -212, 90], [3, -222, 90]
  ],
  CUADRADOS_BARRERAS: [
    { x: -14, z: -5,   n: 2 }, { x: 14,  z: -8,   n: 1 },
    { x: 14,  z: -34,  n: 1 }, { x: -15, z: -47,  n: 1 }, { x: -9,  z: -57, n: 1 },
    { x: 2,   z: -78,  n: 1 }, { x: 15,  z: -76,  n: 2 },
    { x: -14, z: -165, n: 1 }, { x: 16,  z: -175, n: 1 }, { x: -14, z: -195, n: 1 },
    { x: 15,  z: -240, n: 1 }, { x: -15, z: -222, n: 1 }
  ],
  CADAVERES: [
    { x: -14, z: -60,  giro: 80,  boca: 'arriba' },
    { x: -6,  z: -135, giro: 70,  boca: 'abajo' },
    { x: 7,   z: -245, giro: -60, boca: 'arriba' }
  ]
};

// zombis y cajas del laberinto y de la sala del jefe, calculados a partir de las celdas
(function () {
  const L = CFG.LABERINTO;
  function centro(f, c) { return { x: -20 + L.celda * (c + 0.5), z: L.z0 - L.celda * (f + 0.5) }; }

  CFG.ZOMBIS_LABERINTO.forEach(function (zl) {
    const p = centro(zl.f, zl.c);
    CFG.ZOMBIS_INICIALES.push({ tipo: zl.tipo || 'normal', x: p.x, z: p.z, detectar: 9, velocidad: zl.tipo === 'rapido' ? 5.0 : 2.8 + (zl.f % 3) * 0.3 });
  });
  CFG.CAJAS_LABERINTO.forEach(function (cl) {
    const p = centro(cl.f, cl.c);
    CFG.CAJAS_MUNICION.push({ tipo: cl.tipo, x: p.x, z: p.z });
  });
  // municion en la sala del jefe
  [[-16, -340, 'pistola'], [16, -340, 'pistola'], [-16, -378, 'pistola'], [16, -378, 'pistola'],
   [-16, -352, 'escopeta'], [16, -352, 'escopeta'], [-16, -366, 'escopeta'], [16, -366, 'escopeta']
  ].forEach(function (a) { CFG.CAJAS_MUNICION.push({ tipo: a[2], x: a[0], z: a[1] }); });
})();
