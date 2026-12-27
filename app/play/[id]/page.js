import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Player from "./Player";
import { experienceHref } from "@/app/_roxel/cards";
import { drawable } from "@/app/lib/catalog";
import { getPlace, getExperience, getMe, toId } from "@/app/lib/data";

export async function generateMetadata({ params }) {
  const id = toId((await params).id);
  return { title: (id && (await getExperience(id, (await getMe())?.id))?.name) || "Play" };
}

export default async function PlayPage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  const experience = id && await getExperience(id, me?.id);
  if (!experience) notFound();
  // Games are played in the apps. Phone apps say so in their user agent, the Windows app and installed web apps set a cookie.
  const inApp = (await cookies()).has("roxel_app") || (await headers()).get("user-agent")?.includes("RoxelApp/");
  if (!inApp) redirect(`/download?play=${id}`);
  const place = await getPlace(id);
  const items = (me?.worn ?? []).map(drawable);
  return (
    <Player experience={{ id: experience.id, name: experience.name, genre: experience.genre, place }} back={experienceHref(experience)} signedIn={Boolean(me)}
      look={{ name: me?.username ?? "Guest", display: me?.display_name ?? "Guest", canChat: Boolean(me?.can_chat), id: me?.id ?? 0, skin: me?.skin_color ?? "#e8b48c", items: me ? items : [{ type: "hair", style: "spikes", color: "#5a3524", color2: "#3b2015" }, { type: "shirt", style: "tee", color: "#e9ebee", color2: "#cfd3d8" }, { type: "pants", style: "jeans", color: "#3a5f95", color2: "#28456f" }] }} />
  );
}
