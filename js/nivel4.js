// NIVEL 4 - Jefe final: la iglesia del principe demonio
// Se abre con index.html?nivel=4  (atajo para probar: index.html?nivel=4&t=100  empieza en el segundo 100)
// Todo el nivel esta guiado por UN reloj (Nivel4.t, en segundos). Los tiempos de abajo se ajustan a la cancion.
// El modelo debe estar en models/blood_demon_prince.glb (clips: stand, attack01, skill01, skill02, stun, die)
//
// VIDA DEL JEFE (calculo): pistola = 1 de dano a 4 disparos/s, escopeta = 4 de dano a 1,1 disparos/s -> maximo ~4,4 de dano/s.
//   - Aturdimiento de 7 s  -> como mucho ~31 de dano por aturdimiento.
//   - Jugando perfecto (7 orbes x 10 disparos = 70 disparos = ~18 s + 7 s aturdido + 2 s de invocacion) caben ~6 aturdimientos
//     entre 1:42 y 4:23 -> ~185 de dano maximo antes del final. Con vida 200 NO se puede matar antes del ataque final.
//   - Fase final (4:29 -> 5:05 = 36 s): hasta ~158 de dano. Jugando bien (~3-4 aturdimientos, 80% punteria) se llega con
//     ~125 de vida restante y se alcanza a matarlo justo. Jugando mal, no.
//   Para hacerlo mas facil o dificil cambia solo jefe.vida (o stun).

CFG.NIVEL4 = {
  jefe: {
    archivo: 'models/blood_demon_prince.glb',
    altura: 20,               // metros
    giroModelo: 0,            // si el jefe mira de lado o de espaldas: 1.5708, 3.1416 o -1.5708
    vida: 180,
    dano: { pistola: 1, escopeta: 4 },
    giroVel: 0.8,             // rad/s con que gira hacia ti
    anim: { reposo: 'stand', destello: 'skill01', invocar: 'skill02', aturdido: 'stun', golpe: 'attack01', muerte: 'die' }
  },
  musica: 'audio/jefe_final.mp3',   // opcional: si el archivo no existe el nivel funciona igual, sin musica
  // linea de tiempo en segundos desde que empieza el nivel
  t: {
    destelloCada: 6.7,        // el jefe lanza un destello mortal cada 7 s (7, 14, 21...)
    aviso: 2.0,             // segundos de aviso antes de cada destello
    ciego1: 101,            // 1:40 pantalla en negro
    gracia: 103,            // 1:42 destello blanco + GRACIA DIVINA (armas dañan orbes, municion infinita)
    ciego2: 263,            // 4:23 pantalla en negro
    final: 269,             // 4:29 destello rojo, el jefe carga su ataque final (vulnerable)
    ataqueFinal: 310,       // 5:05 ataque final: mueres si el jefe sigue vivo
    fade: 20                // al matarlo, fundido a negro de 20 s
  },
  stun: 7,                  // segundos que queda aturdido (y vulnerable) al destruir todos los orbes
  orbes: {
    tamano: 3.6,             // tamaño visual aproximado de los orbes generados con geometría de Three.js
    cantidad: 7, vida: 5
  },
  demonios: {
    archivo: 'models/spiderthing_take_3.glb',
    altura: 2.6,            // metros (alto del cuerpo; con las patas abiertas mide unos 8 m de ancho)
    giroModelo: 0,          // si camina de lado o de espaldas: 1.5708, 3.1416 o -1.5708
    // el modelo trae 2 clips: si caminar/atacar salen al reves, intercambia estos nombres
    anim: { caminar: 'Armature|Armature|ArmatureAction', ataque: 'Armature|Armature|subjectAction' },
    distAtaque: 7,          // a esta distancia cambia al clip de ataque
    distCaptura: 2.2,       // te atrapa y pierdes
    cada: 5, cantidad: 1, velocidad: 3.6, vida: 3, max: 8
  },
  duracionCaja: 30,
  arena: { ancho: 140, largo: 180, alto: 32, radioFoso: 15, profundidadFoso: 8, radioPilar: 0.9,
           // anillos de pilares alrededor del foso: n pilares a radio r (o = desfase)
           anillos: [{ n: 10, r: 24, o: 0 }, { n: 14, r: 40, o: 0.5 }, { n: 18, r: 56, o: 0 }] }
};

const Nivel4 = {
  iniciado: false, t: 0, fase: null, infinita: false, motivo: '',
  boss: null, pilares: [], orbes: [], demonios: [],
  proxDestello: 7, telegrafiado: false, proxDemonio: 20, spawnOrbesEn: null,
  orbesDestruidos: 0, demoniosMuertos: 0, tMuerte: 0,
  plantDemonio: null,
  audio: null, luzFoso: null, brillo: null, luzCarga: null, texBrillo: null,
  fx: { velo: null, destello: null, texto: null, alerta: null, a: 0, dur: 1, textoT: 0 }
};

function clamp4(x) { return Math.max(0, Math.min(1, x)); }

// ---------- texturas ----------
function lienzo4(w, h, dibujar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

function texturaSuelo4() {
  const t = lienzo4(256, 256, function (ctx, w, h) {
    ctx.fillStyle = '#17131a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#221c26'; ctx.fillRect(0, 0, 128, 128); ctx.fillRect(128, 128, 128, 128);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    ctx.strokeStyle = '#08060a'; ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 128, 128); ctx.strokeRect(128, 0, 128, 128);
    ctx.strokeRect(0, 128, 128, 128); ctx.strokeRect(128, 128, 128, 128);
  });
  t.repeat.set(1 / 8, 1 / 8);   // la geometria usa metros como UV: 1 textura cada 8 m
  try { t.anisotropy = renderizador.capabilities.getMaxAnisotropy(); } catch (e) {}
  return t;
}

