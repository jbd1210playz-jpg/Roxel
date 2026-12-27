import { notFound, redirect } from "next/navigation";
import { itemHref } from "@/app/_roxel/cards";
import { getItem, toId } from "@/app/lib/data";

export default async function ItemRedirect({ params }) {
  const id = toId((await params).id);
  const item = id && await getItem(id);
  if (!item) notFound();
  redirect(itemHref(item));
}
