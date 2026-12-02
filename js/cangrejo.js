// JEFE DEL NIVEL 2 - Cangrejo gigante
// Reglas de la pelea:
//  - solo recibe dano por detras (zona debil en la espalda); el caparazon de frente y de lado es inmune
//  - gira lento hacia el jugador y camina de lado; carga ataques de pinza con una zona roja en el suelo
//  - si estas en la zona roja cuando golpea, mueres, salvo que haya un pilar entre el cangrejo y tu
//  - tras cada ataque queda expuesto un momento, y cada 3 ataques se agota unos segundos
// El modelo debe estar en models/giant_crab_animation.glb

CFG.CANGREJO = {
  archivo: 'models/giant_crab_animation.glb',
  escala: 5,                       // cangrejo enorme: unos 13 m de ancho y 6 m de alto
  vida: 70,
  dano: { pistola: 1, escopeta: 4 },
  multiAgotado: 1.5,               // dano extra mientras esta agotado
  x: 0, z: -372,
  entradaZ: -312,                  // al cruzar esta z empieza el combate
  radioCuerpo: 4.6,                // para chocar con pilares
  mitadCaja: 4.2,                  // caja de colision que te impide atravesarlo
  zonaDebilZ: -1.0,                // un impacto con z local menor que esto (espalda) hace dano
  limites: { x: 38, zMin: -384, zMax: -322 },
  velocidadLateral: 3.6, velocidadLateralFuria: 5.0,
  giro: 0.5, giroFuria: 0.8,       // rad/s: lento a proposito para que puedas rodearlo
  carga: 1.6, cargaFuria: 1.2, cargaDoble: 1.9,   // segundos de aviso antes del golpe
  recuperacion: 2.4, recuperacionFuria: 1.8,      // expuesto tras atacar
  espera: [1.8, 3.2], esperaFuria: [1.0, 2.0],    // entre ataques
  ataquesParaAgotarse: 3, agotado: 4.5,
  probDobleFuria: 0.3,             // ataque con las dos pinzas (solo los pilares salvan)
  zona: { largo: 75, ancho: 17, margen: 4 },      // zona de peligro frente al cangrejo (coordenadas locales)
  pilares: [[-18, -325], [18, -325], [0, -348], [-34, -348], [34, -348], [-18, -370], [18, -370]],
  puntosCaja: [[-38, -322], [38, -322], [-38, -350], [38, -350], [-38, -378], [38, -378], [-8, -318], [8, -318], [-26, -340], [26, -340]],
  maxCajas: 8, respawnCaja: 12,
  anim: { idle: 'idle', walk: 'walkRight', izq: 'ClawAttackLeft', der: 'clawAttackRight', muerte: 'death' }
};

const Cangrejo = {
  grupo: null, modelo: null, hitbox: null, mixer: null, acciones: {}, animActual: null, materiales: [],
  marcador: null, zona: null, sombras: [], pilares: [], caja: null,
  estado: 'dormido', vida: 0, vidaMax: 0, furia: false, destello: 0,
  t: 0, espera: 0, ataques: 0, tipoAtaque: 'izq', golpeHecho: false, segundoGolpe: false,
  dirLado: 1, tiempoLado: 0, tiempoCaja: 0, avisoTiempo: 0, tiempoTotalVida: 0, victoriaEnviada: false
};

function animCangrejo(nombre, fundido) {
  const sig = Cangrejo.acciones[nombre];
  if (!sig || Cangrejo.animActual === nombre) return sig;
  sig.reset().play();
  if (Cangrejo.animActual && Cangrejo.acciones[Cangrejo.animActual]) {
    Cangrejo.acciones[Cangrejo.animActual].crossFadeTo(sig, fundido === undefined ? 0.25 : fundido, false);
  }
  Cangrejo.animActual = nombre;
  return sig;
}

function segmentoCruzaCaja(ax, az, bx, bz, caja, margen) {
  let t0 = 0, t1 = 1;
  const o = [ax, az], d = [bx - ax, bz - az];
  const mn = [caja.minX - margen, caja.minZ - margen], mx = [caja.maxX + margen, caja.maxZ + margen];
  for (let i = 0; i < 2; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < mn[i] || o[i] > mx[i]) return false;
    } else {
      let ta = (mn[i] - o[i]) / d[i], tb = (mx[i] - o[i]) / d[i];
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) return false;
    }
  }
  return true;
}

