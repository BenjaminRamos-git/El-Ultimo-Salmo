// logica de los zombies de los zombis
const Zombis = { lista: [], eliminados: 0, plantillas: {} };

function cambiarAnimacionZombi(z, nombre) {
  if (z.animActual === nombre || !z.acciones[nombre]) return;
  const siguiente = z.acciones[nombre];
  siguiente.reset().play();
  if (z.animActual && z.acciones[z.animActual]) {
    z.acciones[z.animActual].crossFadeTo(siguiente, 0.2, false);
  }
  z.animActual = nombre;
}

// los modelos nuevos tienen esqueleto (SkinnedMesh), asi que no se pueden clonar con clone(true)
function clonarModeloZombi(modelo) {
  return THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(modelo) : modelo.clone(true);
}

function frenteEnZNegativoDe(tipo) {
  const conf = CFG.TIPOS_ZOMBI[tipo];
  return conf.frenteEnZNegativo !== undefined ? conf.frenteEnZNegativo : CFG.ZOMBI.frenteEnZNegativo;
}

function buscarClipZombi(animaciones, tipo, rol, regexRespaldo) {
  const conf = CFG.TIPOS_ZOMBI[tipo];
  const nombre = conf.anim && conf.anim[rol];
  let clip = null;
  if (nombre) clip = animaciones.find(function (a) { return a.name === nombre; });
  if (!clip && regexRespaldo) clip = animaciones.find(function (a) { return regexRespaldo.test(a.name); });
  return clip || null;
}

// algunos GLB usan KHR_materials_pbrSpecularGlossiness (ShaderMaterial en r128), que no se clona bien:
// se convierten a MeshStandardMaterial una sola vez en la plantilla. Los materiales estandar no se tocan.
function convertirMaterialesSeguros(modelo) {
  modelo.traverse(function (obj) {
    if (!obj.isMesh || !obj.material || obj.material.isMeshStandardMaterial) return;
    const m = obj.material;
    obj.material = new THREE.MeshStandardMaterial({
      map: m.map || null,
      normalMap: m.normalMap || null,
      color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
      emissive: m.emissiveMap ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveMap: m.emissiveMap || null,
      roughness: 0.85,
      metalness: 0,
      transparent: !!m.transparent,
      opacity: m.opacity !== undefined ? m.opacity : 1,
      side: m.side,
      alphaTest: m.alphaTest || 0
    });
  });
}

function prepararPlantillaZombi(tipo, gltf) {
  const conf = CFG.TIPOS_ZOMBI[tipo];
  const modelo = gltf.scene;
  convertirMaterialesSeguros(modelo);
  modelo.updateMatrixWorld(true);

  // en un modelo con esqueleto la caja de la geometria no sirve (es la de la pose de reposo sin escalar),
  // por eso la altura, el suelo y el centro se toman de la configuracion
  const caja = new THREE.Box3().setFromObject(modelo);
  const centro = caja.getCenter(new THREE.Vector3());
  const sueloY = conf.sueloY !== undefined ? conf.sueloY : caja.min.y;
  const alturaModelo = conf.alturaModelo !== undefined ? conf.alturaModelo : (caja.max.y - sueloY);

  Zombis.plantillas[tipo] = {
    modelo: modelo,
    animaciones: gltf.animations,
    sueloY: sueloY,
    mitadGrosor: conf.mitadGrosor !== undefined ? conf.mitadGrosor : (caja.max.z - caja.min.z) / 2,
    escala: conf.altura / alturaModelo,
    elevacion: conf.elevacion || 0,
    cx: conf.centro ? conf.centro.x : centro.x,
    cz: conf.centro ? conf.centro.z : centro.z
  };
}

function crearZombi(escena, tipo, datos) {
  const conf = CFG.TIPOS_ZOMBI[tipo];
  const tp = Zombis.plantillas[tipo];
  const inst = clonarModeloZombi(tp.modelo);
  inst.scale.setScalar(tp.escala);
  inst.position.set(-tp.cx * tp.escala, -tp.sueloY * tp.escala + tp.elevacion, -tp.cz * tp.escala);

  const materiales = [];
  inst.traverse(function (obj) {
    if (obj.isMesh) {
      obj.material = obj.material.clone();
      obj.frustumCulled = false;
      materiales.push(obj.material);
    }
  });

  const grupo = new THREE.Group();
  grupo.rotation.order = 'YXZ';
  grupo.add(inst);

  // caja de impacto: por defecto la de un zombi, o la que defina el tipo (hitbox: { ancho, alto, largo, y })
  const hb = conf.hitbox || { ancho: 1.3, alto: 2.2, largo: 1.1, y: 1.1 };
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(hb.ancho, hb.alto, hb.largo),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = hb.y;
  grupo.add(hitbox);
  grupo.position.set(datos.x, 0, datos.z);
  escena.add(grupo);

  const mixer = new THREE.AnimationMixer(inst);
  const clipIdle = buscarClipZombi(tp.animaciones, tipo, 'idle', /idle|general/i);
  const clipWalk = buscarClipZombi(tp.animaciones, tipo, 'walk', /walk|run/i);
  const clipSmash = buscarClipZombi(tp.animaciones, tipo, 'smash', /smash|attack/i);

  // si idle y walk usan el mismo clip se clona para tener dos acciones independientes
  const acciones = {
    idle: mixer.clipAction(clipIdle === clipWalk ? clipIdle.clone() : clipIdle),
    walk: mixer.clipAction(clipWalk)
  };
  if (clipSmash) acciones.smash = mixer.clipAction(clipSmash);

  acciones.walk.timeScale = conf.velocidadCaminar;
  acciones.idle.play();
  if (conf.idleCongelado !== undefined) {
    acciones.idle.time = conf.idleCongelado;
    acciones.idle.timeScale = 0;
  } else {
    acciones.idle.time = Math.random() * acciones.idle.getClip().duration;
  }
  mixer.update(0);

  const z = {
    tipo: tipo,
    soloEscopeta: !!conf.soloEscopeta,
    frenteZNeg: frenteEnZNegativoDe(tipo),
    grupo: grupo,
    hitbox: hitbox,
    mixer: mixer,
    acciones: acciones,
    animActual: 'idle',
    estado: 'inactivo',
    vida: conf.vida !== undefined ? conf.vida : CFG.ZOMBI.vida,
    distanciaAtaque: conf.distanciaAtaque !== undefined ? conf.distanciaAtaque : CFG.ZOMBI.distanciaAtaque,
    detectar: datos.detectar,
    velocidad: datos.velocidad,
    materiales: materiales,
    destello: 0,
    tiempoMuerte: 0
  };

  hitbox.userData.zombi = z;
  Zombis.lista.push(z);
  return z;
}

