import { redirect } from "next/navigation";
import AvatarEditor from "./AvatarEditor";
import { getInventory, getMe, getOutfits } from "@/app/lib/data";

export const metadata = { title: "Avatar" };

export default async function AvatarPage() {
  const me = await getMe();
  if (!me) redirect("/login");
  const [inventory, outfits] = await Promise.all([getInventory(me.id), getOutfits(me.id)]);
  return <AvatarEditor skin={me.skin_color} worn={me.worn} inventory={inventory} outfits={outfits} stage={me.theme.stage} />;
}
