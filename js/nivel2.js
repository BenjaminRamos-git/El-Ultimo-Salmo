// NIVEL 2 - Mar de los condenados
// Agua baja que ralentiza al jugador, rocas como obstaculos, spawn continuo de monstruos marinos
// (muy rapidos, mueren con una bala y sueltan municion) y una arena de arena al final para el jefe.
// Se activa abriendo index.html?nivel=2 (main.js lee el parametro). Reutiliza armas, municion y enemigos del nivel 1.

CFG.NIVEL2 = {
  zArena: -300,            // donde termina el agua y empieza la arena
  anchoPasillo: 24,        // el pasillo va de x = -24 a x = 24
  anchoArena: 45,
  largoArena: 90,
  factorAgua: 0.74,        // el agua te hace mas lento
  numRocas: 80,
  semillaRocas: 11,
  retrasoInicial: 3.5,     // segundos sin enemigos al empezar
  intervaloInicial: 1.8,  // segundos entre apariciones (baja con el avance)
  intervaloFinal: 1.5,
  maxVivos: 5,
  probCaracol: 0.38,
  distSpawnMin: 35,
  distSpawnMax: 46,
  velocidadCalamar: [5.0, 6.2],
  velocidadCaracol: [5.0, 6.5],
  // probabilidad de soltar municion al morir: { tipo de caja: probabilidad }
  soltar: { calamar: { pistola: 0.28, escopeta: 0.1 }, caracol: { escopeta: 0.6 } },
  duracionCaja: 25,
  cajas: [
    { tipo: 'pistola', x: -4, z: -10 }, { tipo: 'escopeta', x: 4, z: -10 },
    { tipo: 'pistola', x: 6, z: -22 }, { tipo: 'escopeta', x: -6, z: -22 },
    { tipo: 'pistola', x: -15, z: -70 }, { tipo: 'escopeta', x: 14, z: -110 },
    { tipo: 'pistola', x: 12, z: -150 }, { tipo: 'escopeta', x: -13, z: -190 },
    { tipo: 'pistola', x: -12, z: -230 }, { tipo: 'escopeta', x: 13, z: -265 }
  ]
};

// monstruos marinos: usan el mismo sistema de enemigos que los zombis
CFG.TIPOS_ZOMBI.calamar = {
  archivo: 'models/squid_monster.glb', altura: 1.7, alturaModelo: 1.2, sueloY: 0, centro: { x: 0.1, z: 0.1 },
  elevacion: 0.55, mitadGrosor: 0.6, frenteEnZNegativo: false, velocidadCaminar: 0.5,
  vida: 1, distanciaAtaque: 1.0, hitbox: { ancho: 2.4, alto: 2.0, largo: 3.6, y: 1.5 },
  anim: { idle: 'IDLE', walk: 'SWIM', smash: 'ATTACK' }
};
CFG.TIPOS_ZOMBI.caracol = {
  archivo: 'models/snail_monster.glb', altura: 1.7, alturaModelo: 1.0, sueloY: 0, centro: { x: -0.05, z: -0.4 },
  mitadGrosor: 0.5, frenteEnZNegativo: true, velocidadCaminar: 0.5, soloEscopeta: true,
  vida: 1, distanciaAtaque: 1.0, hitbox: { ancho: 2.2, alto: 2.2, largo: 3.6, y: 1.1 },
  anim: { idle: 'IDLE', walk: 'RUN', smash: 'JUMP ATTACK' }
};

const Nivel2 = {
  tiempo: 0, temporizadorSpawn: 0, arenaAlcanzada: false, aviso: false,
  agua1: null, agua2: null, tex1: null, tex2: null
};

function crearRnd(semilla) {
  let s = semilla >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function crearCanvasTextura(tam, dibujar) {
  const c = document.createElement('canvas');
  c.width = tam;
  c.height = tam;
  dibujar(c.getContext('2d'), tam);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

// manchas suaves que se repiten sin cortes (se dibujan tambien desplazadas un tamano)
function texturaOlas(semilla, alfaBase) {
  const rnd = crearRnd(semilla);
  return crearCanvasTextura(256, function (ctx, tam) {
    ctx.fillStyle = 'rgba(255,255,255,' + alfaBase + ')';
    ctx.fillRect(0, 0, tam, tam);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * tam, y = rnd() * tam, r = 12 + rnd() * 30;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const g = ctx.createRadialGradient(x + dx * tam, y + dy * tam, 0, x + dx * tam, y + dy * tam, r);
          g.addColorStop(0, 'rgba(255,255,255,0.4)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x + dx * tam - r, y + dy * tam - r, r * 2, r * 2);
        }
      }
    }
  });
}

