// Juego FPS 3D - Operacion Extraccion
// Villanueva Jiomar 
// Escena, camara y luces
const escena = new THREE.Scene();
escena.background = new THREE.Color(0x10151c);
escena.fog = new THREE.FogExp2(0x10151c, 0.022);

const camara = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 400);
camara.rotation.order = 'YXZ';
escena.add(camara);

const renderizador = new THREE.WebGLRenderer({ antialias: true });
renderizador.setSize(window.innerWidth, window.innerHeight);
renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderizador.autoClear = false;
document.body.appendChild(renderizador.domElement);

escena.add(new THREE.HemisphereLight(0x8899bb, 0x222228, 0.7));
const luna = new THREE.DirectionalLight(0x99aadd, 0.35);
luna.position.set(10, 30, 10);
escena.add(luna);

// linterna del jugador
const linterna = new THREE.SpotLight(0xfff2cc, 1.5, 45, 0.55, 0.6, 1);
linterna.position.set(0.2, -0.1, 0);
camara.add(linterna);

const objetivoLinterna = new THREE.Object3D();
objetivoLinterna.position.set(0, 0, -1);
camara.add(objetivoLinterna);
linterna.target = objetivoLinterna;

const luzDisparo = new THREE.PointLight(0xffaa55, 0, 10);
luzDisparo.position.set(0, -0.1, -0.8);
camara.add(luzDisparo);

// Escena para armas
const escenaArmas = new THREE.Scene();
const camaraArmas = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 10);
escenaArmas.add(new THREE.AmbientLight(0xffffff, 0.9));
const luzArmas = new THREE.DirectionalLight(0xffffff, 0.8);
luzArmas.position.set(1, 2, 2);
escenaArmas.add(luzArmas);

// Variables de estado
let estadoJuego = 'cargando';
let tiempoTotal = 0;
let estaMoviendo = false;
const jugador = { pos: new THREE.Vector3(0, 0, 0), yaw: 0, pitch: 0 };
// TRAMPA TEMPORAL: modo dios para pruebas
const MODO_DIOS = true;
const teclas = {};
const raycaster = new THREE.Raycaster();
const cajasMunicion = [];
// nivel actual: index.html (nivel 1), index.html?nivel=2, ?nivel=3 o ?nivel=4 (jefe final)
const _paramNivel = new URLSearchParams(location.search).get('nivel');
const NIVEL = (_paramNivel === '2' || _paramNivel === '3' || _paramNivel === '4') ? parseInt(_paramNivel, 10) : 1;
// la iglesia del nivel 3 esta a 400 m: el plano lejano de la camara (400) la recortaba
if (NIVEL === 3) { camara.far = 600; camara.updateProjectionMatrix(); }
const puertas = NIVEL === 1 ? CFG.PUERTAS.map(function (p) { return Object.assign({ abierta: false }, p); }) : [];

function obtenerEl(id) {
  return document.getElementById(id);
}

// guardado local y recompensa
const CLAVE_GUARDADO = 'operacionExtraccion';
function leerGuardado() {
  try { return JSON.parse(localStorage.getItem(CLAVE_GUARDADO)) || {}; }
  catch (e) { return {}; }
}
function escribirGuardado(datos) {
  try { localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(datos)); } catch (e) {}
}

const guardado = leerGuardado();
// en el nivel 4 la municion se vuelve infinita con GRACIA DIVINA
function municionInfinita() { return NIVEL === 4 && Nivel4.infinita; }

// efectos del filtro CRT (clases sobre #crt); con ms se quita sola, sin ms se queda
function efectoPantalla(clase, ms) {
  const el = obtenerEl('crt');
  if (!el) return;
  el.classList.remove(clase);
  void el.offsetWidth;
  el.classList.add(clase);
  if (ms) setTimeout(function () { el.classList.remove(clase); }, ms);
}

