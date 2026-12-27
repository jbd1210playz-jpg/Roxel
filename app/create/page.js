import { redirect } from "next/navigation";
import CreatorDashboard from "./CreatorDashboard";
import { getCreations, getMe } from "../lib/data";

export const metadata = { title: "Creations" };

export default async function CreatePage() {
  const me = await getMe();
  if (!me) redirect("/login");
  return <CreatorDashboard {...await getCreations(me.id, { includePrivate: true })} />;
}