// true si hay un pilar entre el cangrejo y el jugador
function cubiertoPorPilar(gx, gz, px, pz) {
  for (let i = 0; i < Cangrejo.pilares.length; i++) {
    if (segmentoCruzaCaja(gx, gz, px, pz, Cangrejo.pilares[i], 0.25)) return true;
  }
  return false;
}

function aLocalCangrejo(px, pz) {
  const gp = Cangrejo.grupo.position;
  const th = Cangrejo.grupo.rotation.y;
  const dx = px - gp.x, dz = pz - gp.z;
  return { x: dx * Math.cos(th) - dz * Math.sin(th), z: dx * Math.sin(th) + dz * Math.cos(th) };
}

function rangoZona(tipo) {
  const Z = CFG.CANGREJO.zona;
  if (tipo === 'izq') return [-Z.margen, Z.ancho];
  if (tipo === 'der') return [-Z.ancho, Z.margen];
  return [-Z.ancho, Z.ancho];
}

function jugadorEnZona(pos, tipo) {
  const l = aLocalCangrejo(pos.x, pos.z);
  const r = rangoZona(tipo);
  return l.z > 0 && l.z < CFG.CANGREJO.zona.largo && l.x > r[0] && l.x < r[1];
}

function crearCangrejo(escena, gltf) {
  const c = CFG.CANGREJO;
  const modelo = gltf.scene;
  convertirMaterialesSeguros(modelo);
  modelo.scale.setScalar(c.escala);
  modelo.traverse(function (obj) {
    if (obj.isMesh) {
      obj.material = obj.material.clone();
      obj.frustumCulled = false;
      Cangrejo.materiales.push(obj.material);
    }
  });

  const grupo = new THREE.Group();
  grupo.rotation.order = 'YXZ';
  grupo.add(modelo);
  grupo.position.set(c.x, 0, c.z);
  escena.add(grupo);

  // caja de impacto del cuerpo (se mira en que parte golpea la bala: solo la espalda hace dano)
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(12, 6.4, 7.4), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.set(0, 3.2, 0);
  hitbox.userData.cangrejo = true;
  grupo.add(hitbox);

  // punto debil brillante en la espalda
  const marcador = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffa020 }));
  marcador.position.set(0, 3.3, -3.55);
  marcador.visible = false;
  grupo.add(marcador);

  // zona roja de peligro (en coordenadas del cangrejo: z hacia adelante)
  const zona = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
  );
  zona.rotation.x = -Math.PI / 2;
  zona.position.y = 0.07;
  zona.renderOrder = 1;
  zona.visible = false;
  grupo.add(zona);

  // pilares: cobertura contra las pinzas y contra las balas
  for (let i = 0; i < c.pilares.length; i++) {
    const p = c.pilares[i];
    agregarCaja(escena, p[0], p[1], 5, 5, 12, 0x3b4f52);
    Cangrejo.pilares.push({ minX: p[0] - 2.5, maxX: p[0] + 2.5, minZ: p[1] - 2.5, maxZ: p[1] + 2.5, x: p[0], z: p[1] });
    // zona segura (sombra) detras de cada pilar mientras se carga un ataque
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
    const sombra = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x3affc8, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
    sombra.frustumCulled = false;
    sombra.renderOrder = 2;
    sombra.visible = false;
    escena.add(sombra);
    Cangrejo.sombras.push(sombra);
  }

  // caja de colision del cuerpo (se actualiza cada frame)
  Cangrejo.caja = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  Escenario.colisiones.push(Cangrejo.caja);

  // animaciones
  const mixer = new THREE.AnimationMixer(modelo);
  function clip(nombre) { return gltf.animations.find(function (a) { return a.name === nombre; }); }
  const clipWalk = clip(c.anim.walk);
  Cangrejo.acciones = {
    idle: mixer.clipAction(clip(c.anim.idle)),
    walkR: mixer.clipAction(clipWalk),
    walkL: mixer.clipAction(clipWalk.clone()),   // misma animacion al reves = camina hacia el otro lado
    izq: mixer.clipAction(clip(c.anim.izq)),
    der: mixer.clipAction(clip(c.anim.der)),
    muerte: mixer.clipAction(clip(c.anim.muerte))
  };
  Cangrejo.acciones.walkL.timeScale = -0.9;
  Cangrejo.acciones.walkR.timeScale = 0.9;
  [Cangrejo.acciones.izq, Cangrejo.acciones.der, Cangrejo.acciones.muerte].forEach(function (a) {
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
  });
  Cangrejo.acciones.idle.play();
  Cangrejo.animActual = 'idle';
  mixer.update(0);

  Cangrejo.grupo = grupo;
  Cangrejo.modelo = modelo;
  Cangrejo.hitbox = hitbox;
  Cangrejo.marcador = marcador;
  Cangrejo.zona = zona;
  Cangrejo.mixer = mixer;
  Cangrejo.vidaMax = c.vida;
  Cangrejo.vida = c.vida;
  actualizarCajaCangrejo();

  // municion inicial en la arena
  for (let i = 0; i < c.puntosCaja.length && i < c.maxCajas; i++) {
    const p = c.puntosCaja[i];
    cajasMunicion.push(crearCajaMunicion(escena, i % 2 === 0 ? 'pistola' : 'escopeta', p[0], p[1]));
  }
}

