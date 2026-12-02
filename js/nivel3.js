// NIVEL 3 - El pueblo de los olvidados
// Calle de ciudad de unos 200 m con casas a los lados, un solo tipo de enemigo (colosos, sin jefe) y una iglesia
// al final cuya puerta brota una luz roja que se ve desde el inicio del nivel.
// Se abre con index.html?nivel=3 (main.js lee el parametro). Reutiliza armas, municion y HUD de los otros niveles.
// El modelo debe estar en models/po_overseer_st_vs_redux.glb
//
// Reglas del coloso: para matarlo hacen falta 4 balas de PISTOLA en las piernas y 2 de ESCOPETA en la cabeza (6 en total).
// El torso es blindado. Cada pierna herida lo frena un poco. Son mas lentos que tu: puedes correr, pero bloquean la calle.
// Atajo para probar el final: index.html?nivel=3&final

CFG.NIVEL3 = {
  zIglesia: -400,           // fachada de la iglesia (la calle va de z = +12 a z = -200)
  zMeta: -394,              // al cruzar esta z (frente a la puerta) termina el nivel
  semilla: 31,
  coloso: {
    archivo: 'models/po_overseer_st_vs_redux.glb',
    altura: 5.5,            // metros (el jugador mide 1.7)
    giroModelo: 0,          // si el coloso camina de lado o de espaldas, prueba con 1.5708, 3.1416 o -1.5708
    velocidad: [4.5, 5.5],  // el jugador corre a 5.5
    giroVel: 2.2,           // rad/s: giran lento
    distAtaque: 7.5,        // empieza la animacion de ataque
    distCaptura: 3.0,       // te atrapa y pierdes
    balasPiernas: 4,        // solo con pistola
    balasCabeza: 2,         // solo con escopeta
    exigirAmbas: true,      // true: hacen falta las 6 balas; false: muere con 4 en piernas O con 2 en cabeza
    frenadoPorPierna: 0.15  // cada bala en las piernas le quita este % de velocidad
  },
  // tramos del unico clip del modelo (en segundos)
  anim: { idle: [0, 1.25], caminar: [4.45, 5.5], ataque: [7.6, 8.8], muerte: [9.5, 10.98] },
  // al cruzar cada z aparecen n colosos mas adelante (cubriendo los 400 metros)
  oleadas: [
    { z: -12,  n: 1 }, { z: -40,  n: 1 }, { z: -68,  n: 2 },
    { z: -96,  n: 2 }, { z: -124, n: 3 }, { z: -148, n: 3 },
    { z: -180, n: 2 }, { z: -215, n: 3 }, { z: -250, n: 3 },
    { z: -285, n: 3 }, { z: -320, n: 4 }, { z: -345, n: 4 }
  ],
  distAparicion: 50,
  maxVivos: 20,
  soltar: { pistola: 1.0, escopeta: 0.75 },
  duracionCaja: 30,
  cajas: [
    { tipo: 'pistola', x: -3, z: -8 },    { tipo: 'escopeta', x: 3, z: -18 },   { tipo: 'pistola', x: 4, z: -34 },
    { tipo: 'pistola', x: -4, z: -52 },   { tipo: 'escopeta', x: 4, z: -64 },   { tipo: 'pistola', x: -3, z: -82 },
    { tipo: 'escopeta', x: 3, z: -100 },  { tipo: 'pistola', x: 4, z: -112 },  { tipo: 'pistola', x: -4, z: -128 },
    { tipo: 'escopeta', x: -3, z: -140 }, { tipo: 'pistola', x: 3, z: -156 },  { tipo: 'escopeta', x: -4, z: -170 },
    { tipo: 'pistola', x: 4, z: -180 },   { tipo: 'escopeta', x: -3, z: -205 }, { tipo: 'pistola', x: 3, z: -225 },
    { tipo: 'pistola', x: -4, z: -245 },  { tipo: 'escopeta', x: 4, z: -265 },  { tipo: 'pistola', x: -3, z: -285 },
    { tipo: 'escopeta', x: 3, z: -305 },  { tipo: 'pistola', x: 4, z: -325 },  { tipo: 'escopeta', x: -4, z: -345 },
    { tipo: 'pistola', x: 3, z: -365 },   { tipo: 'escopeta', x: -3, z: -380 }
  ],
};

