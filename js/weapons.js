// control de armas en primera persona
const Armas = { lista: {}, actualId: 'pistola', raiz: null, retroceso: 0 };
const POSICION_ARMA = new THREE.Vector3(0.3, -0.28, -0.6);
const _EJE_Y = new THREE.Vector3(0, 1, 0);

function ordenarFloat32(arr) {
  return Float32Array.from(arr).sort();
}

function esMallaDeBrazo(texto) {
  const t = texto.toLowerCase();
  return t.includes('arm') || t.includes('hand') || t.includes('glove') || t.includes('sleeve');
}

function calcularMedidasPose(modelo) {
  modelo.updateMatrixWorld(true);
  const xs = [], ys = [], zs = [], gx = [], gy = [], gz = [];
  const v = new THREE.Vector3();
  const sumaTotal = new THREE.Vector3();
  const sumaBrazos = new THREE.Vector3();
  const sumaArma = new THREE.Vector3();
  let nBrazos = 0, nArma = 0;

  modelo.traverse(function (obj) {
    if (!obj.isMesh) return;
    const nombreCompleto = obj.name + ' ' + ((obj.material && obj.material.name) || '');
    const esBrazo = esMallaDeBrazo(nombreCompleto);
    const pos = obj.geometry.attributes.position;

    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i);
      if (obj.isSkinnedMesh && obj.boneTransform) {
        obj.boneTransform(i, v);
      }
      v.applyMatrix4(obj.matrixWorld);
      xs.push(v.x); ys.push(v.y); zs.push(v.z);
      sumaTotal.add(v);

      if (esBrazo) {
        sumaBrazos.add(v);
        nBrazos++;
      } else {
        sumaArma.add(v);
        nArma++;
        gx.push(v.x); gy.push(v.y); gz.push(v.z);
      }
    }
  });

  function rangoPercentil(X, Y, Z) {
    const sx = ordenarFloat32(X);
    const sy = ordenarFloat32(Y);
    const sz = ordenarFloat32(Z);
    const n = sx.length;
    const bajo = Math.floor(n * 0.01);
    const alto = Math.max(bajo, Math.floor(n * 0.99) - 1);
    return {
      min: new THREE.Vector3(sx[bajo], sy[bajo], sz[bajo]),
      max: new THREE.Vector3(sx[alto], sy[alto], sz[alto])
    };
  }

  const todo = rangoPercentil(xs, ys, zs);
  const salida = {
    min: todo.min,
    max: todo.max,
    promedio: sumaTotal.divideScalar(xs.length),
    promedioBrazos: null
  };

  if (nBrazos > 0 && nArma > 0) {
    const g = rangoPercentil(gx, gy, gz);
    salida.promedioBrazos = sumaBrazos.divideScalar(nBrazos);
    salida.promedioArma = sumaArma.divideScalar(nArma);
    salida.tamanoArma = g.max.clone().sub(g.min);
  }
  return salida;
}

function aplicarCalibracion(arma) {
  const c = arma.cal;
  const P = POSICION_ARMA;
  arma.grupo.position.set(P.x + c.x, P.y + c.y, P.z + c.z);
  arma.grupo.rotation.set(c.rotX, c.rotY, 0, 'YXZ');
  arma.grupo.scale.setScalar(c.escala);
}

