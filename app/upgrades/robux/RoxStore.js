"use client";

import Link from "next/link";
import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRightArrowLeft, faCircleCheck, faGift, faPaintbrush, faPiggyBank, faTicket, faUserGroup } from "@fortawesome/free-solid-svg-icons";
import NoticeButton from "@/app/_roxel/NoticeButton";
import { PlusIcon, RoxIcon } from "@/app/_roxel/Rox";
import { ErrorText, Modal, button, useAction } from "@/app/_roxel/ui";
import { DAILY, INVITE, PLUS, commas, shortDate } from "@/app/lib/catalog";
import { buyPlus, claimDaily } from "@/app/lib/roxel-actions";

const flat = "rounded-lg h-10 font-bold text-sm bg-white bg-opacity-10";
const panel = { backgroundColor: "var(--pf-panel)" };
const Title = ({ icon, children, side }) => <div className="flex items-center gap-3 mb-3"><span className="w-7 text-2xl flex justify-center">{icon}</span><h2 className="text-[27px] font-extrabold flex-1">{children}</h2>{side && <span className="text-sm font-medium text-gray-300 text-right">{side}</span>}</div>;

// A grid bent by a few waves.
function Waves() {
  const bend = (x, y) => [x + 26 * Math.sin(y / 38 + x / 170), y + 20 * Math.sin(x / 74 + y / 90)];
  const line = (points) => `M${points.map(([x, y]) => bend(x, y).map((n) => n.toFixed(1)).join(" ")).join("L")}`;
  const steps = (n, size) => Array.from({ length: n }, (_, i) => i * size);
  const path = [...steps(46, 20).map((x) => line(steps(16, 18).map((y) => [x, y - 20]))), ...steps(14, 20).map((y) => line(steps(46, 20).map((x) => [x, y - 20])))].join("");
  return <svg viewBox="0 0 900 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 w-full h-full [mask-image:radial-gradient(60%_90%_at_50%_20%,#000,transparent)]"><path d={path} fill="none" stroke="#fff" strokeOpacity="0.09" /></svg>;
}

function Daily({ day, claimed }) {
  const { run, pending, error } = useAction();
  const when = (i) => (i - day === 1 ? "Tomorrow" : `In ${i - day} days`);
  return (
    <section>
      <Title icon={<FontAwesomeIcon icon={faGift} />} side={`Day ${day} of 7`}>Daily Rox</Title>
      <div className="rounded-2xl p-5 flex flex-col gap-5" style={panel}>
        {DAILY.map((amount, index) => {
          const i = index + 1, done = i < day || (i === day && claimed), today = i === day && !claimed;
          return (
            <div key={i} className="grid grid-cols-[1fr_auto_120px] md:grid-cols-[250px_1fr_200px] items-center gap-3">
              <span className="flex items-center gap-2 text-[26px] leading-none font-extrabold tracking-wide"><RoxIcon className="w-6 h-6" />{amount}</span>
              <span><span className="inline-flex items-center gap-2 rounded-full bg-white bg-opacity-10 h-6 px-2.5 text-xs font-bold">{done && <FontAwesomeIcon icon={faCircleCheck} />}{today ? "Today" : `Day ${i}`}</span></span>
              <button type="button" disabled={!today || pending} onClick={() => run(claimDaily)} className={today ? "rounded-lg h-10 font-bold text-sm bg-[#335fff] hover:brightness-110" : `${flat} text-gray-400`}>{done ? "Claimed" : today ? (pending ? "Claiming…" : "Claim") : when(i)}</button>
            </div>
          );
        })}
      </div>
      <ErrorText>{error}</ErrorText>
      <p className="text-sm text-gray-300 mt-3">Each day in a row pays more, up to 350 on Day 7, then it goes back to Day 1. Missing a day starts it over. Days start at midnight UTC.</p>
    </section>
  );
}

