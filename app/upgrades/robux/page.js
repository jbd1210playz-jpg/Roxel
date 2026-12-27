import { redirect } from "next/navigation";
import RoxStore from "./RoxStore";
import { getMe, getRoxPage } from "@/app/lib/data";

export const metadata = {
  title: "Buy Rox",
}

export default async function RobuxPage() {
  const me = await getMe();
  if (!me) redirect("/login");
  return <RoxStore me={{ username: me.username, balance: me.robux, active: me.plus, until: me.plus_until?.toISOString(), next: me.plus_next?.toISOString() }} {...await getRoxPage(me.id)} />;
}
