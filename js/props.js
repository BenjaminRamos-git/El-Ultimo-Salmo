// Objetos del escenario (autos, barreras, cadaveres y cajas de municion)
const ObjetosEscena = { autos: [], barrera: null, municion: {}, materialesCadaver: new Map() };

function ajustarMetal(raiz) {
  raiz.traverse(function (obj) {
    if (!obj.isMesh) return;
    const lista = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < lista.length; i++) {
      if (lista[i].metalness > 0.3) {
        lista[i].metalness = 0.3;
      }
    }
  });
}

function ajustarModelo(modelo, opciones) {
  const rot = new THREE.Group();
  rot.rotation.y = (opciones.giroGrados || 0) * Math.PI / 180;
  rot.add(modelo);
  rot.updateMatrixWorld(true);

  let min, max;
  if (opciones.limites) {
    min = new THREE.Vector3(opciones.limites.min.x, opciones.limites.min.y, opciones.limites.min.z);
    max = new THREE.Vector3(opciones.limites.max.x, opciones.limites.max.y, opciones.limites.max.z);
  } else {
    const caja = new THREE.Box3().setFromObject(rot);
    min = caja.min;
    max = caja.max;
  }

  const tamano = max.clone().sub(min);
  let medida = Math.max(tamano.x, tamano.z);
  if (opciones.eje === 'z') medida = tamano.z;
  if (opciones.eje === 'x') medida = tamano.x;

  const escala = opciones.largo / medida;
  const ajuste = new THREE.Group();
  ajuste.add(rot);
  ajuste.scale.setScalar(escala);
  ajuste.position.set(
    -(min.x + max.x) / 2 * escala,
    -min.y * escala,
    -(min.z + max.z) / 2 * escala
  );

  const grupo = new THREE.Group();
  grupo.add(ajuste);
  return { grupo: grupo, tamano: tamano.multiplyScalar(escala) };
}

function agregarColisionRotada(x, z, ancho, prof, giro) {
  const cuadrante = Math.round(giro / (Math.PI / 2));
  if (Math.abs(giro - cuadrante * Math.PI / 2) < 0.001) {
    const intercambiar = Math.abs(cuadrante) % 2 === 1;
    const W = intercambiar ? prof : ancho;
    const D = intercambiar ? ancho : prof;
    Escenario.colisiones.push({ minX: x - W / 2, maxX: x + W / 2, minZ: z - D / 2, maxZ: z + D / 2 });
    return;
  }

  const c = Math.cos(giro);
  const s = Math.sin(giro);
  const nu = Math.max(1, Math.round(ancho / 0.4));
  const nv = Math.max(1, Math.round(prof / 0.4));
  const cu = ancho / nu;
  const cv = prof / nv;
  const hx = (Math.abs(c) * cu + Math.abs(s) * cv) / 2;
  const hz = (Math.abs(s) * cu + Math.abs(c) * cv) / 2;

  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const u = -ancho / 2 + cu * (i + 0.5);
      const v = -prof / 2 + cv * (j + 0.5);
      const px = x + c * u + s * v;
      const pz = z - s * u + c * v;
      Escenario.colisiones.push({ minX: px - hx, maxX: px + hx, minZ: pz - hz, maxZ: pz + hz });
    }
  }
}

function agregarBloqueadorDisparo(escena, x, z, ancho, prof, alto, giro) {
  const malla = new THREE.Mesh(
    new THREE.BoxGeometry(ancho, alto, prof),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  malla.position.set(x, alto / 2, z);
  malla.rotation.y = giro;
  escena.add(malla);
  malla.updateMatrixWorld(true);
  Escenario.mallas.push(malla);
}

function colocarObjeto(escena, plantilla, x, z, giro) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = giro;
  g.add(plantilla.grupo.clone(true));
  escena.add(g);
}

