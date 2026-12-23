import BudgetTool from '../../components/BudgetTool.js';
import { quality } from '../../lib/budget.js';
import { getPool } from '../../lib/db.js';
import { budgetGames, genreSummary } from '../../lib/queries.js';

export const revalidate = 900;
export const metadata = {
  title: 'Bütçene göre oyun seç',
  description: 'Bütçeni yaz, o paraya sığan en beğenilen oyunları en ucuz mağazalarıyla önerelim.',
  alternates: { canonical: '/butce' },
};

export default async function Budget() {
  const [rows, genres] = await Promise.all([budgetGames(getPool()), genreSummary(getPool())]);
  const games = rows.map((game) => ({
    slug: game.slug,
    title: game.title,
    cover_url: game.cover_url,
    genres: game.genres,
    turkish: game.turkish,
    review_pct: game.review_pct,
    store: game.store,
    discount_pct: game.discount_pct,
    price: game.try_minor,
    list: game.list_try_minor,
    quality: Number(quality(game.review_pct, game.review_count).toFixed(3)),
  }));
  return (
    <>
      <div className="page-head">
        <h1>Bütçene göre oyun seç</h1>
        <p>Paranı yaz, o bütçeye sığan en beğenilen oyunları en ucuz mağazalarıyla önerelim. Beğenmediğini değiştir.</p>
      </div>
      <BudgetTool games={games} genres={genres.slice(0, 20).map((genre) => genre.name)} />
    </>
  );
}