function texturaArena(semilla, base, claro, oscuro) {
  const rnd = crearRnd(semilla);
  return crearCanvasTextura(256, function (ctx, tam) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, tam, tam);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rnd() < 0.5 ? claro : oscuro;
      ctx.fillRect(rnd() * tam, rnd() * tam, 2, 2);
    }
  });
}

function construirRocasNivel2(escena) {
  const N = CFG.NIVEL2;
  const rnd = crearRnd(N.semillaRocas);
  const colocadas = [];
  const largo = Math.abs(N.zArena) - 45;

  for (let intentos = 0; colocadas.length < N.numRocas && intentos < 4000; intentos++) {
    const z = -30 - rnd() * largo;
    const x = -(N.anchoPasillo - 3) + rnd() * (N.anchoPasillo - 3) * 2;
    const radio = 1.3 + rnd() * 1.5;
    let libre = true;
    for (let i = 0; i < colocadas.length; i++) {
      // separacion minima entre rocas para que siempre haya paso
      if (Math.hypot(colocadas[i].x - x, colocadas[i].z - z) < colocadas[i].r + radio + 3.6) { libre = false; break; }
    }
    if (!libre) continue;
    colocadas.push({ x: x, z: z, r: radio });

    const semilla = rnd() * 10;
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v), py = pos.getY(v), pz = pos.getZ(v);
      const d = 1 + 0.2 * Math.sin(px * 4.1 + semilla) * Math.cos(py * 3.7 + semilla * 1.3) + 0.12 * Math.sin(pz * 6.3 + semilla * 2.1);
      pos.setXYZ(v, px * d, py * d, pz * d);
    }
    geo.computeVertexNormals();

    const tono = 0.18 + rnd() * 0.1;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(tono, 0.12 + rnd() * 0.1, 0.2 + rnd() * 0.1),
      roughness: 1, flatShading: true
    });
    const alto = radio * (1.0 + rnd() * 0.9);
    const roca = new THREE.Mesh(geo, mat);
    roca.scale.set(radio, alto, radio * (0.85 + rnd() * 0.3));
    roca.rotation.y = rnd() * Math.PI * 2;
    roca.position.set(x, alto * 0.35, z);
    escena.add(roca);
    Escenario.mallas.push(roca);
    const m = radio * 0.78;
    Escenario.colisiones.push({ minX: x - m, maxX: x + m, minZ: z - m, maxZ: z + m });
  }
}

// restos del helicoptero donde despierta el jugador
function construirRestosHelicoptero(escena) {
  const oscuro = 0x30363b;
  agregarCaja(escena, -9, 2, 4.2, 9, 2.6, oscuro);
  agregarCaja(escena, -9, 9.2, 1.2, 6, 1.2, 0x2a2f33, { sinColision: true });
  agregarCaja(escena, 9, -3, 9, 0.35, 0.2, 0x25292c, { sinColision: true, sinRayo: true });
  const rotor = agregarCaja(escena, 8, 4, 0.4, 7, 0.3, 0x25292c, { sinColision: true, y: 0.4 });
  rotor.rotation.y = 0.5;
}