function texturaBrillo4() {
  return lienzo4(128, 128, function (ctx, w, h) {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

// ---------- escenario ----------
function construirEscenarioNivel4(escena) {
  const A = CFG.NIVEL4.arena;
  const W = A.ancho, L = A.largo, H = A.alto;

  escena.background = new THREE.Color(0x070306);
  escena.fog = new THREE.FogExp2(0x070306, 0.009);
  luna.color.setHex(0x6a3a4a);
  luna.intensity = 0.25;
  escena.children.forEach(function (o) { if (o.isHemisphereLight) o.intensity = 0.28; });
  Nivel4.texBrillo = texturaBrillo4();

  // suelo con un agujero circular en el centro
  const forma = new THREE.Shape();
  forma.moveTo(-W / 2, -L / 2); forma.lineTo(W / 2, -L / 2); forma.lineTo(W / 2, L / 2); forma.lineTo(-W / 2, L / 2); forma.closePath();
  const hoyo = new THREE.Path();
  hoyo.absarc(0, 0, A.radioFoso, 0, Math.PI * 2, true);
  forma.holes.push(hoyo);
  const suelo = new THREE.Mesh(new THREE.ShapeGeometry(forma, 48), new THREE.MeshStandardMaterial({ map: texturaSuelo4(), roughness: 0.9 }));
  suelo.rotation.x = -Math.PI / 2;
  escena.add(suelo);

  // el foso: pared, fondo rojo, borde y luz
  const paredFoso = new THREE.Mesh(
    new THREE.CylinderGeometry(A.radioFoso, A.radioFoso, A.profundidadFoso, 48, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1a0a0c, roughness: 1, side: THREE.BackSide }));
  paredFoso.position.y = -A.profundidadFoso / 2;
  escena.add(paredFoso);
  const fondo = new THREE.Mesh(new THREE.CircleGeometry(A.radioFoso, 48), new THREE.MeshBasicMaterial({ color: 0x6a0808 }));
  fondo.rotation.x = -Math.PI / 2;
  fondo.position.y = -A.profundidadFoso + 0.05;
  escena.add(fondo);
  const borde = new THREE.Mesh(new THREE.TorusGeometry(A.radioFoso + 0.3, 0.35, 8, 64), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
  borde.rotation.x = Math.PI / 2;
  borde.position.y = 0.2;
  escena.add(borde);
  const resplandor = new THREE.Sprite(new THREE.SpriteMaterial({ map: Nivel4.texBrillo, color: 0xff2a1a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  resplandor.scale.set(46, 46, 1);
  resplandor.position.set(0, -A.profundidadFoso + 2, 0);
  escena.add(resplandor);
  Nivel4.luzFoso = new THREE.PointLight(0xff2a18, 3, 95);
  Nivel4.luzFoso.position.set(0, -2, 0);
  escena.add(Nivel4.luzFoso);

  // muros, columnas y ventanales rojos
  const matMuro = new THREE.MeshStandardMaterial({ color: 0x2a2428, roughness: 1 });
  const matCol = new THREE.MeshStandardMaterial({ color: 0x3a3238, roughness: 1 });
  function caja(x, y, z, sx, sy, sz, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    escena.add(m);
    return m;
  }
  caja(-W / 2 - 1, H / 2, 0, 2, H, L + 4, matMuro);
  caja(W / 2 + 1, H / 2, 0, 2, H, L + 4, matMuro);
  caja(0, H / 2, -L / 2 - 1, W + 4, H, 2, matMuro);
  caja(0, H / 2, L / 2 + 1, W + 4, H, 2, matMuro);

  const matVentana = new THREE.MeshBasicMaterial({ color: 0x8a1010, side: THREE.DoubleSide });
  for (let lado = -1; lado <= 1; lado += 2) {
    for (let z = -L / 2 + 9; z <= L / 2 - 9; z += 18) {
      caja(lado * (W / 2 - 1.5), H / 2, z - 9, 3, H, 3, matCol);
      const v = new THREE.Mesh(new THREE.PlaneGeometry(5, 15), matVentana);
      v.position.set(lado * (W / 2 - 0.05), 17, z);
      v.rotation.y = -lado * Math.PI / 2;
      escena.add(v);
    }
    caja(lado * (W / 2 - 1.5), H / 2, L / 2 - 0.0, 3, H, 3, matCol);
  }

  // pared del fondo: rosetón; pared de entrada: portón oscuro
  const roseton = new THREE.Mesh(new THREE.CircleGeometry(10, 32), new THREE.MeshBasicMaterial({ color: 0xcc1a1a }));
  roseton.position.set(0, 22, -L / 2 + 0.05);
  escena.add(roseton);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(10.4, 0.6, 6, 32), new THREE.MeshStandardMaterial({ color: 0x1a171b }));
  aro.position.set(0, 22, -L / 2 + 0.2);
  escena.add(aro);
  const porton = new THREE.Mesh(new THREE.PlaneGeometry(14, 22), new THREE.MeshBasicMaterial({ color: 0x030102 }));
  porton.position.set(0, 11, L / 2 - 0.05);
  porton.rotation.y = Math.PI;
  escena.add(porton);

  // boveda gótica: medio cilindro achatado, costillas y frontones
  const matBoveda = new THREE.MeshStandardMaterial({ color: 0x1c181d, roughness: 1, side: THREE.DoubleSide });
  const boveda = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, L, 32, 1, true, Math.PI / 2, Math.PI), matBoveda);
  boveda.rotation.x = Math.PI / 2;
  boveda.scale.z = 0.55;
  boveda.position.y = H;
  escena.add(boveda);
  for (let z = -L / 2; z <= L / 2 + 0.1; z += 20) {
    const costilla = new THREE.Mesh(new THREE.TorusGeometry(W / 2, 0.8, 6, 40, Math.PI), matCol);
    costilla.scale.y = 0.55;
    costilla.position.set(0, H, z);
    escena.add(costilla);
  }
  for (let lado = -1; lado <= 1; lado += 2) {
    const fronton = new THREE.Mesh(new THREE.CircleGeometry(W / 2, 32, 0, Math.PI), matMuro);
    fronton.material.side = THREE.DoubleSide;
    fronton.scale.y = 0.55;
    fronton.position.set(0, H, lado * (L / 2));
    escena.add(fronton);
  }

  // pilares delgados alrededor del foso (frenan las balas y los destellos)
  const matPilar = new THREE.MeshStandardMaterial({ color: 0x4a4048, roughness: 0.9 });
  const R = A.radioPilar;
  const geoPilar = new THREE.CylinderGeometry(R, R * 1.1, H, 12);
  const geoBase = new THREE.BoxGeometry(R * 3, 1.2, R * 3);
  A.anillos.forEach(function (an) {
    for (let i = 0; i < an.n; i++) {
      const ang = (i + an.o) * Math.PI * 2 / an.n;
      const x = an.r * Math.sin(ang), z = an.r * Math.cos(ang);
      const p = new THREE.Mesh(geoPilar, matPilar);
      p.position.set(x, H / 2, z);
      escena.add(p);
      p.updateMatrixWorld(true);
      if (typeof Escenario !== 'undefined' && Escenario.mallas) Escenario.mallas.push(p);
      const b1 = new THREE.Mesh(geoBase, matCol); b1.position.set(x, 0.6, z); escena.add(b1);
      const b2 = new THREE.Mesh(geoBase, matCol); b2.position.set(x, H - 0.6, z); escena.add(b2);
      Nivel4.pilares.push({ x: x, z: z });
    }
  });
}

// colisiones propias del nivel: pilares, foso y muros (se llama desde main.js tras el movimiento)
function resolverColisionesNivel4(p, radio) {
  const A = CFG.NIVEL4.arena;
  for (let i = 0; i < Nivel4.pilares.length; i++) {
    const pl = Nivel4.pilares[i];
    const dx = p.x - pl.x, dz = p.z - pl.z;
    const d = Math.hypot(dx, dz), m = A.radioPilar + radio;
    if (d < m && d > 1e-4) { p.x = pl.x + dx / d * m; p.z = pl.z + dz / d * m; }
  }
  const dc = Math.hypot(p.x, p.z), mf = A.radioFoso + radio + 0.2;
  if (dc < mf) {
    if (dc < 1e-4) p.x = mf;
    else { p.x = p.x / dc * mf; p.z = p.z / dc * mf; }
  }
  const lx = A.ancho / 2 - radio - 1.5, lz = A.largo / 2 - radio - 1.5;
  p.x = Math.max(-lx, Math.min(lx, p.x));
  p.z = Math.max(-lz, Math.min(lz, p.z));
}

// el destello sale del jefe (centro del foso): estas a salvo si un pilar queda entre ambos
function estaCubierto(pos) {
  const r = CFG.NIVEL4.arena.radioPilar + 0.1;
  const sx = pos.x, sz = pos.z, ll = sx * sx + sz * sz;
  if (ll < 1e-6) return false;
  for (let i = 0; i < Nivel4.pilares.length; i++) {
    const pl = Nivel4.pilares[i];
    const t = Math.max(0, Math.min(1, (pl.x * sx + pl.z * sz) / ll));
    if (Math.hypot(pl.x - t * sx, pl.z - t * sz) <= r) return true;
  }
  return false;
}

// ---------- pantalla: velo negro, destellos, texto y aviso ----------
function crearFx4() {
  const F = Nivel4.fx;
  function capa(z, css) {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;opacity:0;z-index:' + z + ';' + (css || '');
    document.body.appendChild(d);
    return d;
  }
  F.velo = capa(5, 'background:#000;');
  F.destello = capa(6, 'background:#fff;');
  F.texto = capa(7, "display:flex;align-items:center;justify-content:center;font-family:'Cinzel',serif;font-weight:900;font-size:min(9vw,96px);letter-spacing:.18em;color:#fff;text-shadow:0 0 24px #fff,0 0 60px #ffd9a0;");
  F.alerta = capa(7, "display:flex;align-items:flex-start;justify-content:center;padding-top:16vh;font-family:'Cinzel',serif;font-weight:700;font-size:min(4vw,34px);letter-spacing:.12em;color:#ff3a2a;text-shadow:0 0 12px #000;");
}

function destello4(color, dur) {
  const F = Nivel4.fx;
  F.destello.style.background = color;
  F.a = 1;
  F.dur = dur;
}

function actualizarFx4(dt) {
  const F = Nivel4.fx;
  if (!F.destello) return;
  F.a = Math.max(0, F.a - dt / F.dur);
  F.destello.style.opacity = Math.pow(F.a, 1.5);
  F.textoT = Math.max(0, F.textoT - dt);
  F.texto.style.opacity = clamp4(F.textoT);
}

function alerta4(texto, color) {
  const F = Nivel4.fx;
  F.alerta.textContent = texto || '';
  F.alerta.style.color = color || '#ff3a2a';
  F.alerta.style.opacity = texto ? 1 : 0;
}

// al terminar el nivel (victoria o derrota) se limpian los velos para no tapar el menu
function cerrarNivel4(victoria) {
  const F = Nivel4.fx;
  if (F.velo) F.velo.style.opacity = 0;
  if (F.alerta) F.alerta.style.opacity = 0;
  if (F.texto) F.texto.style.opacity = 0;
  if (victoria && F.destello) F.destello.style.opacity = 0;
  pausarMusicaNivel4();
}

function pausarMusicaNivel4() {
  if (Nivel4.audio && !Nivel4.audio.paused) Nivel4.audio.pause();
}

// ---------- el jefe ----------
function prepararJefe4(escena, gltf) {
  const C = CFG.NIVEL4.jefe;
  const modelo = gltf.scene;
  if (typeof convertirMaterialesSeguros === 'function') convertirMaterialesSeguros(modelo);

  const clips = {};
  gltf.animations.forEach(function (c) { clips[c.name] = c; });
  const mixer = new THREE.AnimationMixer(modelo);
  const acciones = {};
  for (const k in C.anim) {
    const clip = clips[C.anim[k]];
    if (clip) acciones[C.anim[k]] = mixer.clipAction(clip);
    else console.warn('[nivel4] no existe el clip', C.anim[k]);
  }
  const reposo = acciones[C.anim.reposo] || Object.values(acciones)[0];
  reposo.play();
  mixer.update(0);
  modelo.updateMatrixWorld(true);

  // medir el modelo animado (la caja de la geometria no sirve con esqueleto)
  const caja = new THREE.Box3();
  const v = new THREE.Vector3();
  let medido = false;
  modelo.traverse(function (o) {
    if (o.isSkinnedMesh && o.boneTransform) {
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { o.boneTransform(i, v); v.applyMatrix4(o.matrixWorld); caja.expandByPoint(v); }
      medido = true;
    }
  });
  if (!medido || caja.isEmpty() || !isFinite(caja.max.y - caja.min.y) || caja.max.y - caja.min.y < 1e-4) {
    console.warn('[nivel4] no se pudo medir el esqueleto, se usa la caja simple');
    caja.setFromObject(modelo);
  }

  // hacia donde mira: de la cola a la cabeza
  let frente = 0, cabeza = null, cola = null;
  modelo.traverse(function (o) {
    if (!o.isBone) return;
    if (!cabeza && /head/i.test(o.name) && !/nub/i.test(o.name)) cabeza = o;
    if (!cola && /tail/i.test(o.name) && !/nub/i.test(o.name)) cola = o;
  });
  if (cabeza && cola) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    cabeza.getWorldPosition(a); cola.getWorldPosition(b);
    if (Math.hypot(a.x - b.x, a.z - b.z) > 1e-3) frente = Math.atan2(a.x - b.x, a.z - b.z);
  }
  frente += C.giroModelo;

  const escala = C.altura / (caja.max.y - caja.min.y);
  const centro = caja.getCenter(new THREE.Vector3());
  const desp = new THREE.Vector3(centro.x, 0, centro.z).multiplyScalar(escala).applyAxisAngle(new THREE.Vector3(0, 1, 0), -frente);
  modelo.scale.setScalar(escala);
  modelo.rotation.y = -frente;
  modelo.position.set(-desp.x, -caja.min.y * escala, -desp.z);

  const materiales = [];
  modelo.traverse(function (o) {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const lista = Array.isArray(o.material) ? o.material : [o.material];
    lista.forEach(function (m) {
      if (m.emissive) m.userData.e0 = m.emissive.clone();
      materiales.push(m);
    });
  });

  const grupo = new THREE.Group();
  grupo.add(modelo);
  grupo.position.set(0, -CFG.NIVEL4.arena.profundidadFoso, 0);
  escena.add(grupo);

  // caja de impacto del cuerpo (no gira: el jefe es casi simetrico)
  const hb = new THREE.Mesh(new THREE.BoxGeometry(13, 22, 11), new THREE.MeshBasicMaterial({ visible: false }));
  hb.position.y = 11;
  hb.userData.n4 = { tipo: 'jefe' };
  grupo.add(hb);

  // carga del ataque final: esfera de luz y luz roja delante del pecho
  Nivel4.brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: Nivel4.texBrillo, color: 0xff2a1a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  Nivel4.brillo.position.set(0, 7, 0);
  Nivel4.brillo.visible = false;
  escena.add(Nivel4.brillo);
  Nivel4.luzCarga = new THREE.PointLight(0xff3020, 0, 120);
  Nivel4.luzCarga.position.set(0, 8, 0);
  escena.add(Nivel4.luzCarga);

  Nivel4.boss = {
    grupo: grupo, mixer: mixer, acciones: acciones, actual: reposo, hb: hb, materiales: materiales,
    vida: C.vida, vidaMax: C.vida, estado: 'normal', vulnerable: false, stunHasta: 0,
    unaNombre: null, unaHasta: 0, destello: 0
  };
}

function unaVez4(nombre, dur) {
  const B = Nivel4.boss;
  B.unaNombre = CFG.NIVEL4.jefe.anim[nombre];
  B.unaHasta = Nivel4.t + dur;
}

function ponerAnimJefe4(nombre, una) {
  const B = Nivel4.boss;
  const a = B.acciones[nombre];
  if (!a || B.actual === a) return;
  a.reset();
  a.setLoop(una ? THREE.LoopOnce : THREE.LoopRepeat, una ? 1 : Infinity);
  a.clampWhenFinished = true;
  if (B.actual) a.crossFadeFrom(B.actual, 0.25, false);
  a.play();
  B.actual = a;
}

function elegirAnimJefe4() {
  const A = CFG.NIVEL4.jefe.anim, B = Nivel4.boss;
  if (B.estado === 'muerto') return ponerAnimJefe4(A.muerte, true);
  if (Nivel4.fase === 'final') return ponerAnimJefe4(A.invocar, false);
  if (B.estado === 'stun') return ponerAnimJefe4(A.aturdido, false);
  if (Nivel4.t < B.unaHasta && B.unaNombre) return ponerAnimJefe4(B.unaNombre, true);
  ponerAnimJefe4(A.reposo, false);
}

function barraJefe4() {
  const el = obtenerEl('jefe');
  if (!el) return;
  const B = Nivel4.boss;
  el.style.display = B.estado === 'muerto' ? 'none' : 'block';
  el.style.opacity = 1;
  const nombre = obtenerEl('jefe-nombre');
  if (nombre) nombre.textContent = 'PRÍNCIPE DEMONIO';
  const barra = obtenerEl('jefe-vida');
  if (barra) barra.style.width = Math.max(0, B.vida / B.vidaMax * 100) + '%';
}

function matarJefe4() {
  const B = Nivel4.boss;
  B.estado = 'muerto';
  B.vulnerable = false;
  Nivel4.tMuerte = 0;
  limpiarOrbes4();
  limpiarDemonios4();
  Nivel4.brillo.visible = false;
  Nivel4.luzCarga.intensity = 0;
  alerta4('');
  destello4('#ff2a1a', 1.2);
  sonidos.tono(60, 1.2, 'sawtooth', 0.25);
  mostrarAviso('El príncipe demonio ha caído');
  barraJefe4();
}

// ---------- modelos animados (orbes y demonios): plantilla medida + instancias clonadas ----------
function medirCaja4(modelo) {
  const caja = new THREE.Box3(), b2 = new THREE.Box3(), v = new THREE.Vector3();
  let n = 0;
  modelo.traverse(function (o) {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh && o.boneTransform) {
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { o.boneTransform(i, v); v.applyMatrix4(o.matrixWorld); caja.expandByPoint(v); }
      n++;
    } else {
      b2.setFromObject(o);
      if (!b2.isEmpty()) { caja.union(b2); n++; }
    }
  });
  if (!n || caja.isEmpty() || !isFinite(caja.max.y - caja.min.y)) caja.setFromObject(modelo);
  return caja;
}

// op: { tam, modo: 'alto' | 'mayor', giroModelo, frenteMalla: RegExp (parte del modelo que marca el frente) }
function prepararPlantilla4(gltf, op) {
  const modelo = gltf.scene;
  if (typeof convertirMaterialesSeguros === 'function') convertirMaterialesSeguros(modelo);
  const mixer = new THREE.AnimationMixer(modelo);
  if (gltf.animations[0]) { mixer.clipAction(gltf.animations[0]).play(); mixer.update(0); }
  modelo.updateMatrixWorld(true);
  const caja = medirCaja4(modelo);
  const centro = caja.getCenter(new THREE.Vector3());

  let frente = 0;
  if (op.frenteMalla) {
    let hallada = false;
    const bm = new THREE.Box3();
    modelo.traverse(function (o) {
      if (hallada || !o.isMesh) return;
      let q = o, ok = false;
      while (q) { if (op.frenteMalla.test(q.name || '')) { ok = true; break; } q = q.parent; }
      if (!ok) return;
      bm.setFromObject(o);
      const c = bm.getCenter(new THREE.Vector3());
      if (Math.hypot(c.x - centro.x, c.z - centro.z) > 1e-3) { frente = Math.atan2(c.x - centro.x, c.z - centro.z); hallada = true; }
    });
  }
  frente += op.giroModelo || 0;

  mixer.stopAllAction();
  mixer.uncacheRoot(modelo);

  const dx = caja.max.x - caja.min.x, dy = caja.max.y - caja.min.y, dz = caja.max.z - caja.min.z;
  const medida = op.modo === 'mayor' ? Math.max(dx, dy, dz) : dy;
  console.log('[nivel4] modelo medido', dx.toFixed(2), dy.toFixed(2), dz.toFixed(2), 'frente (rad)', frente.toFixed(2));
  return {
    modelo: modelo, clips: gltf.animations, escala: op.tam / medida, minY: caja.min.y,
    cx: centro.x, cy: centro.y, cz: centro.z, frente: frente
  };
}

function buscarClip4(P, nombre, respaldo) {
  for (let i = 0; i < P.clips.length; i++) if (P.clips[i].name === nombre) return P.clips[i];
  return P.clips[respaldo] || P.clips[0] || null;
}

// devuelve { inst, mats }; centrarY: true centra el modelo en el origen, false apoya los pies en y = 0
function instanciar4(P, centrarY) {
  const inst = THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(P.modelo) : P.modelo.clone(true);
  inst.scale.setScalar(P.escala);
  inst.rotation.y = -P.frente;
  const cen = new THREE.Vector3(P.cx, 0, P.cz).multiplyScalar(P.escala).applyAxisAngle(new THREE.Vector3(0, 1, 0), -P.frente);
  inst.position.set(-cen.x, centrarY ? -P.cy * P.escala : -P.minY * P.escala, -cen.z);
  const mats = [];
  inst.traverse(function (o) {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material = Array.isArray(o.material) ? o.material.map(function (m) { return m.clone(); }) : o.material.clone();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
      if (m.emissive) m.userData.e0 = m.emissive.clone();
      mats.push(m);
    });
  });
  return { inst: inst, mats: mats };
}

