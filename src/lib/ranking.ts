// Top 10 a base de elegir entre dos. Solo se guarda la lista de elecciones; el resto se calcula repitiendolas,
// asi deshacer es quitar la ultima.
export const TOP = 10;
/** [ganador, perdedor], o [0, a, b] si no gusta ninguno de los dos */
export type Step = [number, number] | [0, number, number];

/** Los que ya tienen puesto (del 1 al 10) y los dos siguientes a comparar (null si ha terminado) */
export function replay(ids: number[], steps: Step[]): { top: number[]; next: [number, number] | null; left: number } {
  const top: number[] = [];
  const beatenBy = new Map<number, number>(); // el ultimo que le gano
  const wins = new Map<number, number>();
  const out = new Set<number>();
  // Puede ser el siguiente del top quien solo ha perdido contra gente que ya tiene puesto
  const free = () => ids.filter(id => {
    if (out.has(id) || top.includes(id)) return false;
    const w = beatenBy.get(id);
    return w === undefined || top.includes(w);
  });
  let open = free();
  const settle = () => { while (open.length === 1 && top.length < TOP) { top.push(open[0]); open = free(); } };
  settle();
  for (const s of steps) {
    if (s[0] === 0) { out.add(s[1]); out.add(s[2]!); open = open.filter(id => id !== s[1] && id !== s[2]); if (!open.length) open = free(); }
    else {
      beatenBy.set(s[1], s[0]);
      wins.set(s[0], (wins.get(s[0]) ?? 0) + 1);
      open = open.filter(id => id !== s[1]);
    }
    settle();
  }
  if (top.length >= TOP || open.length < 2) return { top, next: null, left: 0 };
  // Los dos que menos han ganado: es como un torneo por rondas y hacen falta menos elecciones
  const w = (id: number) => wins.get(id) ?? 0;
  const [a, b] = [...open].sort((x, y) => w(x) - w(y));
  return { top, next: [a, b], left: open.length - 1 + (Math.min(TOP, ids.length) - 1 - top.length) * Math.ceil(Math.log2(ids.length)) };
}
