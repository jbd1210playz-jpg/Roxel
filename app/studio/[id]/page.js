import { notFound, redirect } from "next/navigation";
import Studio from "./Studio";
import { drawable } from "@/app/lib/catalog";
import { getExperience, getMe, getPlace, toId } from "@/app/lib/data";

export const metadata = { title: "Roxel Studio" };

export default async function StudioPage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  if (!me) redirect("/login");
  const experience = id && await getExperience(id, me.id);
  if (!experience || experience.creator_id !== me.id) notFound();
  return <Studio experience={{ id, name: experience.name, genre: experience.genre, isPublic: experience.is_public }} saved={await getPlace(id)} look={{ name: me.username, id: me.id, skin: me.skin_color, items: me.worn.map(drawable) }} />;
}
