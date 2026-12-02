# El Último Salmo

Videojuego de acción y terror en primera persona, desarrollado para navegador con HTML, CSS, JavaScript y Three.js.

El jugador debe sobrevivir a cuatro capítulos, explorar sus escenarios, recoger munición, combatir criaturas hostiles y derrotar a los jefes para completar la campaña.

## Demo

[Jugar El Último Salmo](https://benjaminramos-git.github.io/El-Ultimo-Salmo/)

## Características

- Campaña de cuatro capítulos con escenarios y encuentros distintos.
- Combate en primera persona con pistola y escopeta.
- Cajas que reponen munición: 6 balas para la pistola y 4 para la escopeta.
- Enemigos con reglas de combate diferentes y jefes por capítulo.
- HUD con información de partida, arma y munición.
- Pantallas de menú, pausa, victoria y derrota.

### Capítulos

1. **Zona de contención:** calles, laberinto, oleadas de zombis, jefe y zona de extracción.
2. **Mar de los condenados:** escenario marino, criaturas hostiles y combate contra un cangrejo gigante.
3. **Pueblo:** recorrido por un pueblo con enfrentamientos contra colosos.
4. **Combate final:** arena y enfrentamiento contra el príncipe demonio.

## Controles

| Acción | Control |
| --- | --- |
| Moverse | `W`, `A`, `S`, `D` |
| Apuntar | Movimiento del mouse |
| Disparar | Clic izquierdo |
| Seleccionar pistola | `1` |
| Seleccionar escopeta | `2` |
| Pausar | `Esc` |
| Reanudar | Clic en la pantalla de pausa |

El juego solicita capturar el puntero para permitir apuntar con el mouse.

## Requisitos

- Computadora de escritorio con un navegador compatible con WebGL.
- Conexión a Internet para cargar Three.js y las fuentes externas.
- Un servidor HTTP local para ejecutar el proyecto desde los archivos.

No se necesita instalar paquetes de npm.

## Cómo ejecutar localmente

### Opción A: Visual Studio Code y Live Server

1. Descarga o clona este repositorio.
2. Abre la carpeta del proyecto en Visual Studio Code.
3. Si no tienes Live Server, instálalo desde la sección de extensiones.
4. Selecciona **Go Live** en la barra inferior.
5. El juego se abrirá en el navegador.

### Opción B: Python

1. Descarga o clona este repositorio.
2. Abre una terminal dentro de la carpeta que contiene `index.html`.
3. Ejecuta:

   ```bash
   python -m http.server 8000
   ```

4. Abre [http://localhost:8000](http://localhost:8000) en el navegador.
5. Mantén la terminal abierta mientras juegas.

## Tecnologías

- HTML5
- CSS3
- JavaScript
- Three.js r128
- WebGL
- GLTFLoader y SkeletonUtils
- Modelos 3D en formato GLB
- Audio MP3

## Estructura del proyecto

```text
El-Ultimo-Salmo/
├── audio/
├── css/
│   └── style.css
├── js/
│   ├── boss.js
│   ├── cangrejo.js
│   ├── config.js
│   ├── historia.js
│   ├── level.js
│   ├── main.js
│   ├── menu.js
│   ├── nivel2.js
│   ├── nivel3.js
│   ├── nivel4.js
│   ├── props.js
│   ├── weapons.js
│   └── zombies.js
├── models/
├── textures/
├── CREDITS.md
├── index.html
└── README.md
```

## Recursos y créditos

Los créditos disponibles para los modelos 3D están en [`CREDITS.md`](CREDITS.md). Revisa la procedencia y las condiciones de uso de cada recurso antes de reutilizarlo.

El modelo `ophanim_angel.glb` no está incluido en el repositorio. Los orbes del combate final se generan mediante geometría y materiales de Three.js.

## Proyecto académico

Desarrollado como proyecto de Computación Gráfica y Visual.
