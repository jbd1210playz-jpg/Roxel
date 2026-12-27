import { notFound, redirect } from "next/navigation";
import Configure from "./Configure";
import { getGroup, getGroupGrowth, getGroupLog, getMe, toId } from "@/app/lib/data";

export const metadata = { title: "Configure Community" };

export default async function ConfigureGroupPage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  if (!me) redirect("/login");
  const group = id && await getGroup(id, me.id);
  if (!group || group.owner_id !== me.id) notFound();
  const [log, growth] = await Promise.all([getGroupLog(id), getGroupGrowth(id)]);
  const slim = ({ id: uid, username, display_name, skin_color, worn, is_verified, is_officer }) => ({ id: uid, username, display_name, skin_color, worn, is_verified, is_officer });
  return <Configure group={{ ...group, people: group.people.map(slim), requests: group.requests.map(slim) }} log={log} growth={growth} balance={me.robux} />;
}
