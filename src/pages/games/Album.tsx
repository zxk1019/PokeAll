// Las cartas de los sobres: las que hay y, por generacion, los huecos de las que faltan.
import { useDb } from '../../lib/data';
import { useI18n } from '../../lib/i18n';
import { useAlbum } from '../../lib/pack';
import { dexNumber } from '../../lib/pokemon';
import { Link, useQueryParam } from '../../lib/router';
import { Page } from '../../components/Hero';
import { BackupHint, Chips, Status } from '../../components/ui';
import { Card } from './Pack';

export function AlbumPage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const { album } = useAlbum(db);
  const [gen, setGen] = useQueryParam('gen');
  if (!db) return <Status error={error} />;

  const copies = new Map<number, number>();
  for (const id of album) copies.set(id, (copies.get(id) ?? 0) + 1);
  const all = db.pokemonList.filter(p => p.def);
  const inGen = (g: number) => all.filter(p => p.gen === g);
  // Las mias, primero las ultimas que han tocado; en una generacion, por orden de Pokedex y con los huecos
  const shown = gen ? inGen(Number(gen)) : [...copies.keys()].reverse().map(id => db.pokemon.get(id)!);

  return (
    <Page title={t('album.title')} mon={album.at(-1) ?? 196} back="/games" hint={t('album.count', { n: copies.size, total: all.length })} head={
      <Chips label={t('dex.gen')} value={gen} onChange={setGen} options={[
        { value: '', label: <>{t('album.mine')} <span className="chip-sub">{copies.size}</span></> },
        ...db.meta.generations.map(g => ({ value: String(g.id), label: <>{n(g.region)} <span className="chip-sub">{inGen(g.id).filter(p => copies.has(p.id)).length}/{inGen(g.id).length}</span></> })),
      ]} />
    }>
      {shown.length === 0 && <div className="empty"><p>{t('album.empty')}</p><Link to="/pack" className="btn primary">{t('pack.title')}</Link></div>}
      <div className="album">
        {shown.map(p => (copies.has(p.id)
          ? <Card key={p.id} p={p} copies={copies.get(p.id)} />
          : <div key={p.id} className="gap" role="img" aria-label={t('album.missing', { x: dexNumber(p.sp) })}>{dexNumber(p.sp)}</div>))}
      </div>
      {album.length > 0 && <BackupHint />}
    </Page>
  );
}