function brilloMats4(mats, f) {
  for (let i = 0; i < mats.length; i++) {
    const m = mats[i];
    if (m.emissive && m.userData.e0) m.emissive.setRGB(m.userData.e0.r + f, m.userData.e0.g + f, m.userData.e0.b + f);
  }
}

// ---------- orbes de vida generados con geometría de Three.js ----------
function crearOrbes4(n, escudo) {
  const O = CFG.NIVEL4.orbes;
  for (let i = 0; i < n; i++) {
    const grupo = new THREE.Group();
    const nucleo = new THREE.Group();
    const matCentro = new THREE.MeshStandardMaterial({
      color: 0x360811, emissive: 0xff183d, emissiveIntensity: 1.5, roughness: 0.28, metalness: 0.12
    });
    const matAro = new THREE.MeshStandardMaterial({
      color: 0xff5747, emissive: 0xff241d, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.25
    });
    const matAroSecundario = new THREE.MeshStandardMaterial({
      color: 0xffa34a, emissive: 0xff4a20, emissiveIntensity: 0.55, roughness: 0.32, metalness: 0.2
    });
    [matCentro, matAro, matAroSecundario].forEach(function (m) { m.userData.e0 = m.emissive.clone(); });

    const esfera = new THREE.Mesh(new THREE.IcosahedronGeometry(O.tamano * 0.3, 2), matCentro);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(O.tamano * 0.43, 0.07, 8, 48), matAro);
    const aroSecundario = new THREE.Mesh(new THREE.TorusGeometry(O.tamano * 0.34, 0.045, 8, 48), matAroSecundario);
    aro.rotation.set(Math.PI * 0.32, 0, Math.PI * 0.16);
    aroSecundario.rotation.set(-Math.PI * 0.24, Math.PI * 0.18, 0);
    nucleo.add(esfera, aro, aroSecundario);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: Nivel4.texBrillo, color: 0xff2a1a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(9, 9, 1);
    const hb = new THREE.Mesh(new THREE.SphereGeometry(O.tamano * 0.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    grupo.add(nucleo); grupo.add(glow); grupo.add(hb);
    const o = {
      grupo: grupo, nucleo: nucleo, aro: aro, aroSecundario: aroSecundario, glow: glow, hb: hb,
      mats: [matCentro, matAro, matAroSecundario], escudo: null, vida: O.vida, flash: 0, edad: 0,
      ang: (i / n) * Math.PI * 2 + Math.random(), vel: (0.18 + Math.random() * 0.22) * (Math.random() < 0.5 ? -1 : 1),
      radio: 22 + Math.random() * 30, alt: 4 + Math.random() * 10, fase: Math.random() * 6
    };
    hb.userData.n4 = { tipo: 'orbe', ref: o };
    if (escudo) ponerEscudo4(o);
    grupo.position.set(0, 2, 0);
    escena.add(grupo);
    Nivel4.orbes.push(o);
  }
}

function ponerEscudo4(o) {
  o.escudo = new THREE.Mesh(new THREE.SphereGeometry(CFG.NIVEL4.orbes.tamano * 0.65, 10, 8), new THREE.MeshBasicMaterial({ color: 0xaa3030, wireframe: true, transparent: true, opacity: 0.7 }));
  o.grupo.add(o.escudo);
}

function quitarEscudos4() {
  Nivel4.orbes.forEach(function (o) {
    if (o.escudo) { o.grupo.remove(o.escudo); o.escudo = null; }
  });
}

function eliminarOrbe4(o) {
  escena.remove(o.grupo);
  for (let i = 0; i < o.mats.length; i++) o.mats[i].dispose();
  const i = Nivel4.orbes.indexOf(o);
  if (i >= 0) Nivel4.orbes.splice(i, 1);
}

function limpiarOrbes4() {
  while (Nivel4.orbes.length) eliminarOrbe4(Nivel4.orbes[0]);
}

function actualizarOrbes4(dt) {
  const t = Nivel4.t;
  for (let i = 0; i < Nivel4.orbes.length; i++) {
    const o = Nivel4.orbes[i];
    o.edad += dt;
    const k = Math.min(1, o.edad / 1.6);
    const R = 10 + (o.radio - 10) * k;
    o.ang += o.vel * dt;
    o.grupo.position.set(R * Math.sin(o.ang), 2 + (o.alt - 2) * k + Math.sin(t * 1.3 + o.fase) * 1.2, R * Math.cos(o.ang));
    o.nucleo.rotation.y += dt * (0.65 + Math.abs(o.vel));
    o.aro.rotation.z += dt * 0.8;
    o.aroSecundario.rotation.x -= dt * 0.55;
    o.glow.material.opacity = 0.42 + 0.16 * Math.sin(t * 2.2 + o.fase);
    if (o.escudo) o.escudo.rotation.y += dt * 2;
    if (o.flash > 0) {
      o.flash -= dt;
      const f = Math.max(0, o.flash) / 0.12;
      brilloMats4(o.mats, f * 0.8);
      o.nucleo.scale.setScalar(1 + f * 0.25);
    }
  }
}

// ---------- demonios (spiderthing) ----------
function cambiarAnimDemonio4(d, a) {
  if (!a || d.actual === a) return;
  a.reset();
  a.setLoop(THREE.LoopRepeat, Infinity);
  if (d.actual) a.crossFadeFrom(d.actual, 0.2, false);
  a.play();
  d.actual = a;
}

function crearDemonio4() {
  const A = CFG.NIVEL4.arena, D = CFG.NIVEL4.demonios, P = Nivel4.plantDemonio;
  const m = instanciar4(P, false);
  const grupo = new THREE.Group();
  grupo.add(m.inst);
  const hb = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.6, 4.4), new THREE.MeshBasicMaterial({ visible: false }));
  hb.position.y = 1.4;
  grupo.add(hb);

  const mixer = new THREE.AnimationMixer(m.inst);
  const acc = {};
  const cC = buscarClip4(P, D.anim.caminar, 0), cA = buscarClip4(P, D.anim.ataque, 1);
  if (cC) acc.caminar = mixer.clipAction(cC);
  if (cA) acc.ataque = mixer.clipAction(cA);

  const ang = Math.random() * Math.PI * 2, r = A.radioFoso + 2;
  grupo.position.set(r * Math.sin(ang), 0, r * Math.cos(ang));
  grupo.rotation.y = Math.atan2(-grupo.position.x, -grupo.position.z);

  const d = { malla: grupo, hb: hb, mixer: mixer, acc: acc, actual: null, mats: m.mats, vida: D.vida, flash: 0 };
  cambiarAnimDemonio4(d, acc.caminar);
  if (acc.caminar) acc.caminar.time = Math.random() * acc.caminar.getClip().duration;
  hb.userData.n4 = { tipo: 'demonio', ref: d };
  escena.add(grupo);
  Nivel4.demonios.push(d);
}