function prepararPlantillasAutos(gltf) {
  const conf = CFG.OBJETOS_ESCENA.autos;
  for (let i = 0; i < conf.variantes.length; i++) {
    const v = conf.variantes[i];
    const modelo = gltf.scene.clone(true);
    const otro = modelo.getObjectByName(v.descartar);
    if (otro && otro.parent) otro.parent.remove(otro);
    ajustarMetal(modelo);
    const fit = ajustarModelo(modelo, { giroGrados: v.giroGrados, limites: v.limites, largo: conf.largo, eje: 'z' });
    ObjetosEscena.autos.push({ grupo: fit.grupo, cfg: v });
  }
}

function prepararPlantillaBarrera(gltf) {
  const conf = CFG.OBJETOS_ESCENA.barrera;
  const modelo = gltf.scene.clone(true);
  const piso = modelo.getObjectByName(conf.descartar);
  if (piso && piso.parent) piso.parent.remove(piso);
  ajustarMetal(modelo);
  const fit = ajustarModelo(modelo, { largo: conf.largo, eje: 'z' });
  ObjetosEscena.barrera = { grupo: fit.grupo, tamano: fit.tamano };
}

function colocarAutos(escena) {
  for (let i = 0; i < CFG.AUTOS.length; i++) {
    const a = CFG.AUTOS[i];
    const v = ObjetosEscena.autos[a.v % ObjetosEscena.autos.length];
    const giro = (a.giro || 0) * Math.PI / 180;
    const col = v.cfg.colision;
    colocarObjeto(escena, v, a.x, a.z, giro);
    agregarColisionRotada(a.x, a.z, col.ancho, col.profundidad, giro);
    agregarBloqueadorDisparo(escena, a.x, a.z, col.ancho, col.profundidad, v.cfg.altura, giro);
  }
}

function colocarBarreras(escena) {
  const B = ObjetosEscena.barrera;
  const w = B.tamano.x;
  const d = B.tamano.z;
  const h = B.tamano.y;

  function poner(x, z, grados) {
    const giro = grados * Math.PI / 180;
    colocarObjeto(escena, B, x, z, giro);
    agregarColisionRotada(x, z, w, d, giro);
    agregarBloqueadorDisparo(escena, x, z, w, d, h, giro);
  }

  for (let i = 0; i < CFG.BARRERAS.length; i++) {
    const b = CFG.BARRERAS[i];
    poner(b[0], b[1], b[2]);
  }

  for (let i = 0; i < CFG.CUADRADOS_BARRERAS.length; i++) {
    const q = CFG.CUADRADOS_BARRERAS[i];
    const interno = q.n * d;
    const dist = interno / 2 + w / 2;
    for (let k = 0; k < q.n; k++) {
      const t = -interno / 2 + d * (k + 0.5);
      poner(q.x + t, q.z - dist, 90);
      poner(q.x + t, q.z + dist, 90);
      poner(q.x - dist, q.z + t, 0);
      poner(q.x + dist, q.z + t, 0);
    }
  }
}

function obtenerMaterialCadaver(mat) {
  if (!ObjetosEscena.materialesCadaver.has(mat.uuid)) {
    const clon = mat.clone();
    clon.color.multiplyScalar(0.55);
    ObjetosEscena.materialesCadaver.set(mat.uuid, clon);
  }
  return ObjetosEscena.materialesCadaver.get(mat.uuid);
}

