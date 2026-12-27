"use client";

import { setGroupMembership } from "@/app/lib/roxel-actions";
import { ErrorText, button, useAction } from "@/app/_roxel/ui";

export default function JoinButton({ groupId, joined }) {
  const { run, pending, error } = useAction();
  return (
    <div>
      <button type="button" disabled={pending} className={joined ? button.outline : button.primary} onClick={() => run(() => setGroupMembership({ groupId, on: !joined }))}>{joined ? "Leave Group" : "Join Group"}</button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