function eliminarDemonio4(d) {
  escena.remove(d.malla);
  for (let i = 0; i < d.mats.length; i++) d.mats[i].dispose();
  const i = Nivel4.demonios.indexOf(d);
  if (i >= 0) Nivel4.demonios.splice(i, 1);
}

function limpiarDemonios4() {
  while (Nivel4.demonios.length) eliminarDemonio4(Nivel4.demonios[0]);
}

function soltarMunicion4(x, z) {
  const p = new THREE.Vector3(x, 0, z);
  resolverColisionesNivel4(p, 0.9);
  const tipo = Math.random() < 0.65 ? 'pistola' : 'escopeta';
  const caja = crearCajaMunicion(escena, tipo, p.x, p.z);
  caja.expira = tiempoTotal + CFG.NIVEL4.duracionCaja;
  cajasMunicion.push(caja);
}

// devuelve true si un demonio te atrapo
function actualizarDemonios4(dt, pos) {
  const D = CFG.NIVEL4.demonios;
  let atrapado = false;
  for (let i = 0; i < Nivel4.demonios.length; i++) {
    const d = Nivel4.demonios[i], m = d.malla;
    const dx = pos.x - m.position.x, dz = pos.z - m.position.z, dist = Math.hypot(dx, dz);
    if (dist > 0.01) { m.position.x += dx / dist * D.velocidad * dt; m.position.z += dz / dist * D.velocidad * dt; }
    resolverColisionesNivel4(m.position, 1.2);
    let g = Math.atan2(dx, dz) - m.rotation.y;
    g = Math.atan2(Math.sin(g), Math.cos(g));
    m.rotation.y += Math.max(-6 * dt, Math.min(6 * dt, g));
    cambiarAnimDemonio4(d, dist < D.distAtaque ? d.acc.ataque : d.acc.caminar);
    d.mixer.update(dt);
    if (d.flash > 0) { d.flash -= dt; brilloMats4(d.mats, Math.max(0, d.flash) / 0.1 * 0.8); }
    if (dist < D.distCaptura) atrapado = true;
  }
  return atrapado;
}

