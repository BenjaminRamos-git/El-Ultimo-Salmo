// jefe final: sala al final del laberinto, barra de vida, persecucion, golpe e invocacion de zombis
const Jefe = {
  grupo: null, hitbox: null, mixer: null, acciones: {}, animActual: null, materiales: [],
  estado: 'dormido', vida: 0, vidaMax: 0, furia: false, destello: 0, tiempoMuerte: 0,
  temporizador: 0, tiempoSumon: 0, tiempoEnfriamiento: 0, golpeDado: false, escala: 1
};

function cambiarAnimacionJefe(nombre, fundido) {
  const sig = Jefe.acciones[nombre];
  if (!sig || Jefe.animActual === nombre) return;
  sig.reset().play();
  if (Jefe.animActual && Jefe.acciones[Jefe.animActual]) {
    Jefe.acciones[Jefe.animActual].crossFadeTo(sig, fundido || 0.25, false);
  }
  Jefe.animActual = nombre;
}

function crearJefe(escena, gltf) {
  const c = CFG.JEFE;

  // los clips de caminar, correr, golpear y rugir traen desplazamiento en el hueso raiz (eje Y local).
  // Se deja fijo para que el jefe no se deslice hacia adelante y vuelva de golpe en cada ciclo.
  const aplanar = [c.anim.walk, c.anim.run, c.anim.ataque, c.anim.rugido];
  gltf.animations.forEach(function (clip) {
    if (aplanar.indexOf(clip.name) === -1) return;
    clip.tracks.forEach(function (tr) {
      if (/Bip01_01\.position$/.test(tr.name)) {
        for (let i = 1; i < tr.values.length; i += 3) tr.values[i] = tr.values[1];
      }
    });
  });

  const modelo = gltf.scene;
  Jefe.escala = c.altura / c.alturaModelo;
  modelo.scale.setScalar(Jefe.escala);
  modelo.traverse(function (obj) {
    if (obj.isMesh) {
      obj.material = obj.material.clone();
      obj.frustumCulled = false;
      Jefe.materiales.push(obj.material);
    }
  });

  const grupo = new THREE.Group();
  grupo.rotation.order = 'YXZ';
  grupo.add(modelo);

  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 4, 2.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 2;
  hitbox.userData.jefe = true;
  grupo.add(hitbox);
  grupo.position.set(c.x, 0, c.z);
  grupo.rotation.y = 0;
  escena.add(grupo);

  const mixer = new THREE.AnimationMixer(modelo);
  function accion(nombre) {
    const clip = gltf.animations.find(function (a) { return a.name === nombre; });
    return clip ? mixer.clipAction(clip) : null;
  }
  Jefe.acciones = {
    idle: accion(c.anim.idle), walk: accion(c.anim.walk), run: accion(c.anim.run),
    ataque: accion(c.anim.ataque), rugido: accion(c.anim.rugido)
  };
  [Jefe.acciones.ataque, Jefe.acciones.rugido].forEach(function (a) {
    if (a) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  });
  if (Jefe.acciones.run) Jefe.acciones.run.timeScale = 1.1;

  Jefe.acciones.idle.play();
  Jefe.animActual = 'idle';
  mixer.update(0);

  Jefe.grupo = grupo;
  Jefe.hitbox = hitbox;
  Jefe.mixer = mixer;
  Jefe.vidaMax = c.vida;
  Jefe.vida = c.vida;
}

function mirarAlJugador(pos, dx, dz) {
  Jefe.grupo.rotation.y = Math.atan2(dx, dz);
}

function actualizarBarraJefe() {
  obtenerEl('jefe-vida').style.width = Math.max(0, Jefe.vida / Jefe.vidaMax * 100) + '%';
}

function invocarZombis(escena, posJugador) {
  const c = CFG.JEFE;
  const invocadosVivos = Zombis.lista.filter(function (z) { return z.invocado && z.estado !== 'muerto'; }).length;
  const cantidad = Math.min(c.cantidadSumon, c.maxInvocados - invocadosVivos);
  for (let i = 0; i < cantidad; i++) {
    for (let intentos = 0; intentos < 60; intentos++) {
      const x = -17 + Math.random() * 34;
      const z = -340 - Math.random() * 44;
      if (Math.hypot(x - posJugador.x, z - posJugador.z) < 9) continue;
      let choca = false;
      for (let j = 0; j < Escenario.colisiones.length; j++) {
        const b = Escenario.colisiones[j];
        if (x > b.minX - 1.2 && x < b.maxX + 1.2 && z > b.minZ - 1.2 && z < b.maxZ + 1.2) { choca = true; break; }
      }
      if (choca) continue;
      const zb = crearZombi(escena, 'normal', { x: x, z: z, detectar: 200, velocidad: 2.8 + Math.random() * 0.8 });
      zb.invocado = true;
      zb.estado = 'persiguiendo';
      cambiarAnimacionZombi(zb, 'walk');
      break;
    }
  }
  if (cantidad > 0) mostrarAviso('El jefe invoca refuerzos');
}

function danarJefe(armaId) {
  if (Jefe.estado === 'dormido' || Jefe.estado === 'muerto') return;
  const dano = CFG.JEFE.dano[armaId] || 1;
  Jefe.vida -= dano;
  Jefe.destello = 0.15;
  if (!Jefe.furia && Jefe.vida <= Jefe.vidaMax / 2 && Jefe.vida > 0) {
    Jefe.furia = true;
    mostrarAviso('El jefe se enfurece');
  }
  actualizarBarraJefe();
  if (Jefe.vida <= 0) matarJefe();
}