function Plus({ active, until, next, balance }) {
  const { run, pending, error, setError } = useAction();
  const [ask, setAsk] = useState(false);
  const always = active && new Date(until).getUTCFullYear() >= 2090;
  const card = "rounded-2xl border p-3 flex flex-col";
  const row = (icon, text) => <li key={text} className="flex items-center gap-4 font-medium text-sm min-h-[32px]"><span className="w-5 flex justify-center text-base">{icon}</span>{text}</li>;
  const paysBefore = active && new Date(next) <= new Date(until);
  const action = `${active ? "Extend +2 Weeks" : "Get 2 Weeks"} (${PLUS.price} Rox)`;
  return (
    <section id="plus" className="scroll-mt-4">
      <Title icon={<PlusIcon className="w-7 h-7" />} side={always ? "Always active" : active ? `Active until ${shortDate(until)}` : "Not active"}>Roxel Plus</Title>
      <div className="grid md:grid-cols-2 gap-3">
        <div className={card} style={{ borderColor: "var(--pf-line)" }}>
          <div className="flex font-bold mb-2"><h3 className="flex-1">Roxel Plus</h3><span className="text-sm">{PLUS.card}</span></div>
          <ul className="mb-4">
            {row(<RoxIcon className="w-5 h-5" />, paysBefore ? `${PLUS.weekly} Rox arrives automatically on ${shortDate(next)}.` : `${PLUS.weekly} Rox every week`)}
            {row(<PlusIcon />, "Roxel Plus badge next to your name")}
            {row(<FontAwesomeIcon icon={faArrowRightArrowLeft} />, "Trading access across Roxel")}
            {row(<FontAwesomeIcon icon={faPaintbrush} />, "Customize profile and app theme")}
          </ul>
          <NoticeButton title="Card payments" notice="Card payments aren't set up on Roxel yet, so nothing was charged. You can get Plus with Rox instead." className={`${flat} w-full mt-auto`}>{PLUS.card}/month</NoticeButton>
        </div>
        <div className={card} style={{ borderColor: "var(--pf-line)" }}>
          <div className="flex font-bold mb-2"><h3 className="flex-1">Plus 2 Weeks</h3><span className="text-sm">{PLUS.price} Rox</span></div>
          <ul className="mb-4 md:mt-4">
            {row(<PlusIcon />, "Everything in Roxel Plus")}
            {row(<RoxIcon className="w-5 h-5" />, `+${PLUS.weekly} Rox every week`)}
            {row(<FontAwesomeIcon icon={faPiggyBank} />, "Activate or extend by 14 days using Rox")}
          </ul>
          <button type="button" disabled={always} onClick={() => { setError(null); setAsk(true); }} className={`${flat} w-full mt-auto hover:bg-opacity-20 disabled:text-gray-400`}>{always ? "Always active" : action}</button>
        </div>
      </div>
      {ask && (
        <Modal title="Roxel Plus" onClose={() => setAsk(false)}>
          <p>{active ? "Add 14 days to Plus" : "Get Plus for 14 days"} for {PLUS.price} Rox? You have {commas(balance)} Rox.</p>
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-3 mt-5"><button type="button" disabled={pending || balance < PLUS.price} className={button.primary} onClick={() => run(buyPlus, () => setAsk(false))}>{pending ? "Buying…" : balance < PLUS.price ? "Not enough Rox" : "Buy Now"}</button><button type="button" className={button.outline} onClick={() => setAsk(false)}>Cancel</button></div>
        </Modal>
      )}
    </section>
  );
}

function More({ username, invited, earned }) {
  const [copied, setCopied] = useState(""), wide = `${flat} w-full md:w-[200px] inline-flex items-center justify-center hover:no-underline hover:bg-opacity-20 shrink-0`;
  const copy = async () => {
    const link = `${window.location.origin}/signup?invite=${username}`;
    try { await navigator.clipboard.writeText(link); setCopied("Copied"); } catch { setCopied(link); }
  };
  const row = (icon, title, text, action) => <div className="flex flex-col md:flex-row md:items-center gap-3"><FontAwesomeIcon icon={icon} className="w-6 text-xl hidden md:block" /><div className="flex-1"><h3 className="font-bold text-sm">{title}</h3><p className="text-sm text-gray-300 mt-1">{text}</p></div>{action}</div>;
  return (
    <section>
      <h2 className="text-[27px] font-extrabold mb-3">More ways to get Rox</h2>
      <div className="rounded-2xl p-5 flex flex-col gap-6" style={panel}>
        {row(faTicket, "Codes", "Codes go out at events and on the Discord.", <Link href="/redeem" className={wide}>Redeem</Link>)}
        {row(faUserGroup, "Invite Friends", <>Share your invite link: you get {INVITE.you} Rox and your friend gets +{INVITE.friend} Rox. You can earn from up to {INVITE.max} friends. ({invited} invited · {commas(earned)} Rox earned)</>, <button type="button" onClick={copy} className={wide}>{copied === "Copied" ? "Copied" : "Copy Invite Link"}</button>)}
        {copied && copied !== "Copied" && <input readOnly value={copied} aria-label="Your invite link" onFocus={(e) => e.target.select()} className="w-full bg-black bg-opacity-30 rounded-lg p-2 text-sm" />}
      </div>
    </section>
  );
}

export default function RoxStore({ me, day, claimed, invited, earned }) {
  return (
    <div className="relative">
      <div className="absolute inset-x-0 top-0 h-[240px]"><Waves /></div>
      <div className="relative max-w-[752px] mx-auto px-4 md:px-0">
        <h1 className="text-center text-[56px] font-black pt-10 pb-12">Rox</h1>
        <div className="flex flex-col gap-20"><Daily day={day} claimed={claimed} /><Plus {...me} /><More username={me.username} invited={invited} earned={earned} /></div>
      </div>
    </div>
  );
}
