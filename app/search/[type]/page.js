import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import RecordSearch from "@/app/_roxel/RecordSearch";
import { Empty, ExperienceCard, GroupCard, UserCard } from "@/app/_roxel/cards";
import { getGroups, searchExperiences, searchUsers } from "@/app/lib/data";
import { button, input } from "@/app/_roxel/styles";

export const metadata = { title: "Search" };

const TYPES = { users: "People", experiences: "Experiences", groups: "Communities" };

export default async function SearchPage({ params, searchParams }) {
  const { type } = await params;
  const query = (await searchParams).keyword;
  const keyword = typeof query === "string" ? query.trim().slice(0, 60) : "";
  if (type === "catalog") redirect(`/catalog?${new URLSearchParams({ keyword })}`);
  if (!Object.hasOwn(TYPES, type)) notFound();
  const results = !keyword ? [] : await { users: searchUsers, experiences: searchExperiences, groups: (word) => getGroups({ keyword: word }) }[type](keyword);

  return (
    <div className="px-6 pt-5 max-w-5xl mx-auto">
      {keyword && <RecordSearch keyword={keyword} />}
      <h1 className="font-black text-3xl mb-4">{TYPES[type]}</h1>
      <form className="flex gap-2 mb-4">
        <input key={keyword} name="keyword" defaultValue={keyword} maxLength={60} placeholder={`Search ${TYPES[type]}`} aria-label={`Search ${TYPES[type]}`} className={input} />
        <button className={button.primary}>Search</button>
      </form>
      <div className="flex gap-2 mb-6">
        {Object.entries({ ...TYPES, catalog: "Marketplace" }).map(([key, name]) => (
          <Link key={key} href={`/search/${key}?${new URLSearchParams({ keyword })}`} className={`${key === type ? button.chipOn : button.chip} hover:no-underline`}>{name}</Link>
        ))}
      </div>
      {results.length === 0 && <Empty>{keyword ? <>No results for “{keyword}”.</> : "Type something to search."}</Empty>}
      <div className="flex flex-wrap gap-6">
        {type === "groups" && results.map((row) => <GroupCard key={row.id} group={row} />)}
        {type !== "groups" && results.map((row) => (type === "users" ? <UserCard key={row.id} user={row}><span className="text-xs text-gray-400 truncate">@{row.username}</span></UserCard> : <ExperienceCard key={row.id} experience={row} />))}
      </div>
    </div>
  );
}
