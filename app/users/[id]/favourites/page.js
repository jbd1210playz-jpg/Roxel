import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, ExperienceCard, ItemCard } from "@/app/_roxel/cards";
import { getFavoriteExperiences, getFavoriteItems, getProfile, toId } from "@/app/lib/data";

export const metadata = { title: "Favorites" };

export default async function FavouritesPage({ params }) {
  const id = toId((await params).id);
  const user = id && await getProfile(id);
  if (!user) notFound();
  const [experiences, items] = await Promise.all([getFavoriteExperiences(id), getFavoriteItems(id)]);
  return (
    <div className="px-6 pt-5 max-w-6xl mx-auto">
      <h1 className="font-black text-3xl mb-4"><Link href={`/users/${id}/profile`}>{user.display_name}</Link>&apos;s Favorites</h1>
      <h2 className="font-bold text-xl mb-3">Experiences</h2>
      {experiences.length === 0 && <Empty>No favorite experiences yet.</Empty>}
      <div className="flex flex-wrap gap-5">{experiences.map((e) => <ExperienceCard key={e.id} experience={e} />)}</div>
      <h2 className="font-bold text-xl mt-8 mb-3">Avatar Items</h2>
      {items.length === 0 && <Empty>No favorite items yet.</Empty>}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">{items.map((item) => <ItemCard key={item.id} item={item} />)}</div>
    </div>
  );
}
