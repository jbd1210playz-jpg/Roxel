import Link from "next/link";
import { redirect } from "next/navigation";
import Messages from "./Messages";
import { getMe, getMessages, getPeople, toId } from "@/app/lib/data";

export const metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }) {
  const me = await getMe();
  if (!me) redirect("/login");
  const params = await searchParams;
  const box = params.box === "sent" ? "sent" : "inbox";
  const [messages, friends] = await Promise.all([getMessages(me.id, box), getPeople(me.id, "friends", 500)]);
  return (
    <div className="px-6 pt-5 max-w-4xl mx-auto">
      <h1 className="font-black text-3xl mb-4">Messages</h1>
      <div className="section grid grid-cols-2 font-medium text-center mb-5">
        {[["inbox", "Inbox"], ["sent", "Sent"]].map(([key, name]) => (
          <Link key={key} href={`/my/messages?box=${key}`} className={`p-2 hover:no-underline ${box === key ? "about-boxshadow" : "hover-about-boxshadow"}`}>{name}</Link>
        ))}
      </div>
      <Messages key={`${box}${params.to}`} box={box} messages={messages} to={toId(params.to)} friends={friends.map(({ id, display_name }) => ({ id, name: display_name }))} />
    </div>
  );
}
