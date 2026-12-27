# Cómo se entrena el escáner

```bash
npm install --no-save sharp @huggingface/transformers
node scripts/scan/train.mjs --test   # aparta imágenes para medir el acierto, no guarda nada
node scripts/scan/train.mjs          # entrena y crea public/scan/versions.bin
```

La primera vez baja unos 2,3 GB (imágenes y modelo) a `data-raw/scan/` (no se sube a git) y calcula durante una media hora.

1. **Imágenes**: ilustraciones oficiales y renders de Pokémon HOME ([PokeAPI/sprites](https://github.com/PokeAPI/sprites)) de todas las versiones (normal y variocolor, megas, formas regionales, Gigamax, machos y hembras…) y hasta 4 cartas por especie de artistas distintos ([pokemon-tcg-data](https://github.com/PokemonTCG/pokemon-tcg-data)). De las ilustraciones y los renders se hacen otras dos: una que imita una foto (girada, con fondo, desenfocada y con otra luz) y otra que imita una captura o una foto de lejos (el Pokémon pequeño y casi todo fondo).
2. **[SigLIP 2](https://huggingface.co/onnx-community/siglip2-base-patch32-256-ONNX)** resume cada imagen en 768 números. El modelo no se toca. También entiende texto, así que se resume además el nombre en inglés de cada especie: ya conoce a muchos Pokémon.
3. **Clasificador**: 768 pesos por versión (2620: cada forma, en normal y en variocolor), calculados con análisis discriminante lineal (LDA). En la web no van las imágenes, solo esos pesos.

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

**Acercarse solo.** Si la foto entera da menos de 0,6, la web mira también dos acercamientos (1,6 y 2,4) y hace la media. Medido con 652 imágenes, las de lejos pasan del 74 % al 87 % y las que imitan una foto del 72 % al 75 %; las cartas, del 94 % al 93 %. Con ese añadido, cuando la probabilidad es de 0,5 o más acierta el 95 % de las veces: es el corte que usa la web para decir «¡Es este!».

También se probó con fotos reales de peluches y figuras: acierta 22 de 25 recortes y 21 de 39 fotos enteras (en muchas el Pokémon apenas se ve o hay varios). Son pocas y de solo 9 especies, todas famosas; con Pokémon menos conocidos fallará más.

Antes se probaron DINOv2 small (24 MB) y CLIP (89 MB). Con esos mismos recortes, DINOv2 acertaba 5 de 25 y CLIP 16 de 25.

Si se cambia `versions.bin` o el modelo, hay que cambiarle el nombre al archivo (aquí y en `src/lib/scan.ts`), porque los móviles que ya lo tienen no lo vuelven a bajar.