// ---------- disparos (main.js llama a estas dos funciones) ----------
function obtenerHitboxesNivel4() {
  const lista = [], B = Nivel4.boss;
  if (B.estado !== 'muerto') { B.grupo.updateMatrixWorld(true); lista.push(B.hb); }
  for (let i = 0; i < Nivel4.orbes.length; i++) { Nivel4.orbes[i].grupo.updateMatrixWorld(true); lista.push(Nivel4.orbes[i].hb); }
  for (let i = 0; i < Nivel4.demonios.length; i++) { Nivel4.demonios[i].malla.updateMatrixWorld(true); lista.push(Nivel4.demonios[i].hb); }
  return lista;
}

function golpearNivel4(hitbox, armaId) {
  const d = hitbox.userData.n4;
  const B = Nivel4.boss;

  if (d.tipo === 'orbe') {
    const o = d.ref;
    if (o.escudo) { sonidos.tono(900, 0.06, 'triangle'); mostrarAviso('Los orbes resisten… todavía'); return; }
    o.vida--;
    o.flash = 0.12;
    sonidos.tono(260, 0.06, 'square');
    if (o.vida <= 0) {
      eliminarOrbe4(o);
      Nivel4.orbesDestruidos++;
      sonidos.tono(520, 0.2, 'sine', 0.2);
      mostrarAviso(Nivel4.orbes.length > 0 ? 'Orbe destruido · quedan ' + Nivel4.orbes.length : '¡Todos los orbes destruidos!');
    }
    return;
  }

  if (d.tipo === 'demonio') {
    const m = d.ref;
    m.vida -= armaId === 'escopeta' ? 3 : 1;
    m.flash = 0.1;
    sonidos.tono(180, 0.1, 'sawtooth');
    if (m.vida <= 0) {
      const p = m.malla.position;
      soltarMunicion4(p.x, p.z);
      eliminarDemonio4(m);
      Nivel4.demoniosMuertos++;
    }
    return;
  }

  // jefe
  if (!B.vulnerable) { sonidos.tono(900, 0.06, 'triangle'); mostrarAviso('El jefe es inmune: destruye sus orbes'); return; }
  B.vida -= CFG.NIVEL4.jefe.dano[armaId] || 1;
  B.destello = 0.12;
  sonidos.tono(150, 0.1, 'sawtooth');
  barraJefe4();
  if (B.vida <= 0) matarJefe4();
}