function actualizarCajaCangrejo() {
  const gp = Cangrejo.grupo.position, m = CFG.CANGREJO.mitadCaja;
  Cangrejo.caja.minX = gp.x - m; Cangrejo.caja.maxX = gp.x + m;
  Cangrejo.caja.minZ = gp.z - m; Cangrejo.caja.maxZ = gp.z + m;
}

function actualizarBarraCangrejo() {
  obtenerEl('jefe-vida').style.width = Math.max(0, Cangrejo.vida / Cangrejo.vidaMax * 100) + '%';
}

// se llama desde main.js cuando una bala impacta la caja del cangrejo
function golpearCangrejo(armaId, punto) {
  const c = CFG.CANGREJO;
  if (Cangrejo.estado === 'dormido' || Cangrejo.estado === 'intro' || Cangrejo.estado === 'muerto') return;

  const local = Cangrejo.grupo.worldToLocal(punto.clone());
  if (local.z >= c.zonaDebilZ) {
    sonidos.tono(900, 0.06, 'triangle');
    if (tiempoTotal - Cangrejo.avisoTiempo > 2.5) {
      Cangrejo.avisoTiempo = tiempoTotal;
      mostrarAviso('Su caparazon es muy duro. Ataca por detras');
    }
    return;
  }

  let dano = c.dano[armaId] || 1;
  if (Cangrejo.estado === 'agotado') dano *= c.multiAgotado;
  Cangrejo.vida -= dano;
  Cangrejo.destello = 0.12;
  sonidos.tono(150, 0.1, 'sawtooth');
  if (!Cangrejo.furia && Cangrejo.vida <= Cangrejo.vidaMax / 2 && Cangrejo.vida > 0) {
    Cangrejo.furia = true;
    mostrarAviso('El cangrejo se enfurece');
    efectoPantalla('rugido', 600);
  }
  actualizarBarraCangrejo();
  if (Cangrejo.vida <= 0) morirCangrejo();
}

function morirCangrejo() {
  Cangrejo.estado = 'muerto';
  Cangrejo.vida = 0;
  Cangrejo.t = 0;
  Cangrejo.zona.visible = false;
  Cangrejo.marcador.visible = false;
  for (let i = 0; i < Cangrejo.sombras.length; i++) Cangrejo.sombras[i].visible = false;
  for (let i = 0; i < Cangrejo.materiales.length; i++) {
    if (Cangrejo.materiales[i].emissive) Cangrejo.materiales[i].emissive.setRGB(0, 0, 0);
  }
  animCangrejo('muerte', 0.2);
  actualizarBarraCangrejo();
  mostrarAviso('Cangrejo gigante derrotado');
  sonidos.tono(60, 0.8, 'sawtooth', 0.25);
  efectoPantalla('rugido', 700);
  setTimeout(function () { obtenerEl('jefe').style.display = 'none'; }, 3000);
}

