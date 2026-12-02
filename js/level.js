// construccion del escenario y colisiones basicas
const Escenario = { colisiones: [], mallas: [] };

function agregarCaja(escena, x, z, ancho, prof, alto, color, opciones) {
  if (!opciones) opciones = {};
  const geo = new THREE.BoxGeometry(ancho, alto, prof);

  const propsMat = { color: opciones.textura ? 0xffffff : color, roughness: 0.9 };
  if (opciones.textura) {
    propsMat.map = opciones.textura;
  }

  const mat = new THREE.MeshStandardMaterial(propsMat);
  const malla = new THREE.Mesh(geo, mat);
  malla.position.set(x, (opciones.y || 0) + alto / 2, z);
  escena.add(malla);

  if (!opciones.sinRayo) {
    Escenario.mallas.push(malla);
  }
  if (!opciones.sinColision) {
    Escenario.colisiones.push({
      minX: x - ancho / 2,
      maxX: x + ancho / 2,
      minZ: z - prof / 2,
      maxZ: z + prof / 2
    });
  }
  return malla;
}

function crearCartel(escena, texto, x, y, z, rotY, color) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 512;
  lienzo.height = 128;
  const ctx = lienzo.getContext('2d');

  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = color;
  ctx.font = 'bold 64px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, 256, 68);

  const textura = new THREE.CanvasTexture(lienzo);
  const malla = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2),
    new THREE.MeshBasicMaterial({ map: textura })
  );
  malla.position.set(x, y, z);
  malla.rotation.y = rotY;
  escena.add(malla);
}