const Nivel3 = {
  plant: null, lista: [], pendientes: [], oleadaIdx: 0, eliminados: 0, tiempo: 0,
  tempSpawn: 0, aviso: false, iniciado: false, captor: null,
  luz: null, rayo1: null, rayo2: null
};

// ---------- utilidades de dibujo ----------
function rnd3(semilla) {
  let s = semilla >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lienzo3(w, h, dibujar) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

// asfalto con aceras, lineas laterales y linea central discontinua (16 m de ancho x 8 m de largo por repeticion)
function texturaCalle() {
  const r = rnd3(5);
  return lienzo3(256, 256, function (ctx, w, h) {
    ctx.fillStyle = '#2b2c2f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#5b5a58';
    ctx.fillRect(0, 0, 32, h);
    ctx.fillRect(w - 32, 0, 32, h);
    ctx.fillStyle = '#3d3c3b';
    ctx.fillRect(30, 0, 3, h);
    ctx.fillRect(w - 33, 0, 3, h);
    ctx.fillStyle = '#444444';
    for (let y = 0; y < h; y += 64) { ctx.fillRect(0, y, 32, 2); ctx.fillRect(w - 32, y, 32, 2); }
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = r() < 0.5 ? '#35363a' : '#222326';
      ctx.fillRect(34 + r() * (w - 68), r() * h, 2, 2);
    }
    ctx.fillStyle = '#b8a23a';
    ctx.fillRect(126, 0, 4, 120);
    ctx.fillStyle = '#8d8d8d';
    ctx.fillRect(40, 0, 2, h);
    ctx.fillRect(w - 42, 0, 2, h);
  });
}

// fachada de casa: ventanas oscuras (alguna encendida), puerta y manchas
function texturaFachada(r, base) {
  return lienzo3(256, 256, function (ctx, w, h) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(r() * w, r() * h, 3, 3);
    }
    function ventana(x, y, ancho, alto) {
      const encendida = r() < 0.12;
      ctx.fillStyle = '#1b1612';
      ctx.fillRect(x - 4, y - 4, ancho + 8, alto + 8);
      ctx.fillStyle = encendida ? '#c98a3a' : '#0b0d10';
      ctx.fillRect(x, y, ancho, alto);
      ctx.fillStyle = '#1b1612';
      ctx.fillRect(x + ancho / 2 - 1, y, 2, alto);
      ctx.fillRect(x, y + alto / 2 - 1, ancho, 2);
    }
    for (let c = 0; c < 3; c++) ventana(30 + c * 76, 28, 40, 52);
    ventana(30, 130, 40, 52);
    ventana(182, 130, 40, 52);
    ctx.fillStyle = '#2a1d14';
    ctx.fillRect(104, 150, 48, 106);
    ctx.fillStyle = '#b0a060';
    ctx.fillRect(142, 205, 4, 4);
    const g = ctx.createLinearGradient(0, h * 0.6, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, h * 0.6, w, h * 0.4);
  });
}

