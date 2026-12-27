import { redirect } from "next/navigation";
import CreatorDashboard from "./CreatorDashboard";
import { getCreations, getGroups, getMe, getRobloxName } from "../lib/data";

export const metadata = { title: "Creations" };

export default async function CreatePage() {
  const me = await getMe();
  if (!me) redirect("/login");
  const communities = (await getGroups({ userId: me.id })).filter((g) => g.owner_id === me.id).map((g) => ({ id: g.id, name: g.name }));
  return <CreatorDashboard roblox={await getRobloxName(me.id)} isAdmin={me.is_admin} communities={communities} {...await getCreations(me.id, { includePrivate: true })} />;
}