// ---------- linea de tiempo ----------
function faseNivel4(t) {
  const T = CFG.NIVEL4.t;
  if (t >= T.ataqueFinal) return 'blast';
  if (t >= T.final) return 'final';
  if (t >= T.ciego2) return 'ciego2';
  if (t >= T.gracia) return 'gracia';
  if (t >= T.ciego1) return 'ciego1';
  return 'intro';
}

function entrarFase4(f) {
  const B = Nivel4.boss, F = Nivel4.fx;
  if (f === 'intro') {
    destello4('#d01010', 2.2);                       // bienvenida roja
  } else if (f === 'gracia') {
    Nivel4.infinita = true;
    quitarEscudos4();
    destello4('#ffffff', 2.2);                       // vuelve la vision
    F.texto.textContent = 'GRACIA DIVINA';
    F.textoT = 4.5;
    mostrarAviso('Munición infinita · destruye los orbes');
  } else if (f === 'ciego2') {
    limpiarOrbes4();
    limpiarDemonios4();
    B.estado = 'normal'; B.vulnerable = false; Nivel4.spawnOrbesEn = null;
    alerta4('');
  } else if (f === 'final') {
    B.estado = 'normal';
    destello4('#ff1010', 2.0);                       // vuelve la vision en rojo
    mostrarAviso('El jefe carga su ataque final · ¡mátalo!');
    Nivel4.brillo.visible = true;
  } else if (f === 'blast') {
    Nivel4.motivo = 'El ataque final del jefe lo arrasó todo.';
    destello4('#ffffff', 1.8);
    alerta4('');
  }
}

