import Link from "next/link";
import { notFound } from "next/navigation";

const PAGES = {
  "about-us": ["About Us", ["Roxel is a place to make an avatar, collect items, list experiences and meet friends.", "Roxel is an independent project. It is not affiliated with or endorsed by Roblox Corporation."]],
  jobs: ["Jobs", ["There are no open jobs right now."]],
  parents: ["Parents", ["Profiles, display names and creations on Roxel are public. Only friends can send each other messages.", "In Settings, under Privacy, you can turn off friend requests and hide the inventory.", "Remind children not to share their real name, address, school or phone number. Use Report Abuse on a profile or message if something is wrong."]],
  help: ["Help", ["Change your look: open Avatar in the sidebar, then click something you own to wear it.", "Get items: open Marketplace, pick an item and press Buy. Some items are free.", "Get Rox: new accounts start with some. You can also redeem a code or sell items you make on the Create page.", "Change your password: open Settings, then Security.", "Report someone: use the Report Abuse link on their profile."]],
  rules: ["Rules", ["No swear words.", "No account sharing or trading.", "No dating, and no asking for boyfriends or girlfriends.", "No asking for real life information such as phone numbers or email addresses.", "Breaking the rules gets a warning first. If it keeps happening, we may ask you to leave."]],
  terms: ["Terms", ["The terms haven't been written yet."]],
  privacy: ["Privacy", ["The privacy policy hasn't been written yet."]],
  accessibility: ["Accessibility", ["We want everyone to be able to use Roxel, but the site hasn't had a full accessibility check yet."]],
  cookies: ["Cookie Options", ["Roxel's own cookies are only used to sign you in and keep you signed in, so there is nothing to switch off."]],
};

export async function generateMetadata({ params }) {
  const { slug } = await params;
  return { title: Object.hasOwn(PAGES, slug) ? PAGES[slug][0] : "Info" };
}

export default async function InfoPage({ params }) {
  const { slug } = await params;
  if (!Object.hasOwn(PAGES, slug)) notFound();
  const [title, lines] = PAGES[slug];
  return (
    <div className="px-6 pt-5 max-w-3xl mx-auto">
      <h1 className="font-black text-3xl mb-4">{title}</h1>
      <div className="section rounded-lg p-6 space-y-3 text-gray-200">{lines.map((line) => <p key={line}>{line}</p>)}</div>
      {slug === "help" && <Link href="/info/rules" className="inline-block mt-4 font-medium">Read the rules</Link>}
    </div>
  );
}
