import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Account from "./Account";
import { getAccount, getMe, toId } from "@/app/lib/data";

export const metadata = { title: "Account" };

export default async function AccountPage({ params }) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (!me.is_admin && !me.is_owner) notFound();
  const id = toId((await params).id), user = id && await getAccount(id);
  if (!user) notFound();
  const locked = !me.is_owner && user.id !== me.id && (user.is_admin || user.is_owner);
  return (
    <div className="fixed inset-0 z-50 bg-[#0d0e12] overflow-y-auto">
      <div className="max-w-6xl mx-auto p-5 md:p-8">
        <Link href="/admin?tab=users" className="text-gray-300">‹ All users</Link>
        <Account user={me.is_owner ? user : { ...user, email: null }} founder={me.is_owner} self={user.id === me.id} locked={locked} />
      </div>
    </div>
  );
}