function construirEscenarioNivel2(escena) {
  const N = CFG.NIVEL2;
  const largoPasillo = 10.5 - N.zArena;                // desde z = 10.5 hasta la arena
  const zCentro = (10.5 + N.zArena) / 2;
  const colorPared = 0x16282d;

  // ambiente marino opaco pero visible
  escena.background = new THREE.Color(0x091114);
  escena.fog = new THREE.FogExp2(0x091114, 0.023);
  luna.color.setHex(0x6c828c);
  luna.intensity = 0.40;

  // fondo marino
  const texFondo = texturaArena(3, '#47523f', '#5a6650', '#38422f');
  texFondo.repeat.set(N.anchoPasillo * 2 / 6, largoPasillo / 6);
  const fondo = new THREE.Mesh(
    new THREE.PlaneGeometry(N.anchoPasillo * 2, largoPasillo),
    new THREE.MeshStandardMaterial({ map: texFondo, roughness: 1 })
  );
  fondo.rotation.x = -Math.PI / 2;
  fondo.position.set(0, 0, zCentro);
  escena.add(fondo);

  // dos capas de agua transparente que se mueven en direcciones distintas
  Nivel2.tex1 = texturaOlas(5, 0.45);
  Nivel2.tex1.repeat.set(N.anchoPasillo * 2 / 9, largoPasillo / 9);
  Nivel2.tex2 = texturaOlas(9, 0.25);
  Nivel2.tex2.repeat.set(N.anchoPasillo * 2 / 6, largoPasillo / 6);

  Nivel2.agua1 = new THREE.Mesh(
    new THREE.PlaneGeometry(N.anchoPasillo * 2, largoPasillo),
    new THREE.MeshStandardMaterial({ color: 0x0d2226, map: Nivel2.tex1, transparent: true, roughness: 0.25, depthWrite: false })
  );
  Nivel2.agua1.rotation.x = -Math.PI / 2;
  Nivel2.agua1.position.set(0, 0.5, zCentro);
  escena.add(Nivel2.agua1);

  Nivel2.agua2 = new THREE.Mesh(
    new THREE.PlaneGeometry(N.anchoPasillo * 2, largoPasillo),
    new THREE.MeshStandardMaterial({ color: 0x163338, map: Nivel2.tex2, transparent: true, opacity: 0.45, roughness: 0.2, depthWrite: false })
  );
  Nivel2.agua2.rotation.x = -Math.PI / 2;
  Nivel2.agua2.position.set(0, 0.54, zCentro);
  escena.add(Nivel2.agua2);

  // paredes de roca a los lados y detras del inicio
  agregarCaja(escena, -N.anchoPasillo - 0.5, zCentro, 1, largoPasillo + 1, 9, colorPared);
  agregarCaja(escena, N.anchoPasillo + 0.5, zCentro, 1, largoPasillo + 1, 9, colorPared);
  agregarCaja(escena, 0, 11, N.anchoPasillo * 2 + 2, 1, 9, colorPared);

  construirRestosHelicoptero(escena);
  construirRocasNivel2(escena);

  // arena opaca y humeda al final donde ira el jefe
  const zArenaCentro = N.zArena - N.largoArena / 2;
  const texArena = texturaArena(21, '#635d50', '#736c5d', '#524d42');
  texArena.repeat.set(N.anchoArena * 2 / 8, N.largoArena / 8);
  const arena = new THREE.Mesh(
    new THREE.PlaneGeometry(N.anchoArena * 2, N.largoArena),
    new THREE.MeshStandardMaterial({ map: texArena, roughness: 1 })
  );
  arena.rotation.x = -Math.PI / 2;
  arena.position.set(0, 0, zArenaCentro);
  escena.add(arena);

  const zFin = N.zArena - N.largoArena;
  agregarCaja(escena, -N.anchoArena - 0.5, zArenaCentro, 1, N.largoArena + 1, 9, colorPared);
  agregarCaja(escena, N.anchoArena + 0.5, zArenaCentro, 1, N.largoArena + 1, 9, colorPared);
  agregarCaja(escena, 0, zFin - 0.5, N.anchoArena * 2 + 2, 1, 9, colorPared);
  // hombros que cierran la arena a los lados de la entrada del pasillo
  const ancho = N.anchoArena - N.anchoPasillo;
  agregarCaja(escena, -(N.anchoPasillo + ancho / 2), N.zArena, ancho, 1, 9, colorPared);
  agregarCaja(escena, N.anchoPasillo + ancho / 2, N.zArena, ancho, 1, 9, colorPared);

  const luzArena = new THREE.PointLight(0x9aaab3, 0.65, 105);
  luzArena.position.set(0, 14, zArenaCentro);
  escena.add(luzArena);
}

function iniciarNivel2(escena, gltfs) {
  renderizador.domElement.classList.add('nivel2');
  prepararPlantillaZombi('calamar', gltfs.calamar);
  prepararPlantillaZombi('caracol', gltfs.caracol);
  for (const tipo in gltfs.municion) {
    prepararPlantillaMunicion(tipo, gltfs.municion[tipo]);
  }
  for (let i = 0; i < CFG.NIVEL2.cajas.length; i++) {
    const c = CFG.NIVEL2.cajas[i];
    cajasMunicion.push(crearCajaMunicion(escena, c.tipo, c.x, c.z));
  }
  obtenerEl('info').innerHTML = 'Criaturas eliminadas: <b id="kills">0</b><br>Distancia a la arena: <b id="dist">--</b> m';
}

function factorVelocidadNivel2(pos) {
  return pos.z > CFG.NIVEL2.zArena ? CFG.NIVEL2.factorAgua : 1;
}

function posicionBloqueada(x, z, margen) {
  for (let i = 0; i < Escenario.colisiones.length; i++) {
    const b = Escenario.colisiones[i];
    if (x > b.minX - margen && x < b.maxX + margen && z > b.minZ - margen && z < b.maxZ + margen) return true;
  }
  return false;
}