function mostrarAviso(mensaje) {
  const el = obtenerEl('toast');
  el.textContent = mensaje;
  el.style.opacity = 1;
  clearTimeout(mostrarAviso.temporizador);
  mostrarAviso.temporizador = setTimeout(function () { el.style.opacity = 0; }, 1800);
}

// efectos de sonido
const sonidos = {
  ctx: null,
  buffers: {},
  bgm: null,
  bgmMenu: null,
  iniciar: function () {
    this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  iniciarMusicaMenu: function () {
    this.detenerMusica();
    const cfg = CFG.MUSICA && CFG.MUSICA.menu;
    if (!cfg) return;

    if (!this.bgmMenu) {
      this.bgmMenu = new Audio(cfg.archivo);
      this.bgmMenu.loop = true;
      this.bgmMenu.volume = cfg.volumen;
    }
    if (this.bgmMenu.paused) {
      this.bgmMenu.play().catch(function () {});
    }
  },
  detenerMusicaMenu: function () {
    if (this.bgmMenu) {
      this.bgmMenu.pause();
      this.bgmMenu.currentTime = 0;
    }
  },
  iniciarMusica: function () {
    this.detenerMusicaMenu();
    if (NIVEL === 4) return;
    const cfg = CFG.MUSICA && CFG.MUSICA[NIVEL];
    if (!cfg) return;

    if (!this.bgm) {
      this.bgm = new Audio(cfg.archivo);
      this.bgm.loop = true;
      this.bgm.volume = cfg.volumen;
    }
    if (this.bgm.paused) {
      this.bgm.play().catch(function () {});
    }
  },
  detenerMusica: function () {
    if (this.bgm) {
      this.bgm.pause();
      this.bgm.currentTime = 0;
    }
  },
  cargarDisparos: function () {
    this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
    const self = this;
    Object.keys(CFG.SONIDOS).forEach(function (id) {
      fetch(CFG.SONIDOS[id].archivo)
        .then(function (r) { return r.arrayBuffer(); })
        .then(function (b) { return self.ctx.decodeAudioData(b); })
        .then(function (buf) {
          const datos = buf.getChannelData(0);
          let i = 0;
          while (i < datos.length && Math.abs(datos[i]) < 0.02) i++;
          self.buffers[id] = { buf: buf, inicio: Math.max(0, i / buf.sampleRate - 0.005) };
        })
        .catch(function (e) { console.warn('Error al cargar sonido:', id, e); });
    });
  },
  disparo: function (id) {
    const b = this.buffers[id];
    if (!this.ctx || !b) {
      this.ruido(id === 'escopeta' ? 0.25 : 0.12, 0.35);
      return;
    }
    const fuente = this.ctx.createBufferSource();
    const ganancia = this.ctx.createGain();
    fuente.buffer = b.buf;
    ganancia.gain.value = CFG.SONIDOS[id].volumen;
    fuente.connect(ganancia);
    ganancia.connect(this.ctx.destination);
    fuente.start(0, b.inicio);
  },
  tono: function (freq, duracion, tipo, vol) {
    if (!this.ctx) return;
    const c = this.ctx;
    const osc = c.createOscillator();
    const ganancia = c.createGain();
    osc.type = tipo || 'square';
    osc.frequency.value = freq;
    ganancia.gain.setValueAtTime(vol || 0.12, c.currentTime);
    ganancia.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duracion);
    osc.connect(ganancia);
    ganancia.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duracion);
  },
  ruido: function (duracion, vol) {
    if (!this.ctx) return;
    const c = this.ctx;
    const n = Math.floor(c.sampleRate * duracion);
    const buffer = c.createBuffer(1, n, c.sampleRate);
    const canal = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) {
      canal[i] = (Math.random() * 2 - 1) * (1 - i / n);
    }
    const fuente = c.createBufferSource();
    const ganancia = c.createGain();
    ganancia.gain.value = vol;
    fuente.buffer = buffer;
    fuente.connect(ganancia);
    ganancia.connect(c.destination);
    fuente.start();
  }
};