function texturaPuertaIglesia() {
  return lienzo3(256, 384, function (ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.moveTo(10, h);
    ctx.lineTo(10, 130);
    ctx.arc(w / 2, 130, w / 2 - 10, Math.PI, 0);
    ctx.lineTo(w - 10, h);
    ctx.closePath();
    const g = ctx.createRadialGradient(w / 2, h * 0.62, 10, w / 2, h * 0.62, h * 0.7);
    g.addColorStop(0, '#ffd8c8');
    g.addColorStop(0.25, '#ff4a38');
    g.addColorStop(1, '#a30a0a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(40,0,0,0.55)';
    ctx.fillRect(w / 2 - 2, 110, 4, h - 110);
  });
}

function texturaBrillo() {
  return lienzo3(128, 128, function (ctx, w, h) {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

// prisma triangular (techo a dos aguas) con la cumbrera a lo largo de z
function crearTecho(ancho, alto, largo, material) {
  const forma = new THREE.Shape();
  forma.moveTo(-ancho / 2, 0);
  forma.lineTo(ancho / 2, 0);
  forma.lineTo(0, alto);
  forma.closePath();
  return new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: largo, bevelEnabled: false }), material);
}

// ---------- escenario ----------
function construirIglesia(escena) {
  const N = CFG.NIVEL3;
  const zf = N.zIglesia;
  const piedra = 0x3b3a3f;
  const oscuro = 0x26252a;

  agregarCaja(escena, 0, zf - 9, 24, 18, 13, piedra);                       // nave principal
  agregarCaja(escena, -13.5, zf - 2.5, 5, 5, 22, oscuro);                   // torres
  agregarCaja(escena, 13.5, zf - 2.5, 5, 5, 22, oscuro);

  const matTecho = new THREE.MeshStandardMaterial({ color: 0x1d1c21, roughness: 1 });
  const techo = crearTecho(25, 7, 18.6, matTecho);
  techo.position.set(0, 13, zf - 18.3);
  escena.add(techo);

  for (let lado = -1; lado <= 1; lado += 2) {
    const cono = new THREE.Mesh(new THREE.ConeGeometry(3.8, 7, 4), matTecho);
    cono.rotation.y = Math.PI / 4;
    cono.position.set(lado * 13.5, 25.5, zf - 2.5);
    escena.add(cono);
  }
  // cruz sobre el tejado
  agregarCaja(escena, 0, zf - 9, 0.5, 0.5, 3.6, 0x0e0e10, { y: 20, sinColision: true, sinRayo: true });
  agregarCaja(escena, 0, zf - 9, 2.2, 0.5, 0.5, 0x0e0e10, { y: 22.2, sinColision: true, sinRayo: true });

  // marco de la puerta
  agregarCaja(escena, -3.6, zf + 0.4, 1.2, 0.8, 9.6, 0x1c1b20, { sinColision: true, sinRayo: true });
  agregarCaja(escena, 3.6, zf + 0.4, 1.2, 0.8, 9.6, 0x1c1b20, { sinColision: true, sinRayo: true });
  agregarCaja(escena, 0, zf + 0.4, 8.4, 0.8, 1, 0x1c1b20, { y: 9.4, sinColision: true, sinRayo: true });

  // puerta que brota luz roja (no le afecta la niebla para verse desde lejos)
  const puerta = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 9),
    new THREE.MeshBasicMaterial({ map: texturaPuertaIglesia(), transparent: true, fog: false })
  );
  puerta.position.set(0, 4.5, zf + 0.05);
  escena.add(puerta);

  // rosetón y ventanales rojos
  const matVidrio = new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false });
  const roseton = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), matVidrio);
  roseton.position.set(0, 11, zf + 0.05);
  escena.add(roseton);
  for (let lado = -1; lado <= 1; lado += 2) {
    const v = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.5), matVidrio);
    v.position.set(lado * 8, 6.5, zf + 0.05);
    escena.add(v);
  }

  // columnas de luz hacia el cielo (visibles desde el inicio) y resplandor
  Nivel3.rayo1 = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 2.4, 140, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  Nivel3.rayo1.position.set(0, 70, zf - 1);
  escena.add(Nivel3.rayo1);

  Nivel3.rayo2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.9, 140, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff6a50, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  Nivel3.rayo2.position.set(0, 70, zf - 1);
  escena.add(Nivel3.rayo2);

  const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaBrillo(), color: 0xff2a1a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  brillo.scale.set(46, 46, 1);
  brillo.position.set(0, 6, zf + 2);
  escena.add(brillo);

  // luz roja sobre la calle y mancha de luz en el asfalto
  Nivel3.luz = new THREE.PointLight(0xff2a18, 2.4, 70);
  Nivel3.luz.position.set(0, 6, zf + 8);
  escena.add(Nivel3.luz);

  const mancha = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshBasicMaterial({ map: texturaBrillo(), color: 0xff2a1a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  mancha.rotation.x = -Math.PI / 2;
  mancha.position.set(0, 0.06, zf + 9);
  escena.add(mancha);
}

function construirEscenarioNivel3(escena) {
  const N = CFG.NIVEL3;
  const r = rnd3(N.semilla);
  const zInicio = 12;
  const largo = zInicio - N.zIglesia;
  const zc = (zInicio + N.zIglesia) / 2;

  // ambiente nocturno
  escena.background = new THREE.Color(0x0a0709);
  escena.fog = new THREE.FogExp2(0x0a0709, 0.011);
  luna.color.setHex(0x8a7fa8);
  luna.intensity = 0.4;

  // calle y suelo
  const texCalle = texturaCalle();
  texCalle.repeat.set(1, largo / 8);
  const calle = new THREE.Mesh(new THREE.PlaneGeometry(16, largo), new THREE.MeshStandardMaterial({ map: texCalle, roughness: 0.95 }));
  calle.rotation.x = -Math.PI / 2;
  calle.position.set(0, 0, zc);
  escena.add(calle);

  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(140, largo + 60), new THREE.MeshStandardMaterial({ color: 0x17120f, roughness: 1 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.set(0, -0.03, zc);
  escena.add(suelo);

  // casas a ambos lados (una textura de fachada por variante, compartida)
  const colores = ['#6b5f55', '#5a625f', '#6d5a58', '#575a66', '#665f4c'];
  const fachadas = colores.map(function (c) { return texturaFachada(r, c); });
  const techos = [0x3a2420, 0x2c2a30, 0x40302a, 0x24292c].map(function (c) {
    return new THREE.MeshStandardMaterial({ color: c, roughness: 1 });
  });

  for (let lado = -1; lado <= 1; lado += 2) {
    let z = 9;
    while (z > N.zIglesia + 12) {
      const prof = 10 + Math.floor(r() * 4);
      const ancho = 9 + r() * 4;
      const alto = 5.5 + r() * 3.5;
      const cx = lado * (8.6 + ancho / 2);
      const zCasa = z - prof / 2;
      agregarCaja(escena, cx, zCasa, ancho, prof, alto, 0xffffff, { textura: fachadas[Math.floor(r() * fachadas.length)] });

      const techo = crearTecho(ancho + 0.6, 2.2 + r() * 1.2, prof + 0.6, techos[Math.floor(r() * techos.length)]);
      techo.position.set(cx, alto, zCasa - (prof + 0.6) / 2);
      escena.add(techo);

      z -= prof + 1 + r() * 1.5;
    }
  }

  // muros invisibles a los lados (cubren los huecos entre casas) y barricada detras del inicio
  Escenario.colisiones.push({ minX: 8.3, maxX: 9.6, minZ: N.zIglesia, maxZ: zInicio });
  Escenario.colisiones.push({ minX: -9.6, maxX: -8.3, minZ: N.zIglesia, maxZ: zInicio });
  agregarCaja(escena, 0, zInicio + 0.5, 20, 1, 5, 0x1a1a1f);


  // farolas apagadas (solo decoracion)
  const matPoste = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.8 });
  const matFarol = new THREE.MeshBasicMaterial({ color: 0x6a5a38 });
  for (let lado = -1; lado <= 1; lado += 2) {
    for (let z = -14; z > N.zIglesia + 10; z -= 30) {
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 6, 6), matPoste);
      poste.position.set(lado * 6.9, 3, z + (lado > 0 ? 8 : 0));
      escena.add(poste);
      const farol = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.5), matFarol);
      farol.position.set(lado * 6.4, 6.1, poste.position.z);
      escena.add(farol);
    }
  }

  construirIglesia(escena);
}