function crearCadaver(escena, c) {
  const plantilla = Zombis.plantillas.normal;
  const inst = clonarModeloZombi(plantilla.modelo);
  inst.scale.setScalar(plantilla.escala);
  inst.position.set(-plantilla.cx * plantilla.escala, -plantilla.sueloY * plantilla.escala, -plantilla.cz * plantilla.escala);

  inst.traverse(function (obj) {
    if (obj.isMesh) {
      obj.material = obtenerMaterialCadaver(obj.material);
      obj.frustumCulled = false;
    }
  });

  const clip = buscarClipZombi(plantilla.animaciones, 'normal', 'walk', /walk/i);
  if (clip) {
    const mixer = new THREE.AnimationMixer(inst);
    const accion = mixer.clipAction(clip);
    accion.play();
    accion.time = Math.random() * clip.duration;
    mixer.update(0.0001);
  }

  const signo = c.boca === 'abajo' ? -1 : 1;
  const altura = CFG.TIPOS_ZOMBI.normal.altura;
  const giro = c.giro * Math.PI / 180;
  const despl = signo * altura / 2;

  const tumbado = new THREE.Group();
  tumbado.rotation.x = signo * Math.PI / 2;
  // los cadaveres se acuestan suponiendo un modelo que mira a -Z; si el modelo mira a +Z se gira antes
  const orientacion = new THREE.Group();
  if (!frenteEnZNegativoDe('normal')) orientacion.rotation.y = Math.PI;
  orientacion.add(inst);
  tumbado.add(orientacion);

  const g = new THREE.Group();
  g.rotation.y = giro;
  g.position.set(c.x - Math.sin(giro) * despl, plantilla.mitadGrosor * plantilla.escala * 0.9, c.z - Math.cos(giro) * despl);
  g.add(tumbado);
  escena.add(g);

  agregarColisionRotada(c.x, c.z, 1.3, altura * 0.9, giro);
  agregarBloqueadorDisparo(escena, c.x, c.z, 1.3, altura * 0.9, 0.8, giro);
}

function prepararPlantillaMunicion(tipo, gltf) {
  const conf = CFG.MODELOS_MUNICION[tipo];
  const modelo = gltf.scene.clone(true);
  const color = new THREE.Color(conf.color);
  const procesados = new Map();

  ajustarMetal(modelo);
  modelo.traverse(function (obj) {
    if (!obj.isMesh) return;
    if (!procesados.has(obj.material.uuid)) {
      const m = obj.material.clone();
      m.emissive = color.clone();
      m.emissiveIntensity = 0.3;
      procesados.set(obj.material.uuid, m);
    }
    obj.material = procesados.get(obj.material.uuid);
  });

  const fit = ajustarModelo(modelo, { largo: conf.tamano, eje: 'longest' });
  ObjetosEscena.municion[tipo] = {
    grupo: fit.grupo,
    altura: fit.tamano.y,
    matAro: new THREE.MeshBasicMaterial({ color: conf.color, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
    matHaz: new THREE.MeshBasicMaterial({ color: conf.color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  };
}

const _aroGeo = new THREE.RingGeometry(0.6, 0.8, 32);
const _hazGeo = new THREE.CylinderGeometry(0.3, 0.3, 2.6, 12, 1, true);

function crearCajaMunicion(escena, tipo, x, z) {
  const T = ObjetosEscena.municion[tipo];
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const giro = new THREE.Group();
  giro.position.y = 0.6;
  const modelo = T.grupo.clone(true);
  modelo.position.y = -T.altura / 2;
  giro.add(modelo);
  g.add(giro);

  const aro = new THREE.Mesh(_aroGeo, T.matAro);
  aro.rotation.x = -Math.PI / 2;
  aro.position.y = 0.03;
  g.add(aro);

  const haz = new THREE.Mesh(_hazGeo, T.matHaz);
  haz.position.y = 1.3;
  g.add(haz);

  escena.add(g);
  return { malla: g, giro: giro, tipo: tipo };
}

function construirObjetos(escena, gltfs) {
  prepararPlantillasAutos(gltfs.autos);
  prepararPlantillaBarrera(gltfs.barrera);
  for (const tipo in gltfs.municion) {
    prepararPlantillaMunicion(tipo, gltfs.municion[tipo]);
  }
  colocarAutos(escena);
  colocarBarreras(escena);
  for (let i = 0; i < CFG.CADAVERES.length; i++) {
    crearCadaver(escena, CFG.CADAVERES[i]);
  }
  const listaCajas = [];
  for (let i = 0; i < CFG.CAJAS_MUNICION.length; i++) {
    const p = CFG.CAJAS_MUNICION[i];
    listaCajas.push(crearCajaMunicion(escena, p.tipo, p.x, p.z));
  }
  return { cajas: listaCajas };
}