sonidos.cargarDisparos();

// carga de modelos 3D
const cargador = new THREE.GLTFLoader();
function cargarModelo(ruta) {
  return new Promise(function (resolver, rechazar) {
    cargador.load(ruta, resolver, undefined, rechazar);
  });
}

if (NIVEL === 4) construirEscenarioNivel4(escena);
else if (NIVEL === 3) construirEscenarioNivel3(escena);
else if (NIVEL === 2) construirEscenarioNivel2(escena);
else construirEscenario(escena);

const modelosNivel = NIVEL === 4 ? [
  cargarModelo(CFG.ARMAS.pistola.archivo),
  cargarModelo(CFG.ARMAS.escopeta.archivo),
  cargarModelo(CFG.NIVEL4.jefe.archivo),
  cargarModelo(CFG.NIVEL4.demonios.archivo),
  cargarModelo(CFG.MODELOS_MUNICION.pistola.archivo),
  cargarModelo(CFG.MODELOS_MUNICION.escopeta.archivo)
] : NIVEL === 3 ? [
  cargarModelo(CFG.ARMAS.pistola.archivo),
  cargarModelo(CFG.ARMAS.escopeta.archivo),
  cargarModelo(CFG.NIVEL3.coloso.archivo),
  cargarModelo(CFG.MODELOS_MUNICION.pistola.archivo),
  cargarModelo(CFG.MODELOS_MUNICION.escopeta.archivo)
] : NIVEL === 2 ? [
  cargarModelo(CFG.ARMAS.pistola.archivo),
  cargarModelo(CFG.ARMAS.escopeta.archivo),
  cargarModelo(CFG.TIPOS_ZOMBI.calamar.archivo),
  cargarModelo(CFG.TIPOS_ZOMBI.caracol.archivo),
  cargarModelo(CFG.MODELOS_MUNICION.pistola.archivo),
  cargarModelo(CFG.MODELOS_MUNICION.escopeta.archivo),
  cargarModelo(CFG.CANGREJO.archivo)
] : [
  cargarModelo(CFG.ARMAS.pistola.archivo),
  cargarModelo(CFG.ARMAS.escopeta.archivo),
  cargarModelo(CFG.TIPOS_ZOMBI.normal.archivo),
  cargarModelo(CFG.TIPOS_ZOMBI.rapido.archivo),
  cargarModelo(CFG.MODELOS_MUNICION.pistola.archivo),
  cargarModelo(CFG.MODELOS_MUNICION.escopeta.archivo),
  cargarModelo(CFG.OBJETOS_ESCENA.autos.archivo),
  cargarModelo(CFG.OBJETOS_ESCENA.barrera.archivo),
  cargarModelo(CFG.JEFE.archivo)
];

Promise.all(modelosNivel).then(function (resultados) {
  inicializarArmas(escenaArmas, { pistola: resultados[0], escopeta: resultados[1] });
  if (NIVEL === 4) {
    iniciarNivel4(escena, {
      jefe: resultados[2],
      demonio: resultados[3],
      municion: { pistola: resultados[4], escopeta: resultados[5] }
    });
  } else if (NIVEL === 3) {
    iniciarNivel3(escena, {
      coloso: resultados[2],
      municion: { pistola: resultados[3], escopeta: resultados[4] }
    });
    // atajo para probar el final: index.html?nivel=3&final empieza cerca de la iglesia
    if (new URLSearchParams(location.search).has('final')) jugador.pos.set(0, 0, -150);
  } else if (NIVEL === 2) {
    iniciarNivel2(escena, {
      calamar: resultados[2],
      caracol: resultados[3],
      municion: { pistola: resultados[4], escopeta: resultados[5] }
    });
    crearCangrejo(escena, resultados[6]);
    // atajo para probar el jefe: index.html?nivel=2&jefe empieza justo en la arena
    if (new URLSearchParams(location.search).has('jefe')) jugador.pos.set(0, 0, CFG.NIVEL2.zArena - 6);
  } else {
    generarZombisIniciales(escena, { normal: resultados[2], rapido: resultados[3] });
    crearJefe(escena, resultados[8]);

    const objs = construirObjetos(escena, {
      autos: resultados[6],
      barrera: resultados[7],
      municion: { pistola: resultados[4], escopeta: resultados[5] }
    });
    for (let i = 0; i < objs.cajas.length; i++) {
      cajasMunicion.push(objs.cajas[i]);
    }
  }

  estadoJuego = 'listo';
  obtenerEl('omsg').textContent =  'Haz clic para comenzar';
  actualizarHUD();
}).catch(function (err) {
  console.error(err);
  obtenerEl('omsg').textContent = 'Error al cargar modelos. Abre el juego con un servidor local.';
  obtenerEl('menu-aviso').textContent = 'Error al cargar los modelos. Abre el juego con un servidor local.';
  obtenerEl('btn-jugar').textContent = 'ERROR';
});