// ---------- colosos ----------
function prepararPlantillaColoso(gltf) {
  const C = CFG.NIVEL3.coloso;
  const modelo = gltf.scene;
  const clip = gltf.animations[0];
  convertirMaterialesSeguros(modelo);

  // se coloca el modelo en la pose del segundo 0 y se mide de verdad (la caja de la geometria no sirve con esqueleto)
  const mixer = new THREE.AnimationMixer(modelo);
  const accion = mixer.clipAction(clip);
  accion.play();
  accion.timeScale = 0;
  accion.time = 0;
  mixer.update(0);
  modelo.updateMatrixWorld(true);

  const caja = new THREE.Box3();
  const v = new THREE.Vector3();
  let medido = false;
  modelo.traverse(function (o) {
    if (o.isSkinnedMesh && o.boneTransform) {
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        o.boneTransform(i, v);
        v.applyMatrix4(o.matrixWorld);
        caja.expandByPoint(v);
      }
      medido = true;
    }
  });
  if (!medido || caja.isEmpty()) {
    console.warn('[nivel3] no se pudo medir el modelo con esqueleto, se usa la caja simple');
    caja.setFromObject(modelo);
  }

  // hacia donde mira el modelo: de la cola a la cabeza (en el plano del suelo)
  let frente = 0;
  let cabeza = null, cola = null;
  modelo.traverse(function (o) {
    if (!o.isBone) return;
    if (!cabeza && /^head/i.test(o.name)) cabeza = o;
    if (!cola && /^tail/i.test(o.name)) cola = o;
  });
  if (cabeza && cola) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    cabeza.getWorldPosition(a);
    cola.getWorldPosition(b);
    if (Math.hypot(a.x - b.x, a.z - b.z) > 1e-4) frente = Math.atan2(a.x - b.x, a.z - b.z);
  }
  frente += C.giroModelo;

  mixer.stopAllAction();
  mixer.uncacheRoot(modelo);

  const centro = caja.getCenter(new THREE.Vector3());
  Nivel3.plant = {
    modelo: modelo,
    clip: clip,
    escala: C.altura / (caja.max.y - caja.min.y),
    minY: caja.min.y,
    cx: centro.x,
    cz: centro.z,
    frente: frente,
    nombreCabeza: cabeza ? cabeza.name : null
  };
  console.log('[nivel3] coloso medido: alto del modelo', (caja.max.y - caja.min.y).toFixed(2), 'escala', Nivel3.plant.escala.toFixed(2), 'frente (rad)', frente.toFixed(2));
}