// empuja un circulo fuera de las cajas de colision
function resolverColisionCirculo(pos, radio) {
  for (let i = 0; i < Escenario.colisiones.length; i++) {
    const caja = Escenario.colisiones[i];
    const cx = Math.max(caja.minX, Math.min(pos.x, caja.maxX));
    const cz = Math.max(caja.minZ, Math.min(pos.z, caja.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const dist2 = dx * dx + dz * dz;

    if (dist2 >= radio * radio) continue;

    if (dist2 > 0.000001) {
      const dist = Math.sqrt(dist2);
      const factor = (radio - dist) / dist;
      pos.x += dx * factor;
      pos.z += dz * factor;
    } else {
      const ex = Math.min(pos.x - caja.minX, caja.maxX - pos.x);
      const ez = Math.min(pos.z - caja.minZ, caja.maxZ - pos.z);
      if (ex < ez) {
        pos.x += (pos.x - caja.minX < caja.maxX - pos.x) ? -(ex + radio) : (ex + radio);
      } else {
        pos.z += (pos.z - caja.minZ < caja.maxZ - pos.z) ? -(ez + radio) : (ez + radio);
      }
    }
  }
}

// generador de laberinto (DFS con semilla fija: siempre hay un camino de la entrada a la salida)
function generarLaberinto(cols, filas, semilla, columnaInicio) {
  let s = semilla >>> 0;
  function rnd() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const der = [], aba = [], vis = [];
  for (let r = 0; r < filas; r++) {
    der.push(new Array(cols).fill(true));
    aba.push(new Array(cols).fill(true));
    vis.push(new Array(cols).fill(false));
  }
  const pila = [[0, columnaInicio]];
  vis[0][columnaInicio] = true;
  while (pila.length) {
    const r = pila[pila.length - 1][0], c = pila[pila.length - 1][1];
    const vecinos = [];
    if (r > 0 && !vis[r - 1][c]) vecinos.push([r - 1, c, 'N']);
    if (r < filas - 1 && !vis[r + 1][c]) vecinos.push([r + 1, c, 'S']);
    if (c > 0 && !vis[r][c - 1]) vecinos.push([r, c - 1, 'O']);
    if (c < cols - 1 && !vis[r][c + 1]) vecinos.push([r, c + 1, 'E']);
    if (!vecinos.length) { pila.pop(); continue; }
    const v = vecinos[Math.floor(rnd() * vecinos.length)];
    if (v[2] === 'N') aba[v[0]][v[1]] = false;
    if (v[2] === 'S') aba[r][c] = false;
    if (v[2] === 'O') der[v[0]][v[1]] = false;
    if (v[2] === 'E') der[r][c] = false;
    vis[v[0]][v[1]] = true;
    pila.push([v[0], v[1]]);
  }
  return { der: der, aba: aba };
}

function construirLaberinto(escena) {
  const L = CFG.LABERINTO;
  const COLOR = 0x303a36;
  const x0 = -20;
  const lab = generarLaberinto(L.cols, L.filas, L.semilla, L.entrada);
  const zFin = L.z0 - L.filas * L.celda;

  for (let r = 0; r < L.filas; r++) {
    for (let c = 0; c < L.cols; c++) {
      if (c < L.cols - 1 && lab.der[r][c]) {
        agregarCaja(escena, x0 + L.celda * (c + 1), L.z0 - L.celda * (r + 0.5), 1, L.celda + 1, L.alto, COLOR);
      }
      if (r < L.filas - 1 && lab.aba[r][c]) {
        agregarCaja(escena, x0 + L.celda * (c + 0.5), L.z0 - L.celda * (r + 1), L.celda + 1, 1, L.alto, COLOR);
      }
    }
  }
  // muro de entrada (con hueco en la columna de entrada) y muro de salida hacia la sala del jefe
  for (let c = 0; c < L.cols; c++) {
    if (c !== L.entrada) agregarCaja(escena, x0 + L.celda * (c + 0.5), L.z0, L.celda + 1, 1, L.alto, COLOR);
    if (c !== L.salida) agregarCaja(escena, x0 + L.celda * (c + 0.5), zFin, L.celda + 1, 1, L.alto, COLOR);
  }
  crearCartel(escena, 'LABERINTO', x0 + L.celda * 0.5 + L.celda, 3.2, L.z0 + 0.6, 0, '#ffb347');
}

function construirSalaJefe(escena) {
  const L = CFG.LABERINTO;
  const zFin = L.z0 - L.filas * L.celda;
  const PILAR = 0x3a403d;
  [[-10, -345], [10, -345], [-10, -368], [10, -368]].forEach(function (p) {
    agregarCaja(escena, p[0], p[1], 3, 3, 6, PILAR);
  });
  const l1 = new THREE.PointLight(0xff3322, 1.1, 50);
  l1.position.set(0, 5, zFin - 20);
  escena.add(l1);
  const l2 = new THREE.PointLight(0xff3322, 1.1, 50);
  l2.position.set(0, 5, zFin - 45);
  escena.add(l2);
}

// la puerta de la sala se cierra cuando empieza el combate
function cerrarPuertaJefe(escena) {
  const L = CFG.LABERINTO;
  const zFin = L.z0 - L.filas * L.celda;
  agregarCaja(escena, -20 + L.celda * (L.salida + 0.5), zFin, L.celda, 1, L.alto, 0x5a1a1a);
}

function activarExtraccion() {
  CFG.EXTRACCION.activa = true;
  const e = Escenario.extraccion;
  e.aro.material.color.setHex(0x46ff8a);
  e.haz.visible = true;
  e.luz.color.setHex(0x46ff8a);
  e.luz.intensity = 1.6;
}

function construirEscenario(escena) {
  const PARED = 0x2d3430;
  const CONCRETO = 0x242a26;

  // Textura solo para el inicio y final
  const cargadorTex = new THREE.TextureLoader();
  const texExtremos = cargadorTex.load('textures/fondo_extremos.png');

  // Textura de pared
  const lienzo = document.createElement('canvas');
  lienzo.width = 256;
  lienzo.height = 256;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#34373b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3500; i++) {
    const tono = Math.random() < 0.5 ? '0,0,0' : '255,255,255';
    ctx.fillStyle = 'rgba(' + tono + ',' + (Math.random() * 0.08) + ')';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  const texturaSuelo = new THREE.CanvasTexture(lienzo);
  texturaSuelo.wrapS = THREE.RepeatWrapping;
  texturaSuelo.wrapT = THREE.RepeatWrapping;
  texturaSuelo.repeat.set(8, 54);

  const suelo = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 270),
    new THREE.MeshStandardMaterial({ map: texturaSuelo })
  );
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.set(0, 0, -125);
  escena.add(suelo);

  // suelo del laberinto y de la sala del jefe
  const texSuelo2 = texturaSuelo.clone();
  texSuelo2.needsUpdate = true;
  texSuelo2.repeat.set(8, 26);
  const suelo2 = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 132),
    new THREE.MeshStandardMaterial({ map: texSuelo2 })
  );
  suelo2.rotation.x = -Math.PI / 2;
  suelo2.position.set(0, 0, -327);
  escena.add(suelo2);

  // paredes
  agregarCaja(escena, -20.5, -125, 1, 272, 6, PARED);
  agregarCaja(escena, 20.5, -125, 1, 272, 6, PARED);
  agregarCaja(escena, 0, 10.5, 42, 1, 10, PARED, { textura: texExtremos });
  // paredes del laberinto y de la sala del jefe
  agregarCaja(escena, -20.5, -327, 1, 133, 6, PARED);
  agregarCaja(escena, 20.5, -327, 1, 133, 6, PARED);
  agregarCaja(escena, 0, CFG.SALA_JEFE.zFin, 42, 1, 10, PARED, { textura: texExtremos });

  // zona de iniio
  crearCartel(escena, 'INICIO', 0, 3.2, 9.9, Math.PI, '#4aa8ff');
  const marcaInicio = new THREE.Mesh(
    new THREE.RingGeometry(2.5, 3, 40),
    new THREE.MeshBasicMaterial({ color: 0x4aa8ff, side: THREE.DoubleSide })
  );
  marcaInicio.rotation.x = -Math.PI / 2;
  marcaInicio.position.y = 0.02;
  escena.add(marcaInicio);

  // barricada
  agregarCaja(escena, -6, -88, 28, 1.2, 4, CONCRETO);
  agregarCaja(escena, 17, -88, 6, 1.2, 4, CONCRETO);

  // patio  2
  const contenedores = [
    [-12, -100, 16, 0x2a5a8a],
    [10, -110, 20, 0x8a4a2a],
    [-10, -120, 20, 0x3a7a4a],
    [12, -130, 16, 0x7a2a2a],
    [-12, -140, 16, 0x6a6a2a]
  ];
  for (let i = 0; i < contenedores.length; i++) {
    const c = contenedores[i];
    agregarCaja(escena, c[0], c[1], c[2], 2.6, 2.6, c[3]);
  }

  // techo pared 2
  agregarCaja(escena, -11, -160, 18, 1, 5, PARED);
  agregarCaja(escena, 11, -160, 18, 1, 5, PARED);
  agregarCaja(escena, -11, -200, 18, 1, 5, PARED);
  agregarCaja(escena, 11, -200, 18, 1, 5, PARED);
  agregarCaja(escena, -9, -172, 22, 1, 5, PARED);
  agregarCaja(escena, 9, -188, 22, 1, 5, PARED);
  agregarCaja(escena, 0, -180, 40, 40, 0.4, 0x2a2c30, { y: 5, sinColision: true, sinRayo: true });

  // laberinto y sala del jefe
  construirLaberinto(escena);
  construirSalaJefe(escena);

  // zona de extraccion (bloqueada en rojo hasta derrotar al jefe)
  crearCartel(escena, 'EXTRACCIÓN', 0, 3.2, CFG.SALA_JEFE.zFin + 0.6, 0, '#46ff8a');
  const ext = CFG.EXTRACCION;
  const aroExt = new THREE.Mesh(
    new THREE.RingGeometry(ext.radio - 0.7, ext.radio, 48),
    new THREE.MeshBasicMaterial({ color: 0xff4646, side: THREE.DoubleSide })
  );
  aroExt.rotation.x = -Math.PI / 2;
  aroExt.position.set(ext.x, 0.03, ext.z);
  escena.add(aroExt);

  const hazLuz = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 40, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x46ff8a, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
  );
  hazLuz.position.set(ext.x, 20, ext.z);
  hazLuz.visible = false;
  escena.add(hazLuz);

  const luzExt = new THREE.PointLight(0xff4646, 0.6, 40);
  luzExt.position.set(ext.x, 3, ext.z);
  escena.add(luzExt);
  Escenario.extraccion = { aro: aroExt, haz: hazLuz, luz: luzExt };

  escena.updateMatrixWorld(true);
}