// eventos de teclado y mouse
obtenerEl('overlay').addEventListener('click', function () {
  if (estadoJuego === 'perdido' || estadoJuego === 'ganado') {
    location.reload();
    return;
  }
  if (estadoJuego === 'listo' || estadoJuego === 'pausado') {
    sonidos.iniciar();
    renderizador.domElement.requestPointerLock();
  }
});

document.addEventListener('pointerlockchange', function () {
  const bloqueado = document.pointerLockElement === renderizador.domElement;
  if (bloqueado && (estadoJuego === 'listo' || estadoJuego === 'pausado')) {
    estadoJuego = 'jugando';
    obtenerEl('overlay').style.display = 'none';
    sonidos.iniciarMusica();
    if (sonidos.bgm && CFG.MUSICA[NIVEL]) sonidos.bgm.volume = CFG.MUSICA[NIVEL].volumen;
  } else if (!bloqueado && estadoJuego === 'jugando') {
    estadoJuego = 'pausado';
    mostrarPantalla('PAUSA', 'Haz clic para continuar', '');
    if (sonidos.bgm && CFG.MUSICA[NIVEL]) sonidos.bgm.volume = CFG.MUSICA[NIVEL].volumen * 0.3;
  }
});

document.addEventListener('mousemove', function (e) {
  if (estadoJuego !== 'jugando') return;
  jugador.yaw -= e.movementX * 0.0022;
  jugador.pitch = Math.max(-1.5, Math.min(1.5, jugador.pitch - e.movementY * 0.0022));
});

document.addEventListener('mousedown', function (e) {
  if (estadoJuego === 'jugando' && e.button === 0) disparar();
});

document.addEventListener('keydown', function (e) {
  teclas[e.code] = true;
  if (estadoJuego !== 'jugando') return;
  if (e.code === 'Digit1') seleccionarArma('pistola');
  if (e.code === 'Digit2') seleccionarArma('escopeta');
});

document.addEventListener('keyup', function (e) {
  teclas[e.code] = false;
});

window.addEventListener('resize', function () {
  camara.aspect = window.innerWidth / window.innerHeight;
  camaraArmas.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
  camaraArmas.updateProjectionMatrix();
  renderizador.setSize(window.innerWidth, window.innerHeight);
});

function mostrarPantalla(titulo, msg, clase) {
  const h = obtenerEl('oh1');
  h.textContent = titulo;
  h.className = clase;
  obtenerEl('omsg').textContent = msg;
  obtenerEl('overlay').style.display = 'flex';
}