function crearCajaImpacto(grupo, c, zona, ancho, alto, largo, y) {
  const hb = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, largo), new THREE.MeshBasicMaterial({ visible: false }));
  hb.position.y = y;
  hb.userData.coloso = c;
  hb.userData.zona = zona;
  grupo.add(hb);
  return hb;
}

function crearColoso(escena, x, z, velocidad) {
  const P = Nivel3.plant;
  const H = CFG.NIVEL3.coloso.altura;
  const inst = THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(P.modelo) : P.modelo.clone(true);
  inst.scale.setScalar(P.escala);
  inst.rotation.y = -P.frente;                    // el frente del modelo queda en +Z del grupo
  const desp = new THREE.Vector3(P.cx, 0, P.cz).multiplyScalar(P.escala).applyAxisAngle(new THREE.Vector3(0, 1, 0), -P.frente);
  inst.position.set(-desp.x, -P.minY * P.escala, -desp.z);

  const materiales = [];
  inst.traverse(function (o) {
    if (o.isMesh) {
      o.material = o.material.clone();
      o.frustumCulled = false;
      if (o.material.emissive) o.material.userData.e0 = o.material.emissive.clone();
      materiales.push(o.material);
    }
  });

  const grupo = new THREE.Group();
  grupo.add(inst);
  grupo.position.set(x, 0, z);
  escena.add(grupo);

  const mixer = new THREE.AnimationMixer(inst);
  const accion = mixer.clipAction(P.clip);
  accion.play();
  accion.timeScale = 0;                           // el tiempo se controla a mano (un solo clip con varios movimientos)

  const c = {
    grupo: grupo, inst: inst, mixer: mixer, accion: accion, materiales: materiales,
    hueso: null, estado: 'vivo', modo: 'caminar', t: CFG.NIVEL3.anim.caminar[0] + Math.random(),
    velocidad: velocidad, velAnim: 1, enfria: 1 + Math.random(),
    golpesPiernas: 0, golpesCabeza: 0, destello: 0, tiempoMuerte: 0
  };
  inst.traverse(function (o) { if (!c.hueso && o.isBone && /^head/i.test(o.name)) c.hueso = o; });

  // cajas de impacto (en el marco del grupo: el frente es +Z)
  c.hbPiernas = crearCajaImpacto(grupo, c, 'piernas', 0.82 * H, 0.42 * H, 0.55 * H, 0.21 * H);
  c.hbTorso = crearCajaImpacto(grupo, c, 'torso', 0.36 * H, 0.30 * H, 0.40 * H, 0.58 * H);
  c.hbCabeza = crearCajaImpacto(grupo, c, 'cabeza', 0.30 * H, 0.27 * H, 0.30 * H, 0.84 * H);

  avanzarAnimColoso(c, 0);
  Nivel3.lista.push(c);
  return c;
}

function ponerModoColoso(c, modo) {
  c.modo = modo;
  c.t = CFG.NIVEL3.anim[modo][0];
}