// dibuja la sombra segura detras de cada pilar que quede dentro de la zona de peligro
function mostrarSombras(tipo) {
  const gp = Cangrejo.grupo.position;
  const largo = CFG.CANGREJO.zona.largo;
  const r = rangoZona(tipo);
  for (let i = 0; i < Cangrejo.pilares.length; i++) {
    const p = Cangrejo.pilares[i], sombra = Cangrejo.sombras[i];
    const l = aLocalCangrejo(p.x, p.z);
    if (!(l.z > 0 && l.z < largo && l.x > r[0] - 2 && l.x < r[1] + 2)) { sombra.visible = false; continue; }
    const dx = p.x - gp.x, dz = p.z - gp.z, Dp = Math.hypot(dx, dz);
    const ux = dx / Dp, uz = dz / Dp, px = -uz, pz = ux;
    const ancho0 = 5 * (Math.abs(ux) + Math.abs(uz));
    const D1 = Dp + 45, ancho1 = ancho0 * D1 / Dp;
    const A0 = [gp.x + ux * Dp + px * ancho0 / 2, gp.z + uz * Dp + pz * ancho0 / 2];
    const B0 = [gp.x + ux * Dp - px * ancho0 / 2, gp.z + uz * Dp - pz * ancho0 / 2];
    const A1 = [gp.x + ux * D1 + px * ancho1 / 2, gp.z + uz * D1 + pz * ancho1 / 2];
    const B1 = [gp.x + ux * D1 - px * ancho1 / 2, gp.z + uz * D1 - pz * ancho1 / 2];
    const pos = sombra.geometry.attributes.position;
    const v = [A0, B0, A1, B0, B1, A1];
    for (let k = 0; k < 6; k++) pos.setXYZ(k, v[k][0], 0.09, v[k][1]);
    pos.needsUpdate = true;
    sombra.visible = true;
  }
}

function ocultarZona() {
  Cangrejo.zona.visible = false;
  for (let i = 0; i < Cangrejo.sombras.length; i++) Cangrejo.sombras[i].visible = false;
}

function iniciarCombateCangrejo(escena) {
  const N = CFG.NIVEL2;
  Cangrejo.estado = 'intro';
  Cangrejo.t = 2.4;
  // se cierra la entrada de la arena y se retiran los monstruos que quedaban
  agregarCaja(escena, 0, N.zArena, N.anchoPasillo * 2, 1, 9, 0x16282d);
  for (let i = Zombis.lista.length - 1; i >= 0; i--) eliminarMonstruo(escena, i);
  Nivel2.arenaAlcanzada = true;

  obtenerEl('jefe-nombre').textContent = 'CANGREJO GIGANTE';
  obtenerEl('jefe').style.display = 'block';
  actualizarBarraCangrejo();
  Cangrejo.marcador.visible = true;
  mostrarAviso('CANGREJO GIGANTE');
  efectoPantalla('rugido', 700);
  sonidos.tono(55, 1.0, 'sawtooth', 0.25);
}