// disparo con raycasting
function disparar() {
  const w = obtenerArmaActual();
  if (w.cd > 0) return;

  if (!municionInfinita() && w.balas <= 0) {
    w.cd = 0.3;
    sonidos.tono(120, 0.08);
    mostrarAviso('Sin municion. Busca una caja.');
    return;
  }

  if (!municionInfinita()) w.balas--;
  w.cd = w.cfg.enfriamiento;
  animarDisparo(w);
  sonidos.disparo(w.id);

  luzDisparo.intensity = 3;
  setTimeout(function () { luzDisparo.intensity = 0; }, 60);

  const vivos = [];
  const hitboxes = [];
  for (let i = 0; i < Zombis.lista.length; i++) {
    if (Zombis.lista[i].estado !== 'muerto') {
      Zombis.lista[i].grupo.updateMatrixWorld(true);
      vivos.push(Zombis.lista[i]);
      hitboxes.push(Zombis.lista[i].hitbox);
    }
  }

  if (Jefe.hitbox && Jefe.estado !== 'muerto' && Jefe.estado !== 'dormido') {
    Jefe.grupo.updateMatrixWorld(true);
    hitboxes.push(Jefe.hitbox);
  }

  if (NIVEL === 2 && Cangrejo.hitbox && Cangrejo.estado !== 'muerto' && Cangrejo.estado !== 'dormido') {
    Cangrejo.grupo.updateMatrixWorld(true);
    hitboxes.push(Cangrejo.hitbox);
  }

  if (NIVEL === 3) {
    const hb3 = obtenerHitboxesNivel3();
    for (let i = 0; i < hb3.length; i++) hitboxes.push(hb3[i]);
  }

  if (NIVEL === 4) {
    const hb4 = obtenerHitboxesNivel4();
    for (let i = 0; i < hb4.length; i++) hitboxes.push(hb4[i]);
  }

  raycaster.setFromCamera({ x: 0, y: 0 }, camara);
  raycaster.far = w.cfg.alcance;
  const objetivos = Escenario.mallas.concat(hitboxes);
  const impactos = raycaster.intersectObjects(objetivos, false);

  if (impactos.length > 0 && impactos[0].object.userData.jefe) {
    danarJefe(w.id);
    sonidos.tono(150, 0.1, 'sawtooth');
  } else if (impactos.length > 0 && impactos[0].object.userData.cangrejo) {
    golpearCangrejo(w.id, impactos[0].point);
  } else if (impactos.length > 0 && impactos[0].object.userData.n4) {
    golpearNivel4(impactos[0].object, w.id);
  } else if (impactos.length > 0 && impactos[0].object.userData.coloso) {
    golpearColoso(impactos[0].object, w.id);
  } else if (impactos.length > 0 && impactos[0].object.userData.zombi) {
    const res = danarZombi(impactos[0].object.userData.zombi, w.id);
    if (res === 'inmune') {
      sonidos.tono(900, 0.06, 'triangle');
      mostrarAviso(NIVEL === 2 ? 'Solo muere con escopeta' : 'Este zombi solo muere con escopeta');
    } else {
      sonidos.tono(180, 0.1, 'sawtooth');
      if (res === 'muerto' && NIVEL === 2) alMatarMonstruoNivel2(impactos[0].object.userData.zombi);
    }
  }
}

// actualizar hud
function actualizarHUD() {
  const w = obtenerArmaActual();
  if (w) {
    obtenerEl('wname').textContent = w.cfg.nombre;
    obtenerEl('acount').textContent = municionInfinita() ? '∞' : w.balas;
    obtenerEl('acount').className = (!municionInfinita() && w.balas <= 0) ? 'empty' : '';
  }
  if (NIVEL === 4) {
    obtenerEl('kills').textContent = Nivel4.orbes.length;
    obtenerEl('dist').textContent = formatoTiempoNivel4();
    return;
  }
  if (NIVEL === 3) {
    obtenerEl('kills').textContent = Nivel3.eliminados;
    obtenerEl('dist').textContent = Math.max(0, Math.round(jugador.pos.z - CFG.NIVEL3.zIglesia));
    return;
  }
  if (NIVEL === 2) {
    obtenerEl('kills').textContent = Zombis.eliminados;
    obtenerEl('dist').textContent = Math.max(0, Math.round(jugador.pos.z - CFG.NIVEL2.zArena));
    return;
  }
  obtenerEl('kills').textContent = Zombis.eliminados + '/' + Zombis.lista.length;
  const ext = CFG.EXTRACCION;
  const dist = Math.max(0, Math.round(Math.hypot(jugador.pos.x - ext.x, jugador.pos.z - ext.z) - ext.radio));
  obtenerEl('dist').textContent = ext.activa ? dist : '---';
}

