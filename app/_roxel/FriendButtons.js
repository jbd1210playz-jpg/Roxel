"use client";

import Link from "next/link";
import { setFollow, setFriend } from "../lib/roxel-actions";
import { ErrorText, button, useAction } from "./ui";

const LABELS = { none: "Add Friend", sent: "Cancel Request", received: "Accept Request", friends: "Unfriend" };

export default function FriendButtons({ userId, friendship, follows, compact = false, canMessage = false }) {
  const { run, pending, error } = useAction();
  const adding = friendship === "none" || friendship === "received";
  const size = compact ? "!px-2 !py-1 text-xs mt-1" : "";
  return (
    <div>
      <div className={compact ? "flex flex-col" : "flex gap-2"}>
        <button type="button" disabled={pending} className={`${adding ? button.primary : button.outline} ${size}`} onClick={() => run(() => setFriend({ userId, on: adding }))}>
          {compact && friendship === "received" ? "Accept" : LABELS[friendship]}
        </button>
        {friendship === "received" && <button type="button" disabled={pending} className={`${button.outline} ${size}`} onClick={() => run(() => setFriend({ userId, on: false }))}>Decline</button>}
        {canMessage && <Link href={`/my/messages?to=${userId}`} className={`${button.outline} hover:no-underline`}>Message</Link>}
        {!compact && <button type="button" disabled={pending} className={button.outline} onClick={() => run(() => setFollow({ userId, on: !follows }))}>{follows ? "Unfollow" : "Follow"}</button>}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
