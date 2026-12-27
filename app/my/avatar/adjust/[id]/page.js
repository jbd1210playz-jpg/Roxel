import { notFound, redirect } from "next/navigation";
import Adjuster from "./Adjuster";
import { getMe, toId } from "@/app/lib/data";
import { adjustable } from "@/app/lib/catalog";

export const metadata = { title: "Avatar" };

export default async function AdjustPage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  if (!me) redirect("/login");
  const item = me.worn.find((w) => w.id === id);
  if (!item || !adjustable(item)) notFound();
  return <Adjuster item={item} worn={me.worn} skin={me.skin_color} stage={me.theme.stage} />;
}