function terminarJuego(victoria, zombi, motivo) {
  estadoJuego = victoria ? 'ganado' : 'perdido';
  document.exitPointerLock();
  sonidos.detenerMusica();
  if (NIVEL === 4) cerrarNivel4(victoria);

  // fin del nivel 4 (jefe final): epilogo y pantalla de cierre
  if (victoria && NIVEL === 4) {
    guardado.juegoCompletado = true;
    escribirGuardado(guardado);
    mostrarFinalNivel4('Orbes destruidos: ' + Nivel4.orbesDestruidos + '\nDemonios abatidos: ' + Nivel4.demoniosMuertos + '\nAzrakel ha sido derrotado.');
    return;
  }

  // fin del nivel 3: de momento termina aqui
  if (victoria && NIVEL === 3) {
    mostrarFinalNivel3('Colosos abatidos: ' + Nivel3.eliminados + '\nHas llegado a la iglesia.');
    return;
  }

  // fin del nivel 2: historia del capitulo 3 y paso al nivel 3
  if (victoria && NIVEL === 2) {
    const stats = 'Criaturas eliminadas: ' + Zombis.eliminados + '\nCangrejo gigante derrotado.';
    mostrarFinalNivel2(stats);
    return;
  }

  if (victoria) {
    const total = Zombis.lista.length;
    guardado.ganado = true;
    delete guardado.infinitaSiguiente;
    escribirGuardado(guardado);

    let stats = 'Zombis eliminados: ' + Zombis.eliminados + '/' + total;
    // historia del siguiente capitulo (js/menu.js)
    mostrarFinalNivel(stats);
  } else {
    efectoPantalla('golpe');
    if (zombi) cambiarAnimacionZombi(zombi, 'smash');
    mostrarPantalla('GAME OVER', (motivo || (NIVEL === 4 ? 'El principe demonio te destruyo.' : NIVEL === 3 ? 'Un coloso te aplasto.' : NIVEL === 2 ? 'Las criaturas del mar te atraparon.' : 'Un zombi te atrapo.')) + ' Haz clic para reiniciar.', 'danger');
  }
}

// Bucle 
const reloj = new THREE.Clock();

