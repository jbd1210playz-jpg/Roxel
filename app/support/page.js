import Link from "next/link";
import { getBanner } from "../lib/data";
import { button } from "../_roxel/styles";

export const metadata = { title: "Donate & Support" };
export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const { link } = await getBanner();
  const card = "section rounded-lg p-5 flex flex-col items-start", go = `${button.outline} mt-4 hover:no-underline`;
  return (
    <div className="px-4 md:px-8 pt-8 max-w-[1000px]">
      <h1 className="font-extrabold text-[34px] mb-5">Donate &amp; Support</h1>
      <div className="grid md:grid-cols-3 gap-4">
        <div className={card}><h2 className="font-bold text-lg">Donate</h2><p className="text-gray-300 mt-1 flex-1">Donations aren&apos;t set up yet. The best way to help is to invite friends.</p><Link href="/upgrades/robux" className={go}>Get your invite link</Link></div>
        <div className={card}><h2 className="font-bold text-lg">Get help</h2><p className="text-gray-300 mt-1 flex-1">Answers about accounts, Rox and playing.</p><Link href="/info/help" className={go}>Help</Link></div>
        <div className={card}><h2 className="font-bold text-lg">Report a problem</h2><p className="text-gray-300 mt-1 flex-1">Tell the admins about someone breaking the rules.</p><Link href="/report-abuse" className={go}>Report</Link></div>
      </div>
      {link && <p className="mt-6">Chat with us: <a href={link} target="_blank" rel="noopener noreferrer" className="underline">{link}</a></p>}
    </div>
  );
}
