// menu de inicio, pantallas de historia y cierre del nivel
(function () {
  const $ = function (id) { return document.getElementById(id); };
  let temporizador = null;

  $('menu').addEventListener('click', function () {
    sonidos.iniciar();
    if (estadoJuego !== 'jugando') sonidos.iniciarMusicaMenu();
  }, { once: true });

  function ir(id) {
    const pantallas = document.querySelectorAll('#menu .pantalla');
    for (let i = 0; i < pantallas.length; i++) pantallas[i].classList.toggle('activa', pantallas[i].id === id);
  }

  function clic() {
    sonidos.iniciar();
    sonidos.tono(90, 0.12, 'sawtooth', 0.1);
  }

  // muestra un texto de historia parrafo a parrafo; clic sobre el texto lo muestra completo
  function mostrarHistoria(clave, alContinuar) {
    const h = HISTORIA[clave];
    const texto = $('historia-texto');
    $('historia-titulo').textContent = h.titulo;
    texto.innerHTML = '';
    clearTimeout(temporizador);

    const items = h.parrafos.map(function (t) {
      const p = document.createElement('p');
      p.textContent = t;
      if (t.charAt(0) === '«') p.className = 'nota';
      else if (t === '…') p.className = 'puntos';
      texto.appendChild(p);
      return p;
    });

    let i = 0;
    function siguiente() {
      if (i >= items.length) return;
      const p = items[i++];
      p.classList.add('visible');
      texto.scrollTop = texto.scrollHeight;
      temporizador = setTimeout(siguiente, 700 + p.textContent.length * 14);
    }
    texto.onclick = function () {
      clearTimeout(temporizador);
      items.forEach(function (p) { p.classList.add('visible'); });
      i = items.length;
      texto.scrollTop = texto.scrollHeight;
    };
    $('btn-historia').onclick = function () {
      clearTimeout(temporizador);
      clic();
      alContinuar();
    };
    sonidos.iniciarMusicaMenu();
    ir('pantalla-historia');
    siguiente();
  }

  function empezarPartida() {
    sonidos.iniciar();
    renderizador.domElement.requestPointerLock();
  }

  $('btn-jugar').onclick = function () {
    clic();
    let yaVista = false;
    try { yaVista = sessionStorage.getItem('salmoIntroVista') === '1'; } catch (e) {}
    if (yaVista || NIVEL >= 2) { empezarPartida(); return; }
    mostrarHistoria('intro', function () {
      try { sessionStorage.setItem('salmoIntroVista', '1'); } catch (e) {}
      empezarPartida();
    });
  };
  $('btn-controles').onclick = function () { clic(); ir('pantalla-controles'); };
  $('btn-volver').onclick = function () { clic(); ir('pantalla-principal'); };
  $('btn-reiniciar').onclick = function () { location.href = location.pathname; };

  // el menu se oculta cuando el puntero queda capturado (empieza la partida)
  document.addEventListener('pointerlockchange', function () {
    if (document.pointerLockElement && estadoJuego !== 'ganado') $('menu').style.display = 'none';
  });
  document.addEventListener('pointerlockerror', function () { $('menu').style.display = 'none'; });

  // habilita JUGAR cuando terminan de cargar los modelos
  const espera = setInterval(function () {
    if (estadoJuego === 'listo') {
      $('btn-jugar').disabled = false;
      $('btn-jugar').textContent = 'JUGAR';
      clearInterval(espera);
    }
  }, 150);

  // en el nivel 2 el menu muestra el capitulo 2 y JUGAR empieza directo (la historia ya se leyo al acabar el nivel 1)
  if (NIVEL === 2) {
    document.querySelector('#pantalla-principal .sub').textContent = 'Capítulo 02 — Mar de los condenados';
  }
  if (NIVEL === 3) {
    document.querySelector('#pantalla-principal .sub').textContent = 'Capítulo 03 — El pueblo de los olvidados';
  }
  if (NIVEL === 4) {
    document.querySelector('#pantalla-principal .sub').textContent = 'Capítulo 04 — La iglesia del príncipe demonio';
  }

  // al llegar a la extraccion: historia del siguiente capitulo y pantalla de cierre
  window.mostrarFinalNivel = function (estadisticas) {
    $('menu').style.display = 'flex';
    // al terminar el texto se abre el nivel 2
    mostrarHistoria('fin', function () {
      location.href = location.pathname + '?nivel=2';
    });
  };

  window.mostrarFinalNivel2 = function (estadisticas) {
    $('menu').style.display = 'flex';
    // al terminar el texto se abre el nivel 3
    mostrarHistoria('fin2', function () {
      location.href = location.pathname + '?nivel=3';
    });
  };

  // fin del nivel 4 (jefe final): epilogo de cierre y pantalla final con estadisticas
  window.mostrarFinalNivel4 = function (estadisticas) {
    $('menu').style.display = 'flex';
    mostrarHistoria('fin4', function () {
      $('btn-historia').textContent = 'CONTINUAR'; // restaura el texto por defecto
      $('continuara-stats').style.whiteSpace = 'pre-line';
      $('continuara-stats').textContent = estadisticas || '';
      ir('pantalla-continuara');
    });
    $('btn-historia').textContent = 'FINALIZAR';
  };

  window.mostrarFinalNivel3 = function () {
    $('menu').style.display = 'flex';
    mostrarHistoria('fin3', function () {
      location.href = location.pathname + '?nivel=4';
    });
  };

  // selector de capitulos (se desbloquea al completar el nivel 4)
  if (guardado && guardado.juegoCompletado) {
    const btnCap = $('btn-capitulos');
    if (btnCap) {
      btnCap.style.display = 'inline-block';
      btnCap.onclick = function () { clic(); ir('pantalla-capitulos'); };
    }
  }

  if ($('btn-volver-capitulos')) {
    $('btn-volver-capitulos').onclick = function () { clic(); ir('pantalla-principal'); };
  }

  const botonesCap = document.querySelectorAll('.btn-cap');
  for (let i = 0; i < botonesCap.length; i++) {
    botonesCap[i].onclick = function () {
      clic();
      const n = this.getAttribute('data-nivel');
      location.href = n === '1' ? location.pathname : location.pathname + '?nivel=' + n;
    };
  }
})();
