import Link from 'next/link';
import { notFound } from 'next/navigation';
import GameCard, { RankCard } from '../../../components/GameCard.js';
import Row from '../../../components/Row.js';
import { getPool } from '../../../lib/db.js';
import { formatCount } from '../../../lib/format.js';
import { findGenre } from '../../../lib/genres.js';
import { listGames } from '../../../lib/queries.js';

export const revalidate = 900;
export const generateStaticParams = () => []; // sayfalar ilk ziyarette oluşturulur

export async function generateMetadata({ params }) {
  const genre = findGenre((await params).slug);
  if (!genre) return {};
  return {
    title: `${genre.name} oyunları`,
    description: `${genre.name} oyunlarının mağazalardaki TL fiyatlarını karşılaştır: indirimdekiler, popülerler ve en beğenilenler.`,
    alternates: { canonical: `/tur/${genre.slug}` },
  };
}

export default async function GenrePage({ params }) {
  const genre = findGenre((await params).slug);
  if (!genre) notFound();
  const db = getPool();
  const of = (options) => listGames(db, { genres: [genre.name], ...options });
  const [deals, popular, loved, small, fresh] = await Promise.all([
    of({ discount: 1, limit: 12 }),
    of({ sort: 'populer', limit: 10 }),
    of({ sort: 'puan', limit: 12 }),
    of({ maxTry: 15000, limit: 12 }),
    of({ sort: 'yeni', limit: 12 }),
  ]);
  const list = `/oyunlar?tur=${genre.slug}`;
  const cards = (games) => games.map((game) => <GameCard key={game.slug} game={game} />);

  return (
    <>
      <div className="page-head">
        <h1>{genre.name} oyunları</h1>
        <p>{formatCount(popular[0]?.total ?? 0)} oyunun TL fiyatı</p>
        <Link href={list} className="button">
          Filtrele ve sırala
        </Link>
      </div>
      {popular.length === 0 && <p className="empty">Bu türde satışta olan oyun bulamadık.</p>}
      {deals.length > 0 && (
        <Row title="En iyi fırsatlar" href={`${list}&sirala=indirim`}>
          {cards(deals)}
        </Row>
      )}
      {popular.length > 0 && (
        <Row title="En popülerler" href={`${list}&sirala=populer`} wide>
          {popular.map((game, i) => (
            <RankCard key={game.slug} game={game} rank={i + 1} />
          ))}
        </Row>
      )}
      {loved.length > 0 && (
        <Row title="En beğenilenler" href={`${list}&sirala=puan`}>
          {cards(loved)}
        </Row>
      )}
      {small.length > 0 && (
        <Row title="150 TL altı" href={`${list}&enfazla=150`}>
          {cards(small)}
        </Row>
      )}
      {fresh.length > 0 && (
        <Row title="Yeni çıkanlar" href={`${list}&sirala=yeni`}>
          {cards(fresh)}
        </Row>
      )}
    </>
  );
}
