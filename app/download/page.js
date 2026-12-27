import { headers } from "next/headers";
import { button } from "@/app/_roxel/styles";
import { OpenInApp } from "@/app/_roxel/InApp";
import ExperienceArt from "@/app/_roxel/ExperienceArt";
import { getExperience, getMe, toId } from "../lib/data";

export const metadata = { title: "Download" };

const APPS = {
  windows: ["Roxel for Windows", "Play Roxel in its own window.", "/downloads/Roxel.exe", "Windows 10 or 11"],
  studio: ["Roxel Studio for Windows", "Build your own games.", "/downloads/Roxel-Studio.exe", "Windows 10 or 11"],
  android: ["Roxel for Android", "Play Roxel on a phone or tablet.", "/downloads/Roxel.apk", "Android 7 or newer"],
};
const STEPS = { ios: ["Open this page in Safari.", "Tap Share, then Add to Home Screen.", "Open Roxel from your Home Screen and press Play."], mac: ["Open this page in Chrome.", "Open the ⋮ menu, then Cast, save and share, then Install page as app.", "Open Roxel from your apps and press Play."] };

export default async function DownloadPage({ searchParams }) {
  const id = toId((await searchParams).play);
  const game = id && await getExperience(id, (await getMe())?.id);
  const agent = (await headers()).get("user-agent") ?? "";
  const kind = /Android/.test(agent) ? "android" : /iPhone|iPad/.test(agent) ? "ios" : /Windows/.test(agent) ? "windows" : "mac";
  const card = ([name, text, file, needs]) => (
    <div key={file} className="section rounded-lg p-5 flex flex-col">
      <h2 className="font-bold text-xl">{name}</h2><p className="mt-1">{text}</p><p className="text-sm text-gray-400 mt-1 mb-5">{needs}</p>
      <a href={file} download className={`${button.primary} mt-auto text-center hover:no-underline`}>Download</a>
    </div>
  );
  return (
    <div className="max-w-5xl mx-auto px-4 pt-5">
      {game && <OpenInApp id={game.id} />}
      {game ? (
        <div className="flex flex-col sm:flex-row gap-6 items-start mb-10">
          <ExperienceArt experience={game} wide className="w-full sm:w-[340px] aspect-video rounded-lg shrink-0" />
          <div>
            <h1 className="font-extrabold text-3xl">Get the app to play {game.name}</h1>
            <p className="text-gray-300 mt-2">Games run in the Roxel app. {APPS[kind] ? "Install it, open it, log in, then press Play on this game." : "Here's how to install it:"}</p>
            {APPS[kind] ? <a href={APPS[kind][2]} download className="inline-block mt-5 rounded-lg bg-emerald-600 px-6 py-3 font-bold hover:no-underline hover:brightness-110">Download {APPS[kind][0]}</a> : <ol className="list-decimal ml-5 mt-3 space-y-1">{STEPS[kind].map((s) => <li key={s}>{s}</li>)}</ol>}
          </div>
        </div>
      ) : <h1 className="font-black text-3xl mb-5">Download</h1>}
      <div className="grid md:grid-cols-3 gap-4">{Object.values(APPS).map(card)}</div>
      <p className="text-gray-300 text-sm mt-5">Windows may say it doesn&apos;t recognize these apps, because they aren&apos;t signed by a paid certificate. Choose More info, then Run anyway.</p>
      <div className="grid md:grid-cols-2 gap-4 mt-6 text-sm">{[["iPhone and iPad", STEPS.ios], ["Mac, Chromebook and Linux", STEPS.mac]].map(([name, steps]) => <div key={name}><h2 className="font-bold mb-1">{name}</h2><ol className="list-decimal ml-5 text-gray-300">{steps.map((s) => <li key={s}>{s}</li>)}</ol></div>)}</div>
    </div>
  );
}
