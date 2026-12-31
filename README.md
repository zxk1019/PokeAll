# PokeAll · Pokédex en 中 / EN / ES

Web de información Pokémon en chino (simplificado), inglés y español. Todo sale solo en el idioma elegido. Se puede instalar en el móvil como una app (PWA) y funciona sin internet una vez abierta.

**Web: https://zxk1019.github.io/PokeAll/**

## Qué tiene

- **Pokédex**: las 1025 especies y sus formas (Mega, Gigamax, regionales…), con filtros por generación, tipo y categoría y orden por estadísticas. La **búsqueda avanzada** filtra también por habilidad, por movimientos que aprende (hasta 4 a la vez) y por el mínimo de cada estadística.
- **Ficha de cada Pokémon**: descripción, datos, habilidades, estadísticas, debilidades, árbol de evolución con sus condiciones, movimientos que aprende, objetos que lleva en estado salvaje, versión variocolor y su grito. Se puede **leer en voz alta** (nombre, categoría y descripción) y escuchar el nombre en cada idioma, con las voces del propio dispositivo.
- **Objetos**: lo que hace cada uno, a quién hace evolucionar, qué movimiento enseña cada MT y quién lo lleva en estado salvaje.
- **Habilidades**: incluidas las **exclusivas** (de un solo Pokémon o de una sola línea evolutiva), separando las normales de las ocultas, con el **efecto detallado** (números, excepciones, cambios por generación).
- **Movimientos**: tipo, clase, potencia, precisión, PP y qué Pokémon los aprenden.
- **Tipos**: tabla de tipos y calculadora de debilidades para uno o dos tipos.
- **Naturalezas**: qué estadística sube y cuál baja, y qué sabores le gustan.
- **Traductor**: escribe cualquier nombre y te lo da en los 3 idiomas (con botón de copiar).
- **Comparar**: hasta 4 Pokémon lado a lado.
- **Equipos**: los que quieras, de 6 Pokémon cada uno, con su cobertura defensiva y ofensiva; se puede compartir con un enlace. A cada uno se le puede poner nivel, habilidad, objeto, teratipo, naturaleza, EV y movimientos, y copiar el equipo en el formato de texto de Pokémon Showdown.
- **Calculadora de daño**: el daño de los movimientos de un Pokémon contra otro (y al revés), con tiempo, campo, pantallas, cambios de estadísticas, estados y teracristalización. Los cálculos los hace [@smogon/calc](https://github.com/smogon/damage-calc) (MIT), la calculadora de Pokémon Showdown, con las reglas de la 9.ª generación. Se carga al abrir la calculadora o la configuración del equipo, y se guarda de fondo para que también vaya sin internet. Las formas que Showdown no tiene (tótems, Pikachu y Eevee compañero, algunas megas nuevas) no se pueden calcular.
- **Escáner**: haces una foto (o eliges una) y te dice qué Pokémon es, sin enviarla a ningún sitio, y lo guarda en tu Pokédex. Ver [cómo funciona](#el-escáner).
- **Tabla de velocidades**: la velocidad final de cada Pokémon y, si eliges el tuyo, a cuáles gana (con objeto, naturaleza, cambios de estadísticas, Viento Afín o parálisis).
- **Probabilidad de captura**: qué Ball conviene según la vida, el estado, el nivel y la situación, con la fórmula de Escarlata y Púrpura.
- **Comparador de tamaño**: hasta 5 Pokémon a escala al lado de una persona de tu altura.
- **Copiar nombres**: en Equipo y Favoritos, un botón copia una tabla con los nombres en chino, pinyin, inglés y español para pegarla en Excel.
- **Minijuegos**: «Sobre del día» (rasgas un sobre y salen 5 cartas, distintas cada día, que se guardan en tu álbum), «¿Quién es ese Pokémon?» (por la silueta, contestando en cualquier idioma o en pinyin), «¿De quién es este grito?», «¿Cuál tiene más?» (estadísticas, peso y altura), «Eficacia de tipos», «Pokémon secreto» (uno al día, el mismo para todos, con pistas), «Cuadrícula del día» (3×3 casillas con dos condiciones cada una) y «Tu top 10» (eliges entre dos hasta tener tus favoritos y guardas la imagen).
- **Mi cuenta** (opcional): con Google o con correo, los Pokémon escaneados, cartas, favoritos, equipos y rachas se guardan también en la cuenta y salen en cualquier aparato. Ver [cómo funciona](#las-cuentas).
- **Favoritos**, copia de seguridad, modo claro/oscuro y buscador global.

El buscador encuentra cosas en cualquier idioma, sin tildes, en pinyin (`pikaqiu` o `pkq`), por número (`#25`) y con erratas leves (`charmandr`) y con las palabras en otro orden (`charizard mega`).

## Cómo arrancarlo

Hace falta [Node.js](https://nodejs.org) 22.12 o más nuevo.

```bash
npm install
npm run dev
```

Y abrir http://localhost:5173

## Datos

Los datos salen de [PokeAPI](https://github.com/PokeAPI/pokeapi) (sus CSV). Ya están generados en `public/data/`, así que no hace falta hacer nada. Para actualizarlos cuando salga un juego nuevo:

```bash
npm run data
```

Ese comando hace dos cosas:

1. `scripts/download-data.mjs` descarga los CSV a `data-raw/` (no se sube a git).
2. `scripts/build-data.mjs` los convierte en JSON pequeños: escoge los textos más recientes de cada idioma, monta los árboles de evolución, calcula las habilidades exclusivas y crea el índice del buscador con el pinyin.

Al final te dice cuántos textos faltan. Si algo no está en tu idioma, la web lo enseña en otro y lo avisa.

### Miniaturas y colores

Cada Pokémon tiene su propio color, sacado de su ilustración. `scripts/art.mjs` crea los colores (`public/data/tones.json`) y las miniaturas de las listas (`public/thumbs/`, unos 11 KB cada una en vez de los 100-200 KB de la ilustración). Solo hay que volver a ejecutarlo si salen Pokémon nuevos:

```bash
node scripts/art.mjs
```

### Textos que no están en PokeAPI

PokeAPI no trae muchas descripciones de los juegos nuevos (sobre todo de Escarlata/Púrpura y Leyendas Z-A) en chino ni en español, y algunos objetos ni en inglés. Tampoco algunos nombres: formas (las megaevoluciones nuevas, los Pikachu disfrazados de ROZA…), lugares y regiones. Todo eso lo saca `scripts/fill-missing.mjs` de otras webs:

| Idioma | Web | Licencia |
| --- | --- | --- |
| Chino | [52poké Wiki](https://wiki.52poke.com) y, si no está, la [web oficial china](https://www.pokemon.cn) | CC BY-NC-SA 3.0 |
| Español | [WikiDex](https://www.wikidex.net) y, si no está, [Pokéos](https://www.pokeos.com) y la [Pokédex oficial](https://www.pokemon.com/es/pokedex) | CC BY-NC-SA 3.0 |
| Inglés | [Pokémon Database](https://pokemondb.net) y [Serebii](https://www.serebii.net) | — |

Solo se usan textos y nombres oficiales de los juegos. Si dos fichas tienen el mismo nombre oficial (la Ultra Ball normal y la de Leyendas: Arceus), detrás va entre paréntesis lo que las distingue. No se usan filtraciones, ni traducciones hechas por las wikis (en chino solo cuentan los juegos que salieron en chino, desde Sol/Luna), ni textos deducidos. Lo que nunca salió en un juego en chino no está en la web: 39 objetos de la 3.ª y 4.ª generación (cartas, Pase Tri, MO08...) y la región de Orre. El efecto detallado de las habilidades es la excepción: no es texto del juego sino la explicación que escriben 52poké (chino), WikiDex (español) y Pokémon Database o PokeAPI (inglés), y la web dice de dónde sale. Si una descripción no tiene texto oficial en chino en ningún juego ni web (pero el objeto sí salió en un juego en chino), se traduce a mano al chino simplificado en `data-extra/translations.json` y la web avisa de que es una traducción de PokeAll; hoy solo es el Estuche de MT. Si algo aún no es oficial, como las habilidades de algunas megaevoluciones nuevas, la web lo dice en vez de inventárselo.

Lo que encuentra se guarda en `data-extra/texts.json` (este sí se sube a git) y `build-data.mjs` lo usa solo para rellenar huecos: lo que trae PokeAPI siempre gana. En la web, debajo de esos textos sale de qué página vienen.

```bash
npm run data:extra             # busca solo lo que falta y vuelve a generar los JSON
npm run data:extra -- --force  # lo vuelve a buscar todo
```

Tarda unos minutos porque espera entre peticiones para no cargar las webs (Pokémon Database pide 2 segundos).

No hace falta tocar nada para que los móviles que ya tienen la app descarguen los datos nuevos: `npm run build` pone en `dist/sw.js` una versión sacada de los datos y la web (`scripts/sw-version.mjs`), y cuando algo cambia, la caché vieja se borra sola.

## Tecnología

| Parte | Qué uso | Por qué |
| --- | --- | --- |
| Frontend | React 19 + TypeScript + Vite | Lo más usado ahora mismo, arranca rápido y TypeScript avisa de los errores al escribir. |
| Router | Uno propio (`src/lib/router.tsx`) | Direcciones normales con el idioma delante: `/es/pokemon/6`. Los enlaces antiguos con `#` siguen funcionando. |
| Página de cada Pokémon | `scripts/pages.mjs` | Crea un archivo por página e idioma con su título, descripción, imagen y enlaces, para que Google y WhatsApp las vean por separado. El de cada Pokémon, objeto, movimiento y habilidad lleva dentro sus datos (`src/lib/page-data.ts`), así se ve sin esperar a los de toda la web. |
| Estilos | CSS normal con variables (`src/styles.css`) | Sin librerías; modo oscuro con las mismas variables. Las animaciones también son CSS (y View Transitions), y se apagan si el sistema pide menos movimiento. |
| Letra | [Anybody](https://github.com/etcetera-type/Anybody) (licencia OFL), incluida en la web | Es variable: el nombre de cada Pokémon se estrecha o se ensancha hasta llenar la pantalla. En chino se usa la letra del sistema. |
| Buscador | Propio (`src/lib/search.ts`) | Para que entienda pinyin, chino, tildes y erratas a la vez. |
| "Backend" | Script de Node que genera los JSON | Los datos de Pokémon casi no cambian, así que no hace falta un servidor: la web es estática, rápida y gratis de publicar. |
| Sin internet | Service worker propio (`public/sw.js`) | Guarda la web, los datos y las imágenes. |
| Guardado | `localStorage` | Favoritos, equipos, álbum, idioma, tema y récords y rachas de los minijuegos. Se puede guardar en un archivo desde Herramientas → Copia de seguridad. |
| Cuentas | [Firebase](https://firebase.google.com) (Authentication y Firestore, plan gratis) | No hace falta un servidor propio y entra con Google. Solo se descarga al abrir Mi cuenta o si hay sesión. |
| Pruebas | [Vitest](https://vitest.dev) (`npm test`) | Comprueban los datos, el buscador, la captura, la calculadora de daño, los juegos diarios y el escáner con fotos reales. |
| Publicación | GitHub Actions + GitHub Pages | Cada push a `main` pasa las pruebas, compila y publica la web sola. Si una prueba falla, no se publica. |

### El escáner

Todo pasa en el navegador: la foto no se envía a ningún servidor.

1. [SigLIP 2](https://huggingface.co/google/siglip2-base-patch32-256) (Google, licencia Apache 2.0), un modelo de visión de 64 MB, resume la foto en 768 números. Lo he afinado para que reconozca Pokémon, sobre todo figuras y peluches. Lo ejecuta [onnxruntime-web](https://onnxruntime.ai) (MIT), con la tarjeta gráfica (WebGPU) si se puede.
2. Un clasificador propio (`public/scan/versions-3.bin`, 2 MB) compara esos números con los de cada versión de cada Pokémon. Los dos se han entrenado con ilustraciones, cartas, fotos de figuras de [Kasadera](https://www.flickr.com/photos/42160904@N08/) (CC BY 2.0), modelos 3D fotografiados como si fueran figuras y fotos corrientes sin ningún Pokémon, para que no confundan el fondo con uno; el proceso está en [`scripts/scan/`](scripts/scan/README.md).

Son unos 95 MB que solo se descargan la primera vez que se usa, y luego funciona sin internet. No siempre acierta: por eso enseña también los 4 siguientes que más se parecen. Si el navegador puede usar la tarjeta gráfica, busca al Pokémon por toda la foto; si no, solo por el centro. También dice la forma (un Raichu de Alola sale como tal), aunque ahí falla más.

### Las cuentas

Todo se guarda siempre en el navegador; con sesión, también en un documento por usuario (`users/{uid}`) de Firestore.

- `src/lib/sync.ts` junta lo del navegador con lo de la cuenta comparándolo con la última vez que se guardó. Así lo que quitas en un aparato se quita en los demás, y si los dos han cambiado no se pierde nada de ninguno.
- `firestore.rules` son las reglas: cada uno solo puede leer, cambiar y borrar lo suyo. Se copian en la consola de Firebase.
- `src/lib/firebase-config.ts` lleva los datos de la app web de Firebase (no son secretos). Con `null`, la web funciona sin cuentas.

Para probarlas en local sin tocar el Firebase real: ese archivo con `null`, `npx firebase-tools emulators:start --only auth,firestore --project demo-pokeall` en una carpeta con un `firebase.json` que use esas reglas, y `npm run dev`.

### Asistencia

El formulario de `src/pages/Support.tsx` llega por correo a través de [Web3Forms](https://web3forms.com/), porque la web no tiene servidor. `ACCESS_KEY` es pública: solo dice a qué buzón va el mensaje, sin enseñar la dirección.

## Publicarla

Se publica sola: cada push a `main` lanza `.github/workflows/deploy.yml`, que hace `npm ci`, `npm test`, `npm run build` y `npm run pages`, y sube `dist/` a GitHub Pages. Se puede ver cómo va en la pestaña **Actions** del repositorio.

Los JSON de `public/data/` no se generan en GitHub (tardaría mucho y depende de otras webs), así que si cambian los datos hay que subirlos también.

Para publicarla en otro sitio (Netlify, Vercel, Cloudflare Pages…):

```bash
npm run build
npm run pages
```

y subir la carpeta `dist/`. Antes hay que poner la dirección nueva en `homepage` (`package.json`): de ahí salen las rutas y los enlaces. `npm run pages` crea unas 13 000 páginas pequeñas y en Windows tarda casi un minuto; para probar la web en local no hace falta.

## Estructura

```
.github/workflows/  publicación automática en GitHub Pages
scripts/            descarga y conversión de datos, versión de la caché
data-extra/         textos sacados de otras webs (los que faltan en PokeAPI)
public/data/        JSON generados (los usa la web)
public/thumbs/      miniaturas de las ilustraciones
public/art/         las 2 ilustraciones que PokeAPI no tiene (de WikiDex)
public/sw.js        service worker (modo sin internet)
public/share.jpg    imagen que sale al compartir el enlace
src/lib/            datos, buscador, idiomas, router, guardado
src/components/     piezas reutilizables (cabecera, buscador, evolución…)
src/pages/          una página por sección
src/pages/games/    los minijuegos (uno por archivo, y la lista en Games.tsx)
tests/              pruebas automáticas (npm test)
scripts/scan/       cómo se entrena el escáner
public/scan/        modelo del escáner (66 MB, solo se descarga al usarlo)
```

## Ideas para más adelante

- Dónde capturar cada Pokémon en cada juego (PokeAPI tiene `encounters.csv`, pero son muchos datos y cambian por juego).
- Reglas de Pokémon Champions en la calculadora de daño.
- Más idiomas (los CSV ya traen japonés, coreano, francés, alemán e italiano).

## Aviso

Proyecto fan sin ánimo de lucro. Pokémon y sus nombres © Nintendo, Creatures Inc. y GAME FREAK. Las imágenes y los gritos se cargan del repositorio de PokeAPI (las miniaturas están copiadas en este; dos formas de Koraidon y Miraidon salen de WikiDex). Los textos que faltaban en PokeAPI salen de 52poké Wiki y WikiDex (CC BY-NC-SA 3.0, por eso el proyecto tiene que seguir siendo sin ánimo de lucro), Pokémon Database y Serebii.