function matarJefe() {
  Jefe.estado = 'muerto';
  Jefe.vida = 0;
  Jefe.mixer.stopAllAction();
  actualizarBarraJefe();
  // los zombis invocados mueren con el jefe
  Zombis.lista.forEach(function (z) {
    if (z.invocado) { while (z.estado !== 'muerto') danarZombi(z, 'escopeta'); }
  });
  activarExtraccion();
  obtenerEl('crt').classList.remove('jefe');
  mostrarAviso('Jefe derrotado. La zona de extraccion esta activa');
  sonidos.tono(90, 0.6, 'sawtooth', 0.2);
  setTimeout(function () { obtenerEl('jefe').style.display = 'none'; }, 3500);
}

// devuelve true si el jefe golpea al jugador
function actualizarJefe(dt, posJugador, escena) {
  const c = CFG.JEFE;
  if (!Jefe.grupo) return false;

  if (Jefe.destello > 0) {
    Jefe.destello -= dt;
    const f = Math.max(0, Jefe.destello / 0.15);
    for (let i = 0; i < Jefe.materiales.length; i++) {
      if (Jefe.materiales[i].emissive) Jefe.materiales[i].emissive.setRGB(f, 0, 0);
    }
  }

  const gp = Jefe.grupo.position;
  const dx = posJugador.x - gp.x;
  const dz = posJugador.z - gp.z;
  const dist = Math.hypot(dx, dz);

  if (Jefe.estado === 'dormido') {
    if (posJugador.z < c.entradaZ) {
      Jefe.estado = 'rugido';
      Jefe.temporizador = 1.7;
      Jefe.tiempoSumon = c.primerSumon;
      cerrarPuertaJefe(escena);
      obtenerEl('jefe').style.display = 'block';
      actualizarBarraJefe();
      cambiarAnimacionJefe('rugido', 0.2);
      mostrarAviso('ZOMBI JEFE');
      obtenerEl('crt').classList.add('jefe');
      efectoPantalla('rugido', 600);
      sonidos.tono(70, 0.9, 'sawtooth', 0.22);
    }
    Jefe.mixer.update(dt);
    return false;
  }

  if (Jefe.estado === 'muerto') {
    Jefe.tiempoMuerte = Math.min(1, Jefe.tiempoMuerte + dt * 0.8);
    Jefe.grupo.rotation.x = -Jefe.tiempoMuerte * Math.PI / 2;
    Jefe.grupo.position.y = Jefe.tiempoMuerte * 0.45 * Jefe.escala;
    return false;
  }

  Jefe.mixer.update(dt);
  mirarAlJugador(posJugador, dx, dz);
  Jefe.tiempoEnfriamiento -= dt;

  if (Jefe.estado === 'rugido' || Jefe.estado === 'invocando') {
    Jefe.temporizador -= dt;
    if (Jefe.estado === 'invocando' && !Jefe.sumonHecho && Jefe.temporizador < 1.1) {
      Jefe.sumonHecho = true;
      invocarZombis(escena, posJugador);
    }
    if (Jefe.temporizador <= 0) {
      Jefe.estado = 'persiguiendo';
      cambiarAnimacionJefe(Jefe.furia ? 'run' : 'walk', 0.3);
    }
    return false;
  }

  if (Jefe.estado === 'persiguiendo') {
    const vel = Jefe.furia ? c.velocidadFuria : c.velocidad;
    if (dist > 0.01) {
      gp.x += (dx / dist) * vel * dt;
      gp.z += (dz / dist) * vel * dt;
      resolverColisionCirculo(gp, 1.3);
    }
    cambiarAnimacionJefe(Jefe.furia ? 'run' : 'walk', 0.3);

    Jefe.tiempoSumon -= dt;
    if (Jefe.tiempoSumon <= 0) {
      Jefe.tiempoSumon = Jefe.furia ? c.tiempoSumon * 0.7 : c.tiempoSumon;
      Jefe.estado = 'invocando';
      Jefe.temporizador = 1.6;
      Jefe.sumonHecho = false;
      cambiarAnimacionJefe('rugido', 0.2);
      sonidos.tono(80, 0.7, 'sawtooth', 0.2);
      efectoPantalla('rugido', 600);
      return false;
    }

    if (dist < c.alcanceAtaque && Jefe.tiempoEnfriamiento <= 0) {
      Jefe.estado = 'atacando';
      Jefe.temporizador = 0;
      Jefe.golpeDado = false;
      cambiarAnimacionJefe('ataque', 0.1);
    }
    return false;
  }

  if (Jefe.estado === 'atacando') {
    Jefe.temporizador += dt;
    if (!Jefe.golpeDado && Jefe.temporizador >= c.tiempoGolpe) {
      Jefe.golpeDado = true;
      if (dist < c.alcanceGolpe) return true;
    }
    if (Jefe.temporizador >= 1.1) {
      Jefe.estado = 'persiguiendo';
      Jefe.tiempoEnfriamiento = 0.7;
      cambiarAnimacionJefe(Jefe.furia ? 'run' : 'walk', 0.25);
    }
  }
  return false;
}