function iniciarNivel4(escena, gltfs) {
  const N = CFG.NIVEL4;
  crearFx4();
  prepararJefe4(escena, gltfs.jefe);
  Nivel4.plantDemonio = prepararPlantilla4(gltfs.demonio, { tam: N.demonios.altura, modo: 'alto', giroModelo: N.demonios.giroModelo, frenteMalla: /teeth/i });
  for (const tipo in gltfs.municion) prepararPlantillaMunicion(tipo, gltfs.municion[tipo]);

  // cajas de municion repartidas entre los anillos de pilares (los pilares estan en r = 24, 40, 56)
  for (let i = 0; i < 12; i++) {
    const r = i % 2 ? 48 : 32, ang = i * Math.PI * 2 / 12 + 0.3;
    cajasMunicion.push(crearCajaMunicion(escena, i % 3 === 0 ? 'escopeta' : 'pistola', r * Math.sin(ang), r * Math.cos(ang)));
  }

  const p = new URLSearchParams(location.search).get('t');
  Nivel4.t = p ? Math.max(0, parseFloat(p) || 0) : 0;
  Nivel4.proxDestello = (Math.floor(Nivel4.t / N.t.destelloCada) + 1) * N.t.destelloCada;
  Nivel4.proxDemonio = (Math.floor(Nivel4.t / N.demonios.cada) + 1) * N.demonios.cada;
  if (Nivel4.t < N.t.ciego2) crearOrbes4(N.orbes.cantidad, Nivel4.t < N.t.gracia);

  jugador.pos.set(0, 0, 70);   // entrada de la iglesia, el jefe esta al frente (-Z)
  obtenerEl('info').innerHTML = 'Orbes de vida: <b id="kills">' + N.orbes.cantidad + '</b><br>Ataque final en: <b id="dist">5:05</b>';

  try {
    Nivel4.audio = new Audio(N.musica);
    Nivel4.audio.preload = 'auto';
    Nivel4.audio.addEventListener('error', function () { Nivel4.audio = null; });
  } catch (e) { Nivel4.audio = null; }
  barraJefe4();
}

function formatoTiempoNivel4() {
  if (Nivel4.boss && Nivel4.boss.estado === 'muerto') return '--';
  const s = Math.max(0, Math.ceil(CFG.NIVEL4.t.ataqueFinal - Nivel4.t));
  return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
}

function sincronizarMusica4() {
  const a = Nivel4.audio;
  if (!a || a.readyState < 2) return;
  if (a.paused) { const pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); }
  if (Math.abs(a.currentTime - Nivel4.t) > 0.3 && Nivel4.t < (a.duration || 1e9)) a.currentTime = Nivel4.t;
}

function animarNivel4Perdido(dt) {
  actualizarFx4(dt);
  if (Nivel4.boss && Nivel4.boss.estado !== 'muerto') Nivel4.boss.mixer.update(dt);
}

