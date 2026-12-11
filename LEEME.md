# Juegos de Mami (PWA)

Pantalla de inicio con todos los juegos, instalable en tablet o móvil, a pantalla completa y con funcionamiento sin conexión.

## Cómo probarlo en el ordenador
Una PWA necesita servirse por web (no vale abrir el archivo con doble clic):

    cd games_mami
    python -m http.server 8000
    # abrir http://localhost:8000

## Cómo instalarlo en la tablet o el móvil
1. Sube **toda esta carpeta** a un hosting con HTTPS (GitHub Pages, Netlify, Cloudflare Pages… son gratuitos; en Netlify basta con arrastrar la carpeta).
2. Abre la dirección en la tablet.
   - **Android (Chrome):** botón «⬇️ Instalar» de la pantalla de inicio, o menú ⋮ → *Instalar aplicación*.
   - **iPad/iPhone (Safari):** Compartir → *Añadir a pantalla de inicio*.
3. Abre el icono: se ve a pantalla completa y sin bordes. Tras la primera carga funciona sin internet.

Dentro de un juego, el botón redondo con la casita (arrastrable) abre el menú: seguir, empezar de nuevo, pantalla completa o volver al inicio.

## Añadir un juego nuevo
1. Crea una carpeta en `games/`, por ejemplo `games/mi-juego/`, y copia dentro el juego (debe tener un `index.html`).
   - Usa **rutas relativas** (`img/a.png`, no `/img/a.png`) y no dependas de internet (fuentes, librerías…).
   - Para pantallas táctiles, usa eventos `touch`/`pointer` (el arrastrar y soltar HTML5 no funciona bien en móviles).
2. Crea `games/mi-juego/game.json`:

       {
         "title": "Mi juego",
         "description": "Frase corta",
         "icon": "img/icono.png",
         "emoji": "🎲",
         "color": "#16a34a",
         "order": 3,
         "exclude": ["README.md", "capturas/*"]
       }

   (`icon`, `order` y `exclude` son opcionales; `entry` por defecto es `index.html`.)
3. Ejecuta `python build.py` (o doble clic en `actualizar.bat` en Windows).
   Esto actualiza `games.json` y la lista de archivos para uso sin conexión.
4. Vuelve a subir la carpeta. Los dispositivos se actualizan solos la próxima vez que se abra la app con internet.

### Juegos de una web externa
Si un juego está en internet y no tienes sus archivos, crea `games/<nombre>/game.json` con `"url": "https://..."` (sin más archivos).
Se abre dentro de la app, pero **necesita conexión** y la web debe permitir mostrarse dentro de otra página.
Para que funcione sin internet, guarda la web completa (o su carpeta compilada) en `games/<nombre>/` y quita `url`.
Ejemplo: `games/10block/game.json`.

### Juegos hechos con Vue/React/Vite
Hay que compilarlos primero (`npm run build`) con la opción `base: "./"` y copiar el contenido de `dist/` a `games/<nombre>/`.
Ejemplo: `originales/yulegeyu-master` → `games/pez-tras-pez` (traducido al español y sin rastreadores).

## Estructura
    index.html, app.css, app.js   pantalla de inicio y reproductor
    manifest.webmanifest, sw.js   instalación y modo sin conexión
    build.py, actualizar.bat      regenera games.json y precache.js
    games/<juego>/                cada juego + su game.json
    icons/                        iconos de la app
