import { redirect } from "next/navigation";
import Settings from "./Settings";
import { getMe } from "@/app/lib/data";

export const metadata = { title: "Settings" };

export default async function AccountPage() {
  const me = await getMe();
  if (!me) redirect("/login");
  return <Settings me={me} />;
}
