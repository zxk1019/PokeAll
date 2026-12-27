# Cómo se entrena el escáner

```bash
npm install --no-save sharp @huggingface/transformers
node scripts/scan/train.mjs --test   # aparta imágenes para medir el acierto, no guarda nada
node scripts/scan/train.mjs          # entrena y crea public/scan/versions-2.bin
node scripts/scan/to32.mjs           # crea public/scan/siglip2-b32-q4.onnx
```

La primera vez baja unos 2,3 GB (imágenes y modelo) a `data-raw/scan/` (no se sube a git) y calcula durante una media hora.

1. **Imágenes**: ilustraciones oficiales y renders de Pokémon HOME ([PokeAPI/sprites](https://github.com/PokeAPI/sprites)) de todas las versiones (normal y variocolor, megas, formas regionales, Gigamax, machos y hembras…) y hasta 4 cartas por especie de artistas distintos ([pokemon-tcg-data](https://github.com/PokemonTCG/pokemon-tcg-data)). De las ilustraciones y los renders se hacen otras dos: una que imita una foto (girada, con fondo, desenfocada y con otra luz) y otra que imita una captura o una foto de lejos (el Pokémon pequeño y casi todo fondo). Además, 1200 fotos corrientes de [COCO](https://cocodataset.org) sin Pokémon.
2. **[SigLIP 2](https://huggingface.co/onnx-community/siglip2-base-patch32-256-ONNX)** resume cada imagen en 768 números. El modelo no se toca. También entiende texto, así que se resume además el nombre en inglés de cada especie: ya conoce a muchos Pokémon.
3. **Clasificador**: 768 pesos por versión (2620: cada forma, en normal y en variocolor), y por tipo de fondo (15 grupos de trozos de fotos sin Pokémon), calculados con análisis discriminante lineal (LDA). En la web no van las imágenes, solo esos pesos.

## Acierto

Medido con imágenes que no se usan para entrenar: cartas de otros artistas y los modelos animados de Pokémon Showdown.

| Imagen | Cuántas | A la primera | Entre los 5 primeros | Especie y forma |
| --- | --- | --- | --- | --- |
| Modelo 3D limpio | 1247 | 90 % | 98 % | 87 % |
| Modelo 3D limpio, variocolor | 1247 | 89 % | 96 % | 86 % |
| Modelo 3D imitando una foto | 1247 | 73 % | 89 % | 71 % |
| Modelo 3D imitando una foto, variocolor | 1247 | 74 % | 90 % | 71 % |
| Modelo 3D de lejos | 1247 | 76 % | 90 % | 73 % |
| Modelo 3D de lejos, variocolor | 1247 | 73 % | 85 % | 70 % |
| Carta entera | 337 | 91 % | 96 % | 91 % |
| Solo el dibujo de una carta | 337 | 77 % | 90 % | 76 % |

Con una receta que solo conocía la versión normal, el acierto con una mezcla parecida (más de la mitad eran megas, formas regionales…) era del 55 %; con todas las versiones, del 80 %. Una forma especial solo se dice si gana por el doble a la normal, para no ver megas donde no las hay. No distingue bien si es variocolor, así que la web no lo dice.

No se entrenan las formas que se ven igual que otra (dominantes, tamaños de Pumpkaboo, núcleos cerrados de Minior…).

**Buscar por toda la foto.** Con tarjeta gráfica (WebGPU), la web mira 19 trozos: la foto entera y 9 trozos de cada acercamiento (1,6 y 2,4). Cada especie suma sus probabilidades al cuadrado: así mandan los trozos donde se ve claro. A la ganadora se le multiplica la probabilidad por la del trozo donde mejor se ve. La forma se decide solo con la foto entera. Sin tarjeta gráfica cada trozo tarda 1 segundo o más, así que solo se miran los dos acercamientos del centro, y solo si la foto entera da menos de 0,6.

**Los fondos.** Antes, el clasificador le buscaba un Pokémon a cada trozo de paisaje: la arena era Palossand; las hojas, Wo-Chien, y el agua, Slowpoke. Ahora conoce también 15 tipos de fondo, y los trozos que se parecen a uno casi no cuentan.

Medido con 811 imágenes con Pokémon que no se entrenan y 300 fotos corrientes sin ninguno:

| Imagen | Cuántas | Sin fondos | Con fondos |
| --- | --- | --- | --- |
| Fotos reales de peluches y figuras | 33 | 79 % | 85 % |
| Fotos reales de una figura pequeña en una esquina (solo los 9 iniciales de Kanto) | 115 | 20 % | 42 % |
| Pokémon pequeño en cualquier sitio de una foto real (montaje) | 300 | 76 % | 83 % |
| Dibujos, anime y juguetes ([7000 imágenes de Kanto](https://huggingface.co/datasets/keremberke/pokemon-classification)) | 183 | 91 % | 92 % |
| Modelo 3D imitando una foto | 70 | 67 % | 64 % |
| Modelo 3D de lejos | 50 | 88 % | 88 % |
| Carta entera | 60 | 100 % | 100 % |
| Total | 811 | 74 % | 79 % |
| Cuando dice «¡Es este!», acierta | | 89 % | 96 % |
| Fotos sin Pokémon donde dice «¡Es este!» | 300 | 43 % | 1 % |

La web dice «¡Es este!» a partir de 0,6. Las fotos reales son pocas y de especies famosas; con Pokémon menos conocidos fallará más. Se probó a entrenar también con esas 7000 imágenes de Kanto, pero acertaba menos.

**32 bits.** El modelo original (`q4f16`) calcula en 16 bits y cada tarjeta gráfica redondea a su manera: en una NVIDIA y una AMD salían resultados distintos. `to32.mjs` lo cambia para que calcule en 32 bits sin pesar más, y así las dos dan lo mismo que el procesador.

Antes se probaron DINOv2 small (24 MB) y CLIP (89 MB). Con 25 recortes de fotos reales, DINOv2 acertaba 5 de 25 y CLIP 16 de 25.

Si se cambia el clasificador, hay que cambiarle el número al nombre (`versions-2.bin`), porque los móviles que ya lo tienen no lo vuelven a bajar. Si se cambia el modelo, hay que cambiar el nombre de `SCAN` en `public/sw.js`: así se borra el antiguo.