function generarZombisIniciales(escena, gltfs) {
  for (const tipo in gltfs) {
    prepararPlantillaZombi(tipo, gltfs[tipo]);
  }
  for (let i = 0; i < CFG.ZOMBIS_INICIALES.length; i++) {
    const c = CFG.ZOMBIS_INICIALES[i];
    crearZombi(escena, c.tipo || 'normal', c);
  }
}

function generarOleada(escena, puerta, posJugador) {
  let generados = 0;

  function crearGrupo(tipo, cantidad) {
    for (let i = 0; i < cantidad; i++) {
      for (let intentos = 0; intentos < 80; intentos++) {
        const x = -17 + Math.random() * 34;
        const z = puerta.z - 16 - Math.random() * 24;
        const detectar = tipo === 'rapido' ? 28 : 26;

        if (z < -250 || Math.hypot(x - posJugador.x, z - posJugador.z) < detectar + 4) continue;

        let chocaPared = false;
        for (let j = 0; j < Escenario.colisiones.length; j++) {
          const b = Escenario.colisiones[j];
          if (x > b.minX - 1.2 && x < b.maxX + 1.2 && z > b.minZ - 1.2 && z < b.maxZ + 1.2) {
            chocaPared = true;
            break;
          }
        }
        if (chocaPared) continue;

        const vel = tipo === 'rapido' ? 5.0 : 2.8 + Math.random() * 0.8;
        crearZombi(escena, tipo, { x: x, z: z, detectar: detectar, velocidad: vel });
        generados++;
        break;
      }
    }
  }

  crearGrupo('normal', puerta.normal);
  crearGrupo('rapido', puerta.rapido);
  return generados;
}

function danarZombi(z, armaId) {
  if (z.estado === 'muerto') return 'muerto';
  if (z.soloEscopeta && armaId !== 'escopeta') return 'inmune';

  z.vida -= 1;
  z.destello = 0.15;

  if (z.vida <= 0) {
    z.estado = 'muerto';
    Zombis.eliminados++;
    z.mixer.stopAllAction();
    return 'muerto';
  }
  return 'impacto';
}

function actualizarZombis(dt, posJugador) {
  let atrapadoPor = null;

  for (let i = 0; i < Zombis.lista.length; i++) {
    const z = Zombis.lista[i];

    if (z.destello > 0) {
      z.destello -= dt;
      const factor = Math.max(0, z.destello / 0.15);
      for (let m = 0; m < z.materiales.length; m++) {
        if (z.materiales[m].emissive) {
          z.materiales[m].emissive.setRGB(factor, 0, 0);
        }
      }
    }

    if (z.estado === 'muerto') {
      z.tiempoMuerte = Math.min(1, z.tiempoMuerte + dt * 1.5);
      z.grupo.rotation.x = z.tiempoMuerte * Math.PI / 2;
      continue;
    }

    z.mixer.update(dt);
    const gp = z.grupo.position;
    const dx = posJugador.x - gp.x;
    const dz = posJugador.z - gp.z;
    const dist = Math.hypot(dx, dz);

    if (z.estado === 'inactivo' && dist < z.detectar) {
      z.estado = 'persiguiendo';
      cambiarAnimacionZombi(z, 'walk');
    }

    if (z.estado === 'persiguiendo') {
      gp.x += (dx / dist) * z.velocidad * dt;
      gp.z += (dz / dist) * z.velocidad * dt;
      resolverColisionCirculo(gp, 0.6);

      z.grupo.rotation.y = Math.atan2(dx, dz) + (z.frenteZNeg ? Math.PI : 0);
      if (dist < z.distanciaAtaque) {
        atrapadoPor = z;
      }
    }
  }
  return atrapadoPor;
}