function crearArma(id, gltf) {
  const conf = CFG.ARMAS[id];
  const arma = {
    id: id,
    cfg: conf,
    balas: conf.balas,
    cd: 0,
    disparando: false,
    actualAnim: null,
    cal: Object.assign({ x: 0, y: 0, z: 0, rotX: 0, rotY: 0, escala: 1 }, conf.cal)
  };

  const modelo = gltf.scene;
  modelo.traverse(function (obj) {
    if (obj.isMesh) obj.frustumCulled = false;
  });

  function buscarAnim(re) {
    return gltf.animations.find(function (a) { return re.test(a.name); });
  }

  const walk = buscarAnim(/walk/i);
  const shot = buscarAnim(/shot/i);
  const idleClip = buscarAnim(/idle/i) || THREE.AnimationUtils.subclip(walk, 'idle', 0, 3, 30);

  arma.mixer = new THREE.AnimationMixer(modelo);
  arma.acciones = {
    idle: arma.mixer.clipAction(idleClip),
    walk: arma.mixer.clipAction(walk),
    shot: arma.mixer.clipAction(shot)
  };

  arma.acciones.shot.setLoop(THREE.LoopOnce, 1);
  arma.acciones.shot.clampWhenFinished = false;
  arma.mixer.addEventListener('finished', function (e) {
    if (e.action === arma.acciones.shot) arma.disparando = false;
  });

  arma.acciones.idle.play();
  arma.actualAnim = 'idle';
  arma.mixer.update(0);

  const st = calcularMedidasPose(modelo);
  const tamano = st.max.clone().sub(st.min);
  const centro = st.min.clone().add(st.max).multiplyScalar(0.5);

  function ejeMasLargo(obj) {
    let mayor = 'x';
    if (obj.y > obj[mayor]) mayor = 'y';
    if (obj.z > obj[mayor]) mayor = 'z';
    return mayor;
  }

  let eje, signo;
  if (st.promedioBrazos) {
    eje = ejeMasLargo(st.tamanoArma);
    signo = (st.promedioArma[eje] - st.promedioBrazos[eje]) >= 0 ? 1 : -1;
  } else {
    eje = ejeMasLargo(tamano);
    signo = (centro[eje] - st.promedio[eje]) >= 0 ? 1 : -1;
  }

  const q = new THREE.Quaternion();
  if (eje === 'x') {
    q.setFromAxisAngle(_EJE_Y, signo > 0 ? Math.PI / 2 : -Math.PI / 2);
  } else if (eje === 'z') {
    q.setFromAxisAngle(_EJE_Y, signo > 0 ? Math.PI : 0);
  } else {
    q.setFromUnitVectors(new THREE.Vector3(0, signo, 0), new THREE.Vector3(0, 0, -1));
  }

  const s = conf.largo / tamano[eje];
  const ajuste = new THREE.Group();
  ajuste.add(modelo);
  ajuste.quaternion.copy(q);
  ajuste.scale.setScalar(s);
  ajuste.position.copy(centro).applyQuaternion(q).multiplyScalar(s).negate();

  arma.grupo = new THREE.Group();
  arma.grupo.add(ajuste);
  aplicarCalibracion(arma);
  return arma;
}

function inicializarArmas(escenaArmas, gltfs) {
  Armas.raiz = new THREE.Group();
  escenaArmas.add(Armas.raiz);
  for (const id in CFG.ARMAS) {
    Armas.lista[id] = crearArma(id, gltfs[id]);
    Armas.raiz.add(Armas.lista[id].grupo);
  }
  seleccionarArma('pistola');
}

function obtenerArmaActual() {
  return Armas.lista[Armas.actualId];
}

function seleccionarArma(id) {
  Armas.actualId = id;
  for (const k in Armas.lista) {
    Armas.lista[k].grupo.visible = (k === id);
  }
  Armas.retroceso = -0.05;
}

function cambiarAnimacionArma(arma, nombre) {
  if (arma.actualAnim === nombre && nombre !== 'shot') return;
  const siguiente = arma.acciones[nombre];
  siguiente.reset();
  siguiente.play();
  if (arma.actualAnim && arma.acciones[arma.actualAnim] !== siguiente) {
    arma.acciones[arma.actualAnim].crossFadeTo(siguiente, 0.1, false);
  }
  arma.actualAnim = nombre;
}

function animarDisparo(arma) {
  arma.disparando = true;
  cambiarAnimacionArma(arma, 'shot');
  Armas.retroceso = 0.06;
}

function actualizarArmas(dt, moviendo, tiempo) {
  for (const k in Armas.lista) {
    Armas.lista[k].cd = Math.max(0, Armas.lista[k].cd - dt);
  }
  const arma = obtenerArmaActual();
  arma.mixer.update(dt);

  if (!arma.disparando) {
    cambiarAnimacionArma(arma, moviendo ? 'walk' : 'idle');
  }

  Armas.retroceso += (0 - Armas.retroceso) * Math.min(1, dt * 8);
  const factor = moviendo ? 1 : 0;
  Armas.raiz.position.set(
    Math.sin(tiempo * 7) * 0.008 * factor,
    Math.abs(Math.cos(tiempo * 7)) * 0.008 * factor,
    Armas.retroceso
  );
}