function actualizar(dt) {
  tiempoTotal += dt;

  const adelante = (teclas['KeyW'] ? 1 : 0) - (teclas['KeyS'] ? 1 : 0);
  const derecha = (teclas['KeyD'] ? 1 : 0) - (teclas['KeyA'] ? 1 : 0);

  const mx = -Math.sin(jugador.yaw) * adelante + Math.cos(jugador.yaw) * derecha;
  const mz = -Math.cos(jugador.yaw) * adelante - Math.sin(jugador.yaw) * derecha;
  const largo = Math.hypot(mx, mz);
  estaMoviendo = largo > 0;

  if (estaMoviendo) {
    const vel = CFG.JUGADOR.velocidad * (NIVEL === 2 ? factorVelocidadNivel2(jugador.pos) : 1);
    jugador.pos.x += (mx / largo) * vel * dt;
    jugador.pos.z += (mz / largo) * vel * dt;
  }

  resolverColisionCirculo(jugador.pos, CFG.JUGADOR.radio);
  if (NIVEL === 4) resolverColisionesNivel4(jugador.pos, CFG.JUGADOR.radio);

  const balanceo = estaMoviendo ? Math.sin(tiempoTotal * 9) * 0.03 : 0;
  camara.position.set(jugador.pos.x, CFG.JUGADOR.alturaOjos + balanceo, jugador.pos.z);
  camara.rotation.set(jugador.pitch, jugador.yaw, 0);

  actualizarArmas(dt, estaMoviendo, tiempoTotal);

  const atrapado = actualizarZombis(dt, jugador.pos);
  if (atrapado) {
    terminarJuego(false, atrapado);
    return;
  }
  if (actualizarJefe(dt, jugador.pos, escena)) {
    terminarJuego(false);
    return;
  }
  if (NIVEL === 2) {
    actualizarNivel2(dt, jugador.pos);
    actualizarCajasCangrejo(dt, escena);
    const resCangrejo = actualizarCangrejo(dt, jugador.pos, escena);
    if (resCangrejo === 'muerte') {
      terminarJuego(false, null, 'Las pinzas del cangrejo gigante te aplastaron.');
      return;
    }
    if (resCangrejo === 'victoria') {
      terminarJuego(true);
      return;
    }
  }

  if (NIVEL === 4) {
    const res4 = actualizarNivel4(dt, jugador.pos);
    if (res4 === 'muerte') {
      terminarJuego(false, null, Nivel4.motivo);
      return;
    }
    if (res4 === 'victoria') {
      terminarJuego(true);
      return;
    }
  }

  if (NIVEL === 3) {
    const res3 = actualizarNivel3(dt, jugador.pos);
    if (res3 === 'muerte') {
      terminarJuego(false, null, 'Un coloso te aplasto.');
      return;
    }
    if (res3 === 'victoria') {
      terminarJuego(true);
      return;
    }
  }

  for (let i = 0; i < puertas.length; i++) {
    const p = puertas[i];
    if (!p.abierta && jugador.pos.z < p.z) {
      p.abierta = true;
      const cant = generarOleada(escena, p, jugador.pos);
      mostrarAviso('Han aparecido ' + cant + ' zombis mas adelante');
    }
  }

  for (let i = cajasMunicion.length - 1; i >= 0; i--) {
    const c = cajasMunicion[i];
    c.malla.rotation.y += dt * 2;
    c.giro.position.y = 0.6 + Math.sin(tiempoTotal * 2 + i) * 0.06;

    if (Math.hypot(jugador.pos.x - c.malla.position.x, jugador.pos.z - c.malla.position.z) < 1.4) {
      const extra = CFG.MUNICION_CAJA[c.tipo];
      Armas.lista[c.tipo].balas += extra;
      escena.remove(c.malla);
      cajasMunicion.splice(i, 1);
      sonidos.tono(660, 0.15, 'sine');
      mostrarAviso('+' + extra + ' balas de ' + CFG.ARMAS[c.tipo].nombre.toLowerCase());
    }
  }

  const ext = CFG.EXTRACCION;
  if (ext.activa && Math.hypot(jugador.pos.x - ext.x, jugador.pos.z - ext.z) < ext.radio) {
    terminarJuego(true);
  }

  actualizarHUD();
}

function animar() {
  requestAnimationFrame(animar);
  const dt = Math.min(reloj.getDelta(), 0.05);

  if (estadoJuego === 'jugando') {
    actualizar(dt);
  } else if (estadoJuego === 'perdido') {
    for (let i = 0; i < Zombis.lista.length; i++) {
      if (Zombis.lista[i].estado !== 'muerto') {
        Zombis.lista[i].mixer.update(dt);
      }
    }
    if (Jefe.mixer && Jefe.estado !== 'muerto') Jefe.mixer.update(dt);
    if (Cangrejo.mixer && Cangrejo.estado !== 'muerto') Cangrejo.mixer.update(dt);
    if (NIVEL === 3) animarColososPerdido(dt);
    if (NIVEL === 4) animarNivel4Perdido(dt);
  }
  if (NIVEL === 4 && estadoJuego === 'pausado') pausarMusicaNivel4();

  renderizador.clear();
  renderizador.render(escena, camara);
  renderizador.clearDepth();
  renderizador.render(escenaArmas, camaraArmas);
}

animar();
