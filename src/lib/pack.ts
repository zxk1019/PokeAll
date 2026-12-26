// El sobre del dia y el album donde se guardan sus cartas.
import type { Db, Pokemon } from './data';
import { hash, seeded } from './daily';
import { total } from './pokemon';
import { useStored } from './storage';

/** Las cartas con brillo: Pokemon muy fuertes (legendarios, dragones finales...) */
export const isRare = (p: Pokemon) => total(p) >= 570;

/** Cuatro cualesquiera y una con brillo */
export function packOf(day: string, list: Pokemon[]): Pokemon[] {
  const rnd = seeded(hash('pack-' + day)), out: Pokemon[] = [];
  const draw = (from: Pokemon[]) => { const left = from.filter(p => !out.includes(p)); out.push(left[Math.floor(rnd() * left.length)]); };
  for (let i = 0; i < 4; i++) draw(list);
  draw(list.filter(isRare));
  return out;
}

/** Los ids de todas las cartas que han tocado, en orden y con las repetidas */
export function useAlbum(db: Db | null) {
  const [opened, setOpened] = useStored('pack-opened', '');
  const [saved, setSaved] = useStored<number[] | null>('album', null);
  const cards = (day: string) => packOf(day, db!.pokemonList.filter(p => p.def));
  // Quien ya abria sobres antes de que hubiera album empieza con las del ultimo
  const album = saved ?? (db && opened ? cards(opened).map(p => p.id) : []);
  return { opened, cards, album, open: (day: string) => { setSaved([...album, ...cards(day).map(p => p.id)]); setOpened(day); } };
}
