# Cómo se entrena el escáner

```bash
npm install --no-save sharp @huggingface/transformers three
node scripts/scan/train.mjs      # baja las imágenes y calcula el clasificador de partida
node scripts/scan/to32.mjs       # prepara el modelo de partida
node scripts/scan/figures.mjs    # fotografía los modelos 3D como si fueran figuras
node scripts/scan/real.mjs       # baja las fotos reales de figuras
pip install torch transformers onnx pillow
python scripts/scan/tune.py      # entrena y crea public/scan/siglip2-b32-q4-3.onnx y versions-3.bin
```

La primera vez baja unos 4,5 GB (imágenes y modelos) a `data-raw/scan/` (no se sube a git). Tarda algo más de una hora: media en `train.mjs`, 7 minutos en `figures.mjs`, uno en `real.mjs` y 20 en `tune.py`, que necesita una tarjeta gráfica NVIDIA de 8 GB.

1. **Punto de partida** (`train.mjs`). [SigLIP 2](https://huggingface.co/onnx-community/siglip2-base-patch32-256-ONNX) resume cada imagen en 768 números. Encima va un clasificador con 768 pesos por versión (2620: cada forma, en normal y en variocolor) y por tipo de fondo (15 grupos de trozos de fotos sin Pokémon), calculados con análisis discriminante lineal (LDA). SigLIP 2 también entiende texto, así que se le suma el nombre en inglés de cada especie: ya conoce a muchos Pokémon.
2. **Figuras** (`figures.mjs`). No hay una colección de fotos de figuras de todos los Pokémon, así que se hacen: 1127 modelos 3D ([Pokemon-3D-api/assets](https://github.com/Pokemon-3D-api/assets)) con material de plástico, 20 fotos de cada uno desde distintos ángulos, con otra postura, luz y brillo. Se descartan 66 modelos: 62 están rotos y 4 son de formas que no existen. Son 21.220 fotos sin fondo. A 54 especies, casi todas de la novena generación, les falta el modelo: esas se aprenden solo con ilustraciones, renders y cartas.
3. **Fotos reales** (`real.mjs`). 1945 fotos de figuras pequeñas en parques y calles de Japón, de 344 especies, hechas por [Kasadera](https://www.flickr.com/photos/42160904@N08/) y publicadas en Flickr con licencia [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Se encontraron con [Openverse](https://openverse.org) (que no tiene nada que ver con este proyecto ni lo avala). [`real.json`](real.json) tiene el título, el archivo y el recorte de cada una: el recorte es el trozo donde el escáner anterior veía mejor la especie que dice el título, con margen alrededor.
4. **Afinado** (`tune.py`). Entrena a la vez SigLIP 2 y el clasificador con 256.000 imágenes que se inventa sobre la marcha: la figura o la ilustración encima de una foto corriente, de lejos o muy de cerca, girada, tapada, desenfocada y con otra luz. Una de cada cuatro sale de las fotos reales. Al final se queda en un 70 % del camino entre el modelo original y el afinado, porque así falla menos con fotos distintas a las de entrenar.
5. **Compresión** (`tune.py`). Se guarda en 4 bits para que pese 64 MB. Con un redondeo normal se perdían 3 puntos en las fotos reales nuevas; con [GPTQ](https://arxiv.org/abs/2210.17323), que compensa el error de cada redondeo en los siguientes, se queda en 1 o 2.

| Imágenes para entrenar | Cuántas |
| --- | --- |
| Modelos 3D como si fueran figuras | 21.220 |
| Fotos reales de figuras (Kasadera, en Flickr) | 1.945 |
| Ilustraciones y renders de Pokémon HOME de todas las versiones ([PokeAPI/sprites](https://github.com/PokeAPI/sprites)) | 6.196 |
| Dibujos, juguetes y peluches de Kanto ([keremberke](https://huggingface.co/datasets/keremberke/pokemon-classification)) | 6.218 |
| Cartas de artistas distintos ([pokemon-tcg-data](https://github.com/PokemonTCG/pokemon-tcg-data)) | 3.025 |
| Fotos corrientes sin Pokémon ([COCO](https://cocodataset.org)) | 1.200 |

No se entrenan las formas que se ven igual que otra (dominantes, tamaños de Pumpkaboo, núcleos cerrados de Minior…).

## Acierto

Medido con 1295 imágenes con Pokémon que no se usan para entrenar y 300 fotos corrientes sin ninguno. «Antes» es SigLIP 2 sin tocar, solo con el clasificador.

| Imagen | Cuántas | Antes | Ahora |
| --- | --- | --- | --- |
| Fotos reales de peluches y figuras de 44 autores | 281 | 70 % | 84 % |
| Fotos reales de Kasadera, de 45 especies que no se entrenan con fotos reales | 180 | 36 % | 64 % |
| Fotos reales de una figura pequeña en una esquina (iniciales de Kanto) | 99 | 42 % | 79 % |
| Fotos reales de figuras de otras especies (la mayoría, pequeñas en un parque) | 41 | 76 % | 95 % |
| Fotos reales de peluches y figuras de Kanto | 31 | 84 % | 97 % |
| **Todas las fotos reales** | 632 | 57 % | 79 % |
| Pokémon pequeño en cualquier sitio de una foto real (montaje) | 300 | 84 % | 95 % |
| Dibujos, anime y juguetes de Kanto | 183 | 93 % | 97 % |
| Modelo 3D imitando una foto | 70 | 64 % | 64 % |
| Modelo 3D de lejos | 50 | 88 % | 92 % |
| Carta entera | 60 | 100 % | 98 % |
| **Total** | 1295 | 72 % | 86 % |
| Total sin tarjeta gráfica | 1295 | 58 % | 76 % |
| Cuando dice «¡Es este!», acierta | | 95 % | 98 % |
| Imágenes donde se atreve a decirlo | 1295 | 54 % | 76 % |
| Fotos sin Pokémon donde dice «¡Es este!» | 300 | 2 % | 4 % |

En algunas fotos de Kasadera la figura casi no se ve (de noche, a contraluz o muy lejos), así que ahí no se puede llegar al 100 %. Muchas de los otros autores son peluches con el fondo blanco, que son más fáciles. La web dice «¡Es este!» a partir de 0,6. Una forma especial solo se dice si gana por el doble a la normal, para no ver megas donde no las hay. No distingue bien si es variocolor, así que la web no lo dice.

**Buscar por toda la foto.** Con tarjeta gráfica (WebGPU), la web mira 19 trozos: la foto entera y 9 trozos de cada acercamiento (1,6 y 2,4). Cada especie suma sus probabilidades al cuadrado: así mandan los trozos donde se ve claro. A la ganadora se le multiplica la probabilidad por la del trozo donde mejor se ve. La forma se decide solo con la foto entera. Sin tarjeta gráfica cada trozo tarda 1 segundo o más, así que solo se miran los dos acercamientos del centro, y solo si la foto entera da menos de 0,6.

**Los fondos.** Sin ellos, el clasificador le busca un Pokémon a cada trozo de paisaje: la arena es Palossand; las hojas, Wo-Chien, y el agua, Slowpoke. Con ellos, los trozos que se parecen a un fondo casi no cuentan.

**32 bits.** El modelo original (`q4f16`) calcula en 16 bits y cada tarjeta gráfica redondea a su manera: en una NVIDIA y una AMD salían resultados distintos. `to32.mjs` lo cambia para que calcule en 32 bits sin pesar más, y así las dos dan lo mismo que el procesador.

**Lo que no mejoró.** Entrenar más pasos (también con las fotos reales), entrenar ya en 4 bits, reajustar el modelo después de comprimirlo y usar las figuras solo para el clasificador, sin tocar SigLIP 2 (80 %). Antes se probaron DINOv2 small (24 MB) y CLIP (89 MB): con 25 recortes de fotos reales, DINOv2 acertaba 5 y CLIP 16.

Si se entrena otra vez, hay que cambiar el número de los dos archivos (`-3`) y el nombre de `SCAN` en `public/sw.js`, porque los móviles que ya los tienen no los vuelven a bajar. Después, `npm test` comprueba que sigue acertando con unas cuantas fotos ([tests/scan](../../tests/scan)).
