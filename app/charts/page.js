import Link from "next/link";
import ChartFilters from "./ChartFilters";
import Carousel from "../_roxel/Carousel";
import { Empty, ExperienceCard } from "../_roxel/cards";
import { CHART_SECTIONS, DEVICES, GENRES } from "../lib/catalog";
import { getChart } from "../lib/data";

export const metadata = { title: "Charts" };

export default async function ChartsPage({ searchParams }) {
  const params = await searchParams;
  const device = Object.hasOwn(DEVICES, params.device ?? "") ? params.device : "";
  const genre = GENRES.includes(params.genre) ? params.genre : "";
  const query = new URLSearchParams(Object.entries({ device, genre }).filter(([, v]) => v)).toString();
  const sections = await Promise.all(Object.entries(CHART_SECTIONS).map(async ([key, title]) => ({ key, title, list: await getChart(key, { device, genre }) })));

  return (
    <div className="px-6 pt-5 max-w-6xl mx-auto">
      <h1 className="font-black text-3xl">Charts</h1>
      <ChartFilters device={device} genre={genre} />
      {sections[0].list.length === 0 && <Empty>No experiences match these filters.</Empty>}
      {sections.filter((s) => s.list.length > 0).map(({ key, title, list }) => (
        <section key={key} className="mb-8">
          <div className="flex mb-2">
            <h2 className="font-bold text-xl flex-1">{title}</h2>
            <Link href={`/charts/${key}${query && `?${query}`}`} className="font-medium flex items-center">
              See All <span className="icon-spritesheet-2 icon-arrow-right ml-2 opacity-90" />
            </Link>
          </div>
          <Carousel>{list.map((e) => <ExperienceCard key={e.id} experience={e} />)}</Carousel>
        </section>
      ))}
    </div>
  );
}
