# Hitster Web — Un Solo Celular

Juego musical por turnos (pass & play): suena una canción sin mostrar el título y el jugador
en turno debe ubicarla en su línea de tiempo según el año. Gana quien junte primero las cartas
de la meta.

## Cómo jugar
1. Elige el modo y la meta de cartas, y agrega a los jugadores.
2. El jugador en turno toca **▶ Escuchar** (sin mirar la pantalla de los demás).
3. Toca el hueco de la línea de tiempo donde crees que va la canción.
4. Los rivales pueden registrar un **robo** gastando 1 ficha y apostando otro hueco.
5. **Revelar canción**: aparece el año, título y artista. Recién ahí se marca si dijeron bien
   el título y artista (✅ Acertaron / ❌ Se equivocaron; en Experto también el año exacto)
   y se toca **Confirmar**. La posición en la línea de tiempo se revisa sola con el año.
   Si acertaste te quedas la carta; si no, el primer robo correcto se la lleva.

Si un video está bloqueado para reproducirse en la página, aparece un botón para abrirlo en
YouTube (que lo abra alguien que no esté adivinando, porque muestra el título) o para pasar
gratis a otra canción.

### Modos
- **Original**: basta con la posición. Acertar título y artista da +1 ficha (máx. 5).
- **Pro**: además de la posición hay que acertar título y artista.
- **Experto**: Pro + año exacto.
- **Cooperativo**: una sola línea de tiempo para todo el equipo y 5 fichas; cada fallo cuesta 1 ficha.

Fichas: cambiar canción (-1), canjear carta automática (-3), robar (-1).
La partida se guarda sola en el navegador y se puede continuar.

## Mazos
En la configuración puedes elegir el mazo:
- **Chile 🇨🇱**: 49 temas chilenos, de Cecilia (1964) a Kidd Voodoo (2026)
- **Original 🌎**: 79 éxitos internacionales de 1975 a 2023

## Canciones
Edita `songs.js` (internacional) o `songs-chile.js` (chilenas) para agregar o corregir canciones (`youtubeId` es el código del enlace
`youtube.com/watch?v=CODIGO`). Si un video no se puede incrustar, el juego muestra un botón
para pasar gratis a otra canción.

## Publicar en GitHub Pages
Settings → Pages → *Build and deployment* → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
Quedará en `https://joseph-sl.github.io/Hitster/`.
