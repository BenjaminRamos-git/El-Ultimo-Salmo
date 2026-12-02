# Operacion Extraccion - Juego FPS 3D

Evaluacion T3 de Computacion Grafica y Visual. Es un videojuego de disparos en primera persona desarrollado en HTML5, CSS y Three.js donde el jugador debe atravesar una callejon con obstaculos infestado de zombis, recoger municion y cruzar un laberinto, derrotar al jefe final y llegar hasta la zona de extraccion, que se activa al vencerlo.

## Estructura de archivos

- `index.html`: Pagina principal, interfaz del jugador (HUD) y carga de Three.js desde CDN.
- `css/style.css`: Estilos visuales de la mira, contadores y pantallas de inicio o pausa.
- `js/config.js`: Configuracion general de dificultad, posiciones de zombis, armas y objetos.
- `js/level.js`: Construccion del mapa, paredes, luces y sistema de colisiones.
- `js/props.js`: Carga y colocacion de autos, barreras, cadaveres y cajas de municion.
- `js/weapons.js`: Control de armas en primera persona, animaciones y cambio de equipo.
- `js/zombies.js`: Comportamiento, estados de persecucion y animaciones de los zombis.
- `js/menu.js` y `js/historia.js`: menu de inicio, textos de historia (intro del capitulo 1 y cierre al derrotar al jefe) y pantalla de continuara.
- `js/nivel2.js`: Nivel 2 (mar de los condenados): agua que ralentiza, rocas, monstruos marinos que aparecen sin parar y arena final. Se abre con `index.html?nivel=2`.
- `js/cangrejo.js`: jefe del nivel 2 (cangrejo gigante: dano solo por la espalda, ataques de pinza con zona roja y pilares de cobertura).
- `js/boss.js`: Jefe final de la sala al final del laberinto (barra de vida, persecucion, golpe e invocacion de zombis).
- `js/main.js`: Camara en primera persona, disparos por raycasting y bucle principal.
- `textures/`: Carpeta con la imagen de fondo para los extremos del nivel (`fondo_extremos.png`).
- `models/`: Carpeta con los modelos 3D en formato GLB de las armas, zombis, cajas y obstaculos.
- `audio/`: Carpeta con los efectos de sonido de los disparos en formato MP3.

## Instrucciones para ejecutar el proyecto

Por politicas de seguridad del navegador (bloqueo CORS), el proyecto debe ejecutarse obligatoriamente usando un servidor local.

1. Abre Visual Studio Code en la carpeta del proyecto.
2. Abre la terminal integrada (Ctrl + Shift + `) o una consola en esa ruta.
3. Inicia un servidor local ejecutando el comando:
   python -m http.server 8000
4. Abre tu navegador web e ingresa a la direccion:
   http://localhost:8000

(Tambien se puede usar la extension Live Server de VS Code haciendo clic en "Go Live").
Yo use la extension Live Server para mayor comodidad.

## Controles del juego

- Moverse: Teclas W, A, S, D
- Apuntar: Movimiento del mouse 
- Disparar: Clic izquierdo
- Cambiar arma: Tecla 1 (Pistola) y Tecla 2 (Escopeta)
- Pausar: Tecla Esc

## Reglas basicas

- Cada zombi necesita 2 disparos para ser eliminado. Los zombis especiales solo reciben dano con la escopeta.
- Al cruzar las puertas del recorrido aparecen nuevas oleadas de zombis.
- Debes de recoger las cajas de municion para poder tener mas balas.
- El objetivo es llegar al circulo verde de extraccion al final del mapa sin que los zombis te atrapen.
- Hay un easter egg y plus en la siguiente partida si eliminas a todos los zombis y ganas.