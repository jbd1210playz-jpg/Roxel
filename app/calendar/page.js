import { redirect } from "next/navigation";
import Doors from "./Doors";
import { getCalendar, getMe } from "../lib/data";

export const metadata = { title: "Christmas Calendar" };

export default async function CalendarPage() {
  const me = await getMe();
  if (!me) redirect("/login");
  const { today, claimed } = await getCalendar(me.id);
  const [, month, day] = today.split("-").map(Number);
  return (
    <div className="px-4 md:px-8 pt-8 max-w-[1000px]">
      <h1 className="font-extrabold text-[34px] mb-1">Christmas Calendar</h1>
      <p className="text-gray-300 mb-6">{month === 12 ? "Open one door a day in December for free Rox. A door closes when its day ends, at midnight UTC." : "The calendar opens on December 1."}</p>
      {month === 12 && <Doors today={day} claimed={claimed} />}
    </div>
  );
}