// devuelve null, 'muerte' (te aplastan las pinzas) o 'victoria'
function actualizarCangrejo(dt, pos, escena) {
  const c = CFG.CANGREJO;
  const C = Cangrejo;
  if (!C.grupo) return null;
  C.tiempoTotalVida += dt;
  const gp = C.grupo.position;

  // brillo del punto debil y destello al recibir dano
  if (C.marcador.visible) {
    const pulso = 1 + 0.18 * Math.sin(C.tiempoTotalVida * (C.estado === 'agotado' ? 12 : 5));
    C.marcador.scale.setScalar(pulso * (C.estado === 'agotado' ? 1.4 : 1));
  }
  if (C.destello > 0) {
    C.destello -= dt;
    const f = Math.max(0, C.destello / 0.12);
    for (let i = 0; i < C.materiales.length; i++) if (C.materiales[i].emissive) C.materiales[i].emissive.setRGB(f * 0.8, f * 0.8, f * 0.8);
  }

  if (C.estado === 'dormido') {
    if (pos.z < c.entradaZ) iniciarCombateCangrejo(escena);
    C.mixer.update(dt);
    return null;
  }

  C.mixer.update(dt);

  if (C.estado === 'muerto') {
    C.t += dt;
    if (C.t > 3.2 && !C.victoriaEnviada) { C.victoriaEnviada = true; return 'victoria'; }
    return null;
  }

  // distancia y angulo hacia el jugador
  const dx = pos.x - gp.x, dz = pos.z - gp.z;
  const objetivo = Math.atan2(dx, dz);
  let error = objetivo - C.grupo.rotation.y;
  while (error > Math.PI) error -= Math.PI * 2;
  while (error < -Math.PI) error += Math.PI * 2;

  function girar() {
    const maxGiro = (C.furia ? c.giroFuria : c.giro) * dt;
    C.grupo.rotation.y += Math.max(-maxGiro, Math.min(maxGiro, error));
  }

  if (C.estado === 'intro') {
    C.t -= dt;
    if (C.t <= 0) {
      C.estado = 'acechando';
      C.espera = c.espera[0] + Math.random() * (c.espera[1] - c.espera[0]) + 1.5;
      C.tiempoLado = 0;
      mostrarAviso('Los pilares te protegen de sus pinzas');
    }
    return null;
  }

  if (C.estado === 'acechando') {
    girar();

    // camina de lado: eso, mirando hacia ti, le hace rodearte
    C.tiempoLado -= dt;
    const th = C.grupo.rotation.y;
    const vel = C.furia ? c.velocidadLateralFuria : c.velocidadLateral;
    gp.x += Math.cos(th) * C.dirLado * vel * dt;
    gp.z += -Math.sin(th) * C.dirLado * vel * dt;
    const idx = Escenario.colisiones.indexOf(C.caja);
    if (idx >= 0) Escenario.colisiones.splice(idx, 1);
    resolverColisionCirculo(gp, c.radioCuerpo);
    Escenario.colisiones.push(C.caja);
    const L = c.limites;
    const fuera = Math.abs(gp.x) > L.x || gp.z < L.zMin || gp.z > L.zMax;
    gp.x = Math.max(-L.x, Math.min(L.x, gp.x));
    gp.z = Math.max(L.zMin, Math.min(L.zMax, gp.z));
    if (C.tiempoLado <= 0 || fuera) {
      C.dirLado = -C.dirLado;
      C.tiempoLado = 2.5 + Math.random() * 2;
    }
    animCangrejo(C.dirLado > 0 ? 'walkL' : 'walkR', 0.25);

    // prepara un ataque cuando ya te mira de frente
    C.espera -= dt;
    if (C.espera <= 0 && Math.abs(error) < 0.3) {
      const r = Math.random();
      C.tipoAtaque = (C.furia && r < c.probDobleFuria) ? 'doble' : (r < 0.5 ? 'izq' : 'der');
      C.estado = 'carga';
      C.t = 0;
      C.golpeHecho = false;
      C.segundoGolpe = false;
      const aviso = C.tipoAtaque === 'doble' ? c.cargaDoble : (C.furia ? c.cargaFuria : c.carga);
      C.aviso = aviso;
      // la pinza sube despacio durante el aviso y se mantiene hasta el golpe
      const accion = animCangrejo(C.tipoAtaque === 'der' ? 'der' : 'izq', 0.3);
      if (accion) accion.timeScale = 0.27 / aviso;
      // zona roja y sombras seguras
      const r2 = rangoZona(C.tipoAtaque);
      C.zona.scale.set(r2[1] - r2[0], c.zona.largo, 1);
      C.zona.position.set((r2[0] + r2[1]) / 2, 0.07, c.zona.largo / 2);
      C.zona.material.color.setHex(C.tipoAtaque === 'doble' ? 0xff0a0a : 0xff2a1a);
      C.zona.visible = true;
      mostrarSombras(C.tipoAtaque);
      sonidos.tono(120, 0.4, 'square', 0.12);
      if (C.tipoAtaque === 'doble') mostrarAviso('Ataque doble: escondete detras de un pilar');
    }
    return null;
  }

  if (C.estado === 'carga') {
    C.t += dt;
    const f = Math.min(1, C.t / C.aviso);
    C.zona.material.opacity = 0.2 + 0.25 * f + 0.08 * Math.sin(C.t * 14);
    for (let i = 0; i < C.materiales.length; i++) if (C.materiales[i].emissive && C.destello <= 0) C.materiales[i].emissive.setRGB(0.55 * f, 0.04 * f, 0);
    if (C.t >= C.aviso) {
      C.estado = 'golpe';
      C.t = 0;
      const accion = C.acciones[C.animActual];
      if (accion) accion.timeScale = 1.5;
    }
    return null;
  }

  if (C.estado === 'golpe') {
    C.t += dt;
    C.zona.material.opacity = 0.65;
    // ataque doble: segunda pinza justo despues de la primera
    if (C.tipoAtaque === 'doble' && !C.segundoGolpe && C.t >= 0.4) {
      C.segundoGolpe = true;
      const accion = animCangrejo('der', 0.1);
      if (accion) accion.timeScale = 1.5;
    }
    const momento = C.tipoAtaque === 'doble' ? 0.57 : 0.17;
    if (!C.golpeHecho && C.t >= momento) {
      C.golpeHecho = true;
      sonidos.tono(55, 0.5, 'sawtooth', 0.3);
      efectoPantalla('rugido', 500);
      if (jugadorEnZona(pos, C.tipoAtaque) && !cubiertoPorPilar(gp.x, gp.z, pos.x, pos.z)) return 'muerte';
    }
    if (C.t >= momento + 0.4) {
      ocultarZona();
      for (let i = 0; i < C.materiales.length; i++) if (C.materiales[i].emissive) C.materiales[i].emissive.setRGB(0, 0, 0);
      C.estado = 'recuperando';
      C.t = 0;
      C.ataques++;
      animCangrejo('idle', 0.4);
    }
    return null;
  }

  if (C.estado === 'recuperando') {
    C.t += dt;
    if (C.t >= (C.furia ? c.recuperacionFuria : c.recuperacion)) {
      if (C.ataques >= c.ataquesParaAgotarse) {
        C.estado = 'agotado';
        C.t = 0;
        C.ataques = 0;
        mostrarAviso('Esta agotado. Dispara a su espalda');
      } else {
        C.estado = 'acechando';
        const e = C.furia ? c.esperaFuria : c.espera;
        C.espera = e[0] + Math.random() * (e[1] - e[0]);
        C.tiempoLado = 1;
      }
    }
    return null;
  }

  if (C.estado === 'agotado') {
    C.t += dt;
    if (C.t >= c.agotado) {
      C.estado = 'acechando';
      const e = C.furia ? c.esperaFuria : c.espera;
      C.espera = e[0] + Math.random() * (e[1] - e[0]);
      C.tiempoLado = 1;
    }
    return null;
  }
  return null;
}

// municion que reaparece durante la pelea
function actualizarCajasCangrejo(dt, escena) {
  const c = CFG.CANGREJO;
  Cangrejo.tiempoCaja += dt;
  if (Cangrejo.tiempoCaja < c.respawnCaja || Cangrejo.estado === 'dormido' || Cangrejo.estado === 'muerto') return;
  Cangrejo.tiempoCaja = 0;
  let enArena = 0;
  for (let i = 0; i < cajasMunicion.length; i++) if (cajasMunicion[i].malla.position.z < CFG.NIVEL2.zArena) enArena++;
  if (enArena >= c.maxCajas) return;
  for (let intentos = 0; intentos < 12; intentos++) {
    const p = c.puntosCaja[Math.floor(Math.random() * c.puntosCaja.length)];
    let ocupado = false;
    for (let i = 0; i < cajasMunicion.length; i++) {
      const m = cajasMunicion[i].malla.position;
      if (Math.hypot(m.x - p[0], m.z - p[1]) < 2) { ocupado = true; break; }
    }
    if (ocupado) continue;
    cajasMunicion.push(crearCajaMunicion(escena, Math.random() < 0.55 ? 'escopeta' : 'pistola', p[0], p[1]));
    break;
  }
}
