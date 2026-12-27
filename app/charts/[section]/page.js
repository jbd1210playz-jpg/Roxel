import Link from "next/link";
import { notFound } from "next/navigation";
import ChartFilters from "../ChartFilters";
import { Empty, ExperienceCard } from "@/app/_roxel/cards";
import { CHART_SECTIONS, DEVICES, GENRES } from "@/app/lib/catalog";
import { getChart } from "@/app/lib/data";

export async function generateMetadata({ params }) {
  return { title: CHART_SECTIONS[(await params).section] ?? "Charts" };
}

export default async function ChartSectionPage({ params, searchParams }) {
  const { section } = await params;
  if (!Object.hasOwn(CHART_SECTIONS, section)) notFound();
  const query = await searchParams;
  const device = Object.hasOwn(DEVICES, query.device ?? "") ? query.device : "";
  const genre = GENRES.includes(query.genre) ? query.genre : "";
  const list = await getChart(section, { device, genre, limit: 100 });
  return (
    <div className="px-6 pt-5 max-w-6xl mx-auto">
      <Link href="/charts" className="text-gray-400 text-sm">‹ Charts</Link>
      <h1 className="font-black text-3xl">{CHART_SECTIONS[section]}</h1>
      <ChartFilters device={device} genre={genre} />
      {list.length === 0 && <Empty>No experiences match these filters.</Empty>}
      <div className="flex flex-wrap gap-5">{list.map((e) => <ExperienceCard key={e.id} experience={e} />)}</div>
    </div>
  );
}