function avanzarAnimColoso(c, dt) {
  const s = CFG.NIVEL3.anim[c.modo];
  c.t += dt * c.velAnim;
  if (c.modo === 'idle' || c.modo === 'caminar') {
    if (c.t > s[1]) c.t = s[0] + ((c.t - s[0]) % (s[1] - s[0]));
  } else if (c.modo === 'ataque') {
    if (c.t >= s[1]) {
      if (c.estado === 'muerto' || Nivel3.captor === c) c.t = s[1];
      else { ponerModoColoso(c, 'caminar'); c.enfria = 1.2; }
    }
  } else if (c.t > s[1]) {
    c.t = s[1];
  }
  c.accion.time = Math.min(c.t, 10.99);
  c.mixer.update(0);
}

// la caja de la cabeza sigue al hueso de la cabeza (se recalcula justo antes de disparar)
const _v3n = new THREE.Vector3();
function actualizarCajaCabeza(c) {
  if (!c.hueso) return;
  c.grupo.updateMatrixWorld(true);
  c.hueso.getWorldPosition(_v3n);
  c.grupo.worldToLocal(_v3n);
  c.hbCabeza.position.set(_v3n.x, _v3n.y + 0.06 * CFG.NIVEL3.coloso.altura, _v3n.z);
}

function obtenerHitboxesNivel3() {
  const lista = [];
  for (let i = 0; i < Nivel3.lista.length; i++) {
    const c = Nivel3.lista[i];
    if (c.estado === 'muerto') continue;
    actualizarCajaCabeza(c);
    c.grupo.updateMatrixWorld(true);
    lista.push(c.hbPiernas, c.hbTorso, c.hbCabeza);
  }
  return lista;
}

function matarColoso(c) {
  const N = CFG.NIVEL3;
  c.estado = 'muerto';
  c.tiempoMuerte = 0;
  c.velAnim = 1;
  ponerModoColoso(c, 'muerte');
  Nivel3.eliminados++;

  // municion: cae delante del cadaver (hacia el jugador)
  const gp = c.grupo.position;
  for (const tipo in N.soltar) {
    if (Math.random() < N.soltar[tipo]) {
      const x = Math.max(-5.5, Math.min(5.5, gp.x + (tipo === 'pistola' ? -1.2 : 1.2)));
      const caja = crearCajaMunicion(escena, tipo, x, gp.z + 3.5);
      caja.expira = tiempoTotal + N.duracionCaja;
      cajasMunicion.push(caja);
    }
  }
}

// se llama desde main.js cuando el disparo impacta una caja de un coloso
function golpearColoso(hitbox, armaId) {
  const C = CFG.NIVEL3.coloso;
  const c = hitbox.userData.coloso;
  const zona = hitbox.userData.zona;
  if (!c || c.estado === 'muerto') return;

  if (zona === 'torso') {
    sonidos.tono(900, 0.06, 'triangle');
    mostrarAviso('Torso blindado: apunta a las piernas o a la cabeza');
    return;
  }
  if (zona === 'piernas') {
    if (armaId !== 'pistola') { sonidos.tono(900, 0.06, 'triangle'); mostrarAviso('Piernas: usa la PISTOLA'); return; }
    if (c.golpesPiernas >= C.balasPiernas) { sonidos.tono(900, 0.06, 'triangle'); mostrarAviso('Piernas destruidas. Ahora la cabeza con la escopeta'); return; }
    c.golpesPiernas++;
  } else {
    if (armaId !== 'escopeta') { sonidos.tono(900, 0.06, 'triangle'); mostrarAviso('Cabeza: usa la ESCOPETA'); return; }
    if (c.golpesCabeza >= C.balasCabeza) { sonidos.tono(900, 0.06, 'triangle'); mostrarAviso('Cabeza destruida. Ahora las piernas con la pistola'); return; }
    c.golpesCabeza++;
  }

  c.destello = 0.15;
  sonidos.tono(180, 0.1, 'sawtooth');
  const piernasListas = c.golpesPiernas >= C.balasPiernas;
  const cabezaLista = c.golpesCabeza >= C.balasCabeza;
  if (C.exigirAmbas ? (piernasListas && cabezaLista) : (piernasListas || cabezaLista)) {
    matarColoso(c);
    mostrarAviso('Coloso abatido');
    return;
  }
  mostrarAviso('Piernas ' + c.golpesPiernas + '/' + C.balasPiernas + '  ·  Cabeza ' + c.golpesCabeza + '/' + C.balasCabeza);
}

