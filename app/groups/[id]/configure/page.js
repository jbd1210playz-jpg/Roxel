import { notFound, redirect } from "next/navigation";
import GroupEditor from "./GroupEditor";
import { getGroup, getMe, toId } from "@/app/lib/data";

export const metadata = { title: "Customize Group" };

export default async function ConfigureGroupPage({ params }) {
  const id = toId((await params).id);
  const me = await getMe();
  if (!me) redirect("/login");
  const group = id && await getGroup(id, me.id);
  if (!group || group.owner_id !== me.id) notFound();
  const { name, description, is_open, look, ranks } = group;
  return <GroupEditor id={id} group={{ name, description, is_open, look, ranks }} />;
}