// devuelve 'muerte', 'victoria' o null
function actualizarNivel4(dt, pos) {
  const N = CFG.NIVEL4, T = N.t, B = Nivel4.boss, F = Nivel4.fx;
  Nivel4.iniciado = true;
  actualizarFx4(dt);

  // --- jefe muerto: fundido de 20 s mientras se puede recorrer el mapa ---
  if (B.estado === 'muerto') {
    Nivel4.tMuerte += dt;
    F.velo.style.opacity = clamp4(Nivel4.tMuerte / T.fade);
    B.mixer.update(dt);
    elegirAnimJefe4();
    actualizarCajas4();
    if (Nivel4.audio) Nivel4.audio.volume = Math.max(0, 1 - Nivel4.tMuerte / T.fade);
    return Nivel4.tMuerte >= T.fade ? 'victoria' : null;
  }

  Nivel4.t += dt;
  const t = Nivel4.t;
  sincronizarMusica4();

  const f = faseNivel4(t);
  if (f !== Nivel4.fase) { Nivel4.fase = f; entrarFase4(f); }
  if (f === 'blast') return 'muerte';

  // velo negro (1:40 -> 1:42 y 4:23 -> 4:29)
  F.velo.style.opacity = f === 'ciego1' ? clamp4((t - T.ciego1) / 0.4) : f === 'ciego2' ? clamp4((t - T.ciego2) / 0.4) : 0;

  const ataca = f === 'intro' || f === 'gracia';

  // --- destello mortal cada 7 s (no se lanza mientras esta aturdido ni en la fase final) ---
  if (ataca && B.estado !== 'stun') {
    if (!Nivel4.telegrafiado && t >= Nivel4.proxDestello - T.aviso) { Nivel4.telegrafiado = true; unaVez4('destello', 1.6); }
    if (Nivel4.telegrafiado) {
      if (t >= Nivel4.proxDestello) {
        Nivel4.telegrafiado = false;
        Nivel4.proxDestello += T.destelloCada;
        alerta4('');
        destello4('#ffffff', 1.0);
        sonidos.tono(70, 0.6, 'sawtooth', 0.3);
        sonidos.ruido(0.5, 0.4);
        if (!estaCubierto(pos)) { Nivel4.motivo = 'El destello del jefe te calcinó.'; return 'muerte'; }
        mostrarAviso('Te cubriste a tiempo');
      } else {
        alerta4(estaCubierto(pos) ? 'A CUBIERTO' : '¡CÚBRETE DETRÁS DE UN PILAR!', estaCubierto(pos) ? '#9fe8a0' : '#ff3a2a');
      }
    }
  } else {
    while (Nivel4.proxDestello <= t) Nivel4.proxDestello += T.destelloCada;
    if (Nivel4.telegrafiado) { Nivel4.telegrafiado = false; alerta4(''); }
  }

  // --- invoca demonios cada 20 s ---
  if (ataca) {
    if (t >= Nivel4.proxDemonio) {
      Nivel4.proxDemonio += N.demonios.cada;
      if (B.estado !== 'stun') {
        unaVez4('golpe', 1.0);
        for (let i = 0; i < N.demonios.cantidad; i++) if (Nivel4.demonios.length < N.demonios.max) crearDemonio4();
        mostrarAviso('El jefe invoca demonios');
      }
    }
  } else {
    while (Nivel4.proxDemonio <= t) Nivel4.proxDemonio += N.demonios.cada;
  }

  // --- orbes y aturdimiento ---
  if (f === 'gracia') {
    if (B.estado === 'normal' && Nivel4.orbes.length === 0 && Nivel4.spawnOrbesEn === null) {
      B.estado = 'stun'; B.vulnerable = true; B.stunHasta = t + N.stun;
      alerta4('');
      mostrarAviso('¡JEFE ATURDIDO! ¡DISPÁRALE!');
    }
    if (B.estado === 'stun' && t >= B.stunHasta) {
      B.estado = 'normal'; B.vulnerable = false;
      unaVez4('invocar', 1.6);
      Nivel4.spawnOrbesEn = t + 0.9;
      mostrarAviso('El jefe invoca nuevos orbes');
    }
    if (Nivel4.spawnOrbesEn !== null && t >= Nivel4.spawnOrbesEn) {
      Nivel4.spawnOrbesEn = null;
      crearOrbes4(N.orbes.cantidad, false);
    }
  }
  B.vulnerable = B.estado === 'stun' || f === 'final';

  // --- carga del ataque final ---
  if (f === 'final') {
    const p = clamp4((t - T.final) / (T.ataqueFinal - T.final));
    Nivel4.brillo.scale.setScalar(6 + 60 * p);
    Nivel4.luzCarga.intensity = 3 + 25 * p;
  }

  // --- actualizar objetos ---
  actualizarOrbes4(dt);
  if (actualizarDemonios4(dt, pos)) { Nivel4.motivo = 'Un demonio te atrapó.'; return 'muerte'; }

  // el jefe gira lento hacia ti
  let d = Math.atan2(pos.x, pos.z) - B.grupo.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const mg = N.jefe.giroVel * dt;
  B.grupo.rotation.y += Math.max(-mg, Math.min(mg, d));

  elegirAnimJefe4();
  B.mixer.update(dt);

  // brillo del cuerpo: destello al recibir dano y pulso durante la carga final
  if (B.destello > 0) B.destello -= dt;
  const pulso = (f === 'final' ? 0.35 + 0.25 * Math.sin(t * 8) : 0) + Math.max(0, B.destello) / 0.12;
  for (let i = 0; i < B.materiales.length; i++) {
    const m = B.materiales[i];
    if (m.emissive && m.userData.e0) m.emissive.setRGB(m.userData.e0.r + pulso, m.userData.e0.g, m.userData.e0.b);
  }
  if (Nivel4.luzFoso) Nivel4.luzFoso.intensity = 3 + Math.sin(t * 3) * 0.5;

  actualizarCajas4();
  barraJefe4();
  return null;
}

// las cajas soltadas por demonios desaparecen con el tiempo
function actualizarCajas4() {
  for (let i = cajasMunicion.length - 1; i >= 0; i--) {
    if (cajasMunicion[i].expira && tiempoTotal > cajasMunicion[i].expira) {
      escena.remove(cajasMunicion[i].malla);
      cajasMunicion.splice(i, 1);
    }
  }
}
