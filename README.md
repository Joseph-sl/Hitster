# Hitster Web — Un Solo Celular

Juego musical por turnos (pass & play): suena una canción sin mostrar el título y el jugador
en turno debe ubicarla en su línea de tiempo según el año. Gana quien junte primero las cartas
de la meta.

## Cómo jugar
Un solo celular que se va pasando: lo tiene el jugador (o equipo) en turno. El título y el año
no aparecen hasta revelar, así que no hay trampa.

1. Elige el mazo, el modo y la meta de cartas, y agrega a los jugadores.
2. Aparece **"Pásale el celular a …"**: el jugador en turno toca **Estoy listo**.
3. Toca **▶ Escuchar** y dice en voz alta el título y el artista, si se atreve.
4. Toca el hueco de su línea de tiempo donde cree que va la canción.
5. Los rivales pueden gritar **"¡HITSTER!"** y registrar un **robo**: gastan 1 ficha y apuestan
   a otro hueco (el robo es solo por la posición/año).
6. **Revelar canción**: se ve el año, título y artista. La posición se revisa sola.
7. Se marca quién acertó el título y el artista. En la configuración eliges la regla:
   - **Cualquiera puede decirlo primero**: se marca el jugador en turno, un rival o nadie.
   - **Solo el jugador en turno** (como el original): se marca ✅ Acertó / ❌ Se equivocó.
   En modo Experto también si el jugador en turno dijo el año exacto. Luego **Confirmar**.
   - Si el jugador en turno ubicó bien, se queda la carta; si no, el primer robo correcto se la lleva.
   - Quien dijo primero el título y artista gana +1 ficha (en Pro/Experto, el jugador en turno
     lo necesita para quedarse la carta y no gana ficha; un rival que lo diga sí gana +1).

Si un video está bloqueado para reproducirse en la página, aparece un botón para abrirlo en
YouTube (que lo abra alguien que no esté adivinando, porque muestra el título) o para pasar
gratis a otra canción.

### Modos
- **Original**: basta con la posición. Decir primero el título y artista da +1 ficha (máx. 5).
- **Pro**: además de la posición hay que acertar título y artista.
- **Experto**: Pro + año exacto.
- **Cooperativo**: una sola línea de tiempo para todo el equipo y 5 fichas; cada fallo cuesta 1 ficha.

Fichas: cambiar canción (-1), canjear carta automática (-3), robar (-1).
La partida se guarda sola en el navegador y se puede continuar.

## Categorías
En la configuración marcas una o varias categorías y se mezclan en un solo mazo
(las canciones repetidas se quitan solas):
- **🇨🇱 Chile**: 49 temas chilenos, de Cecilia (1964) a Kidd Voodoo (2026)
- **🌎 Original**: 79 éxitos internacionales de 1975 a 2023
- **💃 Latino**: 55 temas latinos, de Ritchie Valens (1958) a Peso Pluma (2023)

## Canciones
Edita `songs.js` (Original), `songs-chile.js` (Chile) o `songs-latino.js` (Latino) para agregar o corregir canciones (`youtubeId` es el código del enlace
`youtube.com/watch?v=CODIGO`). Si un video no se puede incrustar, el juego muestra un botón
para pasar gratis a otra canción.

## Publicar en GitHub Pages
Settings → Pages → *Build and deployment* → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
Quedará en `https://joseph-sl.github.io/Hitster/`.
