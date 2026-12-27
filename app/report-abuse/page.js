import Link from "next/link";
import ReportForm from "./ReportForm";
import { getMe, getProfile, toId } from "../lib/data";

export const metadata = {
  title: "Report Abuse",
}

export default async function ReportAbusePage({ searchParams }) {
  const id = toId((await searchParams).userId);
  const [me, user] = await Promise.all([getMe(), id && getProfile(id)]);
  return (
    <div className="mt-5 mx-auto max-w-5xl">
      <h1 className="text-3xl font-bold">Report Abuse</h1>
      <div className="bg-neutral-700 w-full mt-4 p-3">
        <div className="w-full border-b-[1px] border-neutral-300 pb-3 text-lg font-medium ">
          Tell us how you think {user ? user.display_name : "someone"} is breaking the rules of Roxel.
        </div>
        <ReportForm userId={user?.id ?? null} signedIn={Boolean(me)} />

        <div className="w-full border-b-[1px] mt-3 border-neutral-300 pb-3 text-lg font-medium">
          Not sure if the thing you are trying to report is really against the rules?
        </div>
        <div className="mt-2">
          Some of the basic rules of Roxel include the following:
          <ul className="list-disc ml-9">
            <li>No swear words</li>
            <li>No account sharing or trading</li>
            <li>No dating - no asking for boyfriends or girlfriends</li>
            <li>
              No asking real life info about each other -
              no asking for phone numbers or email addresses
            </li>
          </ul>
          <Link
            href="/info/rules"
            className="py-3 block font-medium"
          >
            Read all rules.
          </Link>
          Users who don&apos;t follow the rules
          will get a warning at first but if they keep it up we may ask them to not
          come to Roxel anymore. That way we can keep Roxel fun and safe!
        </div>
      </div>
    </div>
  );
}