function eliminarColoso(escena, indice) {
  const c = Nivel3.lista[indice];
  escena.remove(c.grupo);
  for (let i = 0; i < c.materiales.length; i++) c.materiales[i].dispose();
  Nivel3.lista.splice(indice, 1);
  if (Nivel3.captor === c) Nivel3.captor = null;
}

function bloqueado3(x, z, margen) {
  for (let i = 0; i < Escenario.colisiones.length; i++) {
    const b = Escenario.colisiones[i];
    if (x > b.minX - margen && x < b.maxX + margen && z > b.minZ - margen && z < b.maxZ + margen) return true;
  }
  return false;
}

function aparecerColoso(escena, pos) {
  const N = CFG.NIVEL3;
  const C = N.coloso;
  for (let intentos = 0; intentos < 30; intentos++) {
    const x = -4.5 + Math.random() * 9;
    const z = Math.max(N.zIglesia + 9, pos.z - N.distAparicion - Math.random() * 8);
    if (bloqueado3(x, z, 2.2)) continue;
    let libre = true;
    for (let i = 0; i < Nivel3.lista.length; i++) {
      const o = Nivel3.lista[i].grupo.position;
      if (Math.hypot(o.x - x, o.z - z) < 5) { libre = false; break; }
    }
    if (!libre) continue;
    const vel = C.velocidad[0] + Math.random() * (C.velocidad[1] - C.velocidad[0]);
    const c = crearColoso(escena, x, z, vel);
    c.grupo.rotation.y = Math.atan2(pos.x - x, pos.z - z);
    c.velAnim = 0.8 + 0.2 * (vel / 3);
    return c;
  }
  return null;
}

function actualizarColoso(c, dt, pos) {
  const C = CFG.NIVEL3.coloso;

  if (c.destello > 0) {
    c.destello -= dt;
    const f = Math.max(0, c.destello / 0.15);
    for (let m = 0; m < c.materiales.length; m++) {
      const mat = c.materiales[m];
      if (mat.emissive && mat.userData.e0) mat.emissive.setRGB(mat.userData.e0.r + f, mat.userData.e0.g, mat.userData.e0.b);
    }
  }

  if (c.estado === 'muerto') {
    c.tiempoMuerte += dt;
    avanzarAnimColoso(c, dt);
    return;
  }

  const gp = c.grupo.position;
  const dx = pos.x - gp.x;
  const dz = pos.z - gp.z;
  const dist = Math.hypot(dx, dz);

  // giro lento hacia el jugador y avance en la direccion en la que mira
  let d = Math.atan2(dx, dz) - c.grupo.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const maxGiro = C.giroVel * dt;
  c.grupo.rotation.y += Math.max(-maxGiro, Math.min(maxGiro, d));

  let v = c.velocidad * Math.max(0.3, 1 - C.frenadoPorPierna * c.golpesPiernas);
  if (c.modo === 'ataque') v *= 0.5;
  if (dist > 2.2) {
    gp.x += Math.sin(c.grupo.rotation.y) * v * dt;
    gp.z += Math.cos(c.grupo.rotation.y) * v * dt;
    resolverColisionCirculo(gp, 1.7);
  }

  c.enfria -= dt;
  if (c.modo !== 'ataque' && dist < C.distAtaque && c.enfria <= 0) ponerModoColoso(c, 'ataque');
  c.velAnim = c.modo === 'ataque' ? 1 : 0.8 + 0.2 * (v / 3);
  avanzarAnimColoso(c, dt);
}

// con la pantalla de GAME OVER las animaciones siguen (el que te atrapa te golpea)
function animarColososPerdido(dt) {
  for (let i = 0; i < Nivel3.lista.length; i++) {
    const c = Nivel3.lista[i];
    if (c.estado !== 'muerto') avanzarAnimColoso(c, dt);
  }
}

