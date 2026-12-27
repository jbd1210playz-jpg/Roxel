import { redirect } from "next/navigation";
import { getMe } from "@/app/lib/data";

// The sidebar and home page link here; send people to their own friends list.
export default async function MyFriendsRedirect({ params }) {
  const me = await getMe();
  if (!me) redirect("/login");
  const { kind } = await params;
  redirect(`/users/${me.id}/friends${kind?.[0] === "friend-requests" ? "/requests" : ""}`);
}
