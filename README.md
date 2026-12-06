# Hitster Web — Un Solo Celular

Juego musical por turnos (pass & play): suena una canción sin mostrar el título y el jugador
en turno debe ubicarla en su línea de tiempo según el año. Gana quien junte primero las cartas
de la meta (todos con la misma cantidad de turnos).

## Cómo jugar
Un solo celular que se va pasando: lo tiene el jugador (o equipo) en turno. El título y el año
no aparecen hasta revelar, así que no hay trampa.

1. Elige o crea el **grupo de jugadores**, las categorías, las épocas, el modo y la meta de cartas.
2. Aparece **"Pásale el celular a …"**: el jugador en turno toca **Estoy listo**.
3. Toca **▶ Escuchar** y dice en voz alta el título y el artista, si se atreve.
4. Toca el hueco de su línea de tiempo donde cree que va la canción.
5. Los rivales pueden gritar **"¡HITSTER!"** y registrar un **robo**: gastan 1 ficha y apuestan
   a otro hueco (el robo es solo por la posición/año). En la configuración eliges si pueden robar
   **varios** por turno (oficial: cada uno en otro hueco, en el orden en que gritaron) o **solo uno**
   (el primero que grite "¡HITSTER!").
6. **Revelar canción**: se ve el año, título y artista. La posición se revisa sola.
7. Se marca quién acertó el título y el artista. En la configuración eliges la regla:
   - **Cualquiera puede decirlo primero**: se marca el jugador en turno, un rival o nadie.
   - **Solo el jugador en turno** (como el original): se marca ✅ Acertó / ❌ Se equivocó.
   En modo Experto también si el jugador en turno dijo el año exacto. Luego **Confirmar**.
   - Si el jugador en turno ubicó bien, se queda la carta; si no, el primer robo correcto se la lleva.
   - Quien dijo primero el título y artista gana +1 ficha (en Pro/Experto, el jugador en turno
     lo necesita para quedarse la carta y no gana ficha; un rival que lo diga sí gana +1).

Si un video está bloqueado para reproducirse en la página, aparece un botón para abrirlo en
YouTube o Spotify (que lo abra alguien que no esté adivinando, porque muestra el título) o para pasar
gratis a otra canción. Al revelar, la canción se puede abrir en YouTube, YouTube Music o Spotify.

### Fin de la partida
Todos juegan la misma cantidad de turnos: cuando alguien llega a la meta se termina la ronda
(juegan los que faltan hasta volver a quien empezó). Gana el que tenga más cartas. Si varios
empatan, hay **desempate**: siguen solo ellos, una canción cada uno por ronda, hasta que al final
de una ronda uno tenga más cartas (o sea, hasta que uno se equivoque y el otro no).

### Modos
- **Original**: basta con la posición. Decir primero el título y artista da +1 ficha (máx. 5).
- **Pro**: además de la posición hay que acertar título y artista.
- **Experto**: Pro + año exacto.
- **Cooperativo**: una sola línea de tiempo para todo el equipo y 5 fichas; cada fallo cuesta 1 ficha.

Fichas: cambiar canción (-1), robar (-1) y **comprar carta (-3)**: te quedas con la canción
que suena sin adivinar y se coloca sola en el lugar correcto. Toca **?** en el juego para ver la ayuda.

Meta de cartas: 5, 6, 8, 10 (oficial), 12, 15 o personalizada (3 a 40).

## Grupos
Cada grupo (por ejemplo "Equipo A vs Equipo B") queda guardado en el celular:
- **Marcador**: cuántas partidas ganó cada uno (y empates / partidas cooperativas).
- **Sin repetir canciones**: el grupo no vuelve a escuchar canciones que ya salieron en sus
  partidas anteriores mientras queden nuevas; si se acaban, vuelven primero las más antiguas.
  Esto se cuenta por categoría: si de una ya escucharon todas, igual sigue saliendo mezclada
  con las demás (repitiendo las más antiguas) en proporción a su tamaño.
  En el historial se pueden "olvidar" las canciones escuchadas.
- **Pausar y continuar**: cada grupo puede tener una partida en pausa (Pausar / Continuar / Descartar).
  Las descartadas no cuentan en el marcador.
- **Exportar / Importar**: el grupo (con marcador, canciones escuchadas y partida en pausa) se
  guarda en un archivo o texto para abrirlo en otro celular. Si ya existía, se combinan.

El azar usa el generador criptográfico del navegador con Fisher–Yates. Antes, que se repitieran
canciones entre partidas era pura estadística (mazos chicos y sin historial); ahora lo evita el grupo.

## Categorías
Marca una o varias y se mezclan en un solo mazo. Las canciones repetidas entre categorías se
quitan solas (se comparan título y artista normalizados, no solo el video). También puedes
filtrar por **épocas** (≤50s … 2020s).

Desde las ediciones oficiales de HITSTER (solo canciones internacionales; títulos, años y
videos de [songseeker-hitster-playlists](https://github.com/andygruber/songseeker-hitster-playlists)):
🌎 Original (~790), ⭐ Original mainstream (79), 💿 Platinum (~480), ☀️ Summer Party (~330), 🥳 Celebración (~275),
🙈 Guilty Pleasures (~230), 🎸 Rock (~290), 🎬 Cine y TV (~130), 🎄 Navidad (~100).

Propias: 💃 Latino (~120), 🤘 Rock en español (38), 🇨🇱 Chile (64).
En total hay unas 2.180 canciones distintas.

## Transmitir a la TV
El botón **📺 Transmitir a la TV** (inicio) o **📺 TV** (en la partida) explica cómo duplicar la pantalla
en un Chromecast o Google TV desde Android, iPhone (con AirPlay o una app) o Chrome/Edge en el computador.
Se transmite la pantalla completa con el sonido; la página no se conecta sola al Chromecast porque las
canciones vienen de YouTube y no se pueden mandar a un receptor propio.

## Canciones
Edita `songs.js` (Original mainstream, también incluida en Original), `songs-chile.js`, `songs-latino.js` o `songs-rock-es.js` para agregar
o corregir canciones. `songs-oficial.js` tiene las de las ediciones oficiales en formato compacto (`youtubeId` es el código del enlace
`youtube.com/watch?v=CODIGO`). Si un video no se puede incrustar, el juego muestra un botón
para pasar gratis a otra canción.

## Publicar en GitHub Pages
Settings → Pages → *Build and deployment* → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
Quedará en `https://joseph-sl.github.io/Hitster/`.

Los archivos se cargan con `?v=...` en `index.html` para que el celular no use versiones viejas
guardadas en caché: cambia ese número cada vez que publiques cambios en `.js` o `.css`.