function aparecerMonstruo(escena, posJugador) {
  const N = CFG.NIVEL2;
  const tipo = Math.random() < N.probCaracol ? 'caracol' : 'calamar';
  const rango = tipo === 'caracol' ? N.velocidadCaracol : N.velocidadCalamar;

  for (let intentos = 0; intentos < 30; intentos++) {
    const x = -(N.anchoPasillo - 3) + Math.random() * (N.anchoPasillo - 3) * 2;
    const z = posJugador.z - (N.distSpawnMin + Math.random() * (N.distSpawnMax - N.distSpawnMin));
    if (z < N.zArena + 6) continue;
    if (posicionBloqueada(x, z, 1.8)) continue;

    const m = crearZombi(escena, tipo, { x: x, z: z, detectar: 999, velocidad: rango[0] + Math.random() * (rango[1] - rango[0]) });
    m.estado = 'persiguiendo';
    m.nivel2 = true;
    cambiarAnimacionZombi(m, 'walk');
    return m;
  }
  return null;
}

function eliminarMonstruo(escena, indice) {
  const m = Zombis.lista[indice];
  escena.remove(m.grupo);
  for (let i = 0; i < m.materiales.length; i++) m.materiales[i].dispose();
  Zombis.lista.splice(indice, 1);
}

// se llama desde main.js cuando un disparo mata a un monstruo
function alMatarMonstruoNivel2(m) {
  if (m.sueltoHecho) return;
  m.sueltoHecho = true;
  m.horaMuerte = tiempoTotal;
  const tabla = CFG.NIVEL2.soltar[m.tipo];
  if (!tabla) return;
  for (const tipoCaja in tabla) {
    if (Math.random() < tabla[tipoCaja]) {
      const desp = tipoCaja === 'pistola' ? 0 : 1.2;
      const caja = crearCajaMunicion(escena, tipoCaja, m.grupo.position.x + desp, m.grupo.position.z);
      caja.expira = tiempoTotal + CFG.NIVEL2.duracionCaja;
      cajasMunicion.push(caja);
    }
  }
}

function actualizarNivel2(dt, pos) {
  const N = CFG.NIVEL2;
  Nivel2.tiempo += dt;

  // movimiento del agua
  if (Nivel2.agua1) {
    Nivel2.tex1.offset.x += dt * 0.012;
    Nivel2.tex1.offset.y += dt * 0.02;
    Nivel2.tex2.offset.x -= dt * 0.018;
    Nivel2.tex2.offset.y += dt * 0.03;
    Nivel2.agua1.position.y = 0.5 + Math.sin(Nivel2.tiempo * 1.1) * 0.03;
    Nivel2.agua2.position.y = 0.54 + Math.sin(Nivel2.tiempo * 1.7 + 1) * 0.025;
  }

  if (!Nivel2.aviso) {
    Nivel2.aviso = true;
    mostrarAviso('Corre hacia adelante. No te detengas');
  }

  // llegada a la arena: ya no aparecen mas monstruos
  if (!Nivel2.arenaAlcanzada && pos.z < N.zArena - 2) {
    Nivel2.arenaAlcanzada = true;
    mostrarAviso('Has llegado a la arena');
  }

  // aparicion continua de monstruos (cada vez mas seguido segun avanzas)
  if (!Nivel2.arenaAlcanzada && Nivel2.tiempo > N.retrasoInicial) {
    Nivel2.temporizadorSpawn -= dt;
    if (Nivel2.temporizadorSpawn <= 0) {
      const progreso = Math.max(0, Math.min(1, -pos.z / -N.zArena));
      Nivel2.temporizadorSpawn = N.intervaloInicial + (N.intervaloFinal - N.intervaloInicial) * progreso;
      let vivos = 0;
      for (let i = 0; i < Zombis.lista.length; i++) if (Zombis.lista[i].estado !== 'muerto') vivos++;
      if (vivos < N.maxVivos) aparecerMonstruo(escena, pos);
    }
  }

  // limpieza de cadaveres y de monstruos que quedaron muy atras
  for (let i = Zombis.lista.length - 1; i >= 0; i--) {
    const m = Zombis.lista[i];
    if (m.estado === 'muerto') {
      if (m.horaMuerte === undefined) m.horaMuerte = tiempoTotal;
      if (tiempoTotal - m.horaMuerte > 2.5) eliminarMonstruo(escena, i);
    } else if (m.nivel2 && m.grupo.position.z > pos.z + 80) {
      eliminarMonstruo(escena, i);
    }
  }

  // las cajas soltadas desaparecen con el tiempo
  for (let i = cajasMunicion.length - 1; i >= 0; i--) {
    if (cajasMunicion[i].expira && tiempoTotal > cajasMunicion[i].expira) {
      escena.remove(cajasMunicion[i].malla);
      cajasMunicion.splice(i, 1);
    }
  }
}
