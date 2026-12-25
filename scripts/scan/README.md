# Cómo se entrena el escáner

```bash
npm install --no-save sharp @huggingface/transformers
node scripts/scan/train.mjs --test   # aparta imágenes para medir el acierto, no guarda nada
node scripts/scan/train.mjs          # entrena con todas y crea public/scan/heads.bin
```

La primera vez baja unos 1,3 GB (imágenes y modelo) a `data-raw/scan/` (no se sube a git) y calcula durante unos 10 minutos.

1. **Imágenes**: ilustraciones oficiales y renders de Pokémon HOME ([PokeAPI/sprites](https://github.com/PokeAPI/sprites)) y hasta 4 cartas por especie de artistas distintos ([pokemon-tcg-data](https://github.com/PokemonTCG/pokemon-tcg-data)). De las ilustraciones y los renders se hace otra versión que imita una foto: girada, con fondo, desenfocada y con otra luz.
2. **[SigLIP 2](https://huggingface.co/onnx-community/siglip2-base-patch32-256-ONNX)** resume cada imagen en 768 números. El modelo no se toca. También entiende texto, así que se resume además el nombre en inglés de cada especie: ya conoce a muchos Pokémon.
3. **Clasificador**: 768 pesos por especie, calculados con análisis discriminante lineal (LDA). En la web no van las imágenes, solo esos pesos.

## Acierto

Medido con imágenes que no se usan para entrenar: cartas de otros artistas y los modelos animados de Pokémon Showdown.

| Imagen | Cuántas | A la primera | Entre los 5 primeros |
| --- | --- | --- | --- |
| Modelo 3D limpio | 151 | 92 % | 100 % |
| Modelo 3D imitando una foto | 151 | 72 % | 88 % |
| Carta entera | 337 | 89 % | 94 % |
| Solo el dibujo de una carta | 337 | 74 % | 88 % |

También se probó en el navegador con fotos reales de peluches y figuras: acertó 20 de 20 fotos enteras y 23 de 25 recortes. Es una prueba pequeña y con solo 9 especies, todas famosas; con Pokémon menos conocidos fallará más.

Cuando da una probabilidad de 0,4 o más acierta el 94 % de las veces; es el corte que usa la web para decir «¡Es este!».

Antes se probaron DINOv2 small (24 MB) y CLIP (89 MB). Con esos mismos recortes, DINOv2 acertaba 5 de 25 y CLIP 16 de 25.

Si se cambia `heads.bin` o el modelo, hay que cambiarle el nombre al archivo (aquí y en `src/lib/scan.ts`), porque los móviles que ya lo tienen no lo vuelven a bajar.