function actualizarNivel3(dt, pos) {
  const N = CFG.NIVEL3;
  Nivel3.tiempo += dt;

  if (!Nivel3.iniciado) {
    Nivel3.iniciado = true;
    // si se empieza mas adelante (?final) se saltan las oleadas ya superadas
    while (Nivel3.oleadaIdx < N.oleadas.length && N.oleadas[Nivel3.oleadaIdx].z > pos.z + 30) Nivel3.oleadaIdx++;
    mostrarAviso('Camina hacia la luz roja');
  }

  // parpadeo de la luz de la iglesia
  if (Nivel3.luz) {
    const f = 0.5 + 0.5 * Math.sin(Nivel3.tiempo * 2.1);
    Nivel3.luz.intensity = 2.2 + f * 0.6 + Math.sin(Nivel3.tiempo * 13) * 0.08;
    Nivel3.rayo1.material.opacity = 0.2 + f * 0.1;
    Nivel3.rayo2.material.opacity = 0.32 + f * 0.12;
  }

  // oleadas: cada una agrega colosos a la cola de aparicion
  while (Nivel3.oleadaIdx < N.oleadas.length && pos.z < N.oleadas[Nivel3.oleadaIdx].z) {
    const o = N.oleadas[Nivel3.oleadaIdx++];
    for (let k = 0; k < o.n; k++) Nivel3.pendientes.push(1);
    mostrarAviso(o.n > 1 ? 'Se acercan ' + o.n + ' colosos' : 'Algo enorme se acerca');
  }

  let vivos = 0;
  for (let i = 0; i < Nivel3.lista.length; i++) if (Nivel3.lista[i].estado !== 'muerto') vivos++;

  Nivel3.tempSpawn -= dt;
  if (Nivel3.tempSpawn <= 0 && Nivel3.pendientes.length > 0 && vivos < N.maxVivos) {
    if (aparecerColoso(escena, pos)) {
      Nivel3.pendientes.pop();
      Nivel3.tempSpawn = 0.9;
    } else {
      Nivel3.tempSpawn = 0.5;
    }
  }

  // actualizar colosos, separarlos entre si y detectar si te atrapan
  let atrapado = null;
  for (let i = 0; i < Nivel3.lista.length; i++) {
    const c = Nivel3.lista[i];
    actualizarColoso(c, dt, pos);
    if (c.estado === 'muerto') continue;
    const gp = c.grupo.position;
    for (let j = i + 1; j < Nivel3.lista.length; j++) {
      const o = Nivel3.lista[j];
      if (o.estado === 'muerto') continue;
      const ox = o.grupo.position.x - gp.x, oz = o.grupo.position.z - gp.z;
      const dd = Math.hypot(ox, oz);
      if (dd > 0.01 && dd < 3.8) {
        const empuje = (3.8 - dd) * 0.5;
        gp.x -= (ox / dd) * empuje; gp.z -= (oz / dd) * empuje;
        o.grupo.position.x += (ox / dd) * empuje; o.grupo.position.z += (oz / dd) * empuje;
      }
    }
    if (Math.hypot(pos.x - gp.x, pos.z - gp.z) < CFG.NIVEL3.coloso.distCaptura) atrapado = c;
  }
  if (atrapado) {
    Nivel3.captor = atrapado;
    ponerModoColoso(atrapado, 'ataque');
    atrapado.t += 0.3;
    return 'muerte';
  }

  // limpieza de cadaveres y de colosos que quedaron muy atras
  for (let i = Nivel3.lista.length - 1; i >= 0; i--) {
    const c = Nivel3.lista[i];
    if (c.estado === 'muerto' ? c.tiempoMuerte > 6 : c.grupo.position.z > pos.z + 80) eliminarColoso(escena, i);
  }

  // las cajas soltadas desaparecen con el tiempo
  for (let i = cajasMunicion.length - 1; i >= 0; i--) {
    if (cajasMunicion[i].expira && tiempoTotal > cajasMunicion[i].expira) {
      escena.remove(cajasMunicion[i].malla);
      cajasMunicion.splice(i, 1);
    }
  }

  if (pos.z < N.zMeta && Math.abs(pos.x) < 6) return 'victoria';
  return null;
}

function iniciarNivel3(escena, gltfs) {
  prepararPlantillaColoso(gltfs.coloso);
  for (const tipo in gltfs.municion) {
    prepararPlantillaMunicion(tipo, gltfs.municion[tipo]);
  }
  for (let i = 0; i < CFG.NIVEL3.cajas.length; i++) {
    const c = CFG.NIVEL3.cajas[i];
    cajasMunicion.push(crearCajaMunicion(escena, c.tipo, c.x, c.z));
  }
  obtenerEl('info').innerHTML = 'Colosos abatidos: <b id="kills">0</b><br>Distancia a la iglesia: <b id="dist">--</b> m';
}
