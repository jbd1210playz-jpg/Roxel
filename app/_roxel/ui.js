"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export { button, input } from "./styles";

// Runs a server action, tracks the busy state and keeps any error message.
export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState(null);
  const router = useRouter();
  const run = (fn, onDone) => start(async () => {
    setError(null);
    let result;
    try {
      result = await fn();
    } catch {
      result = { error: "Couldn't reach Roxel. Check your connection and try again." };
    }
    if (result?.error === "Log in to do that.") router.push("/login");
    else if (result?.error) setError(result.error);
    else onDone?.(result);
  });
  return { run, pending, error, setError };
}

export const ErrorText = ({ children }) => (children ? <div role="alert" className="text-red-400 text-sm mt-2">{children}</div> : null);

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0ea6] flex items-center justify-center p-4" onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="bg-[#191a1f] border border-[#363a46] rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center mb-4">
          <div className="text-xl font-bold flex-1">{title}</div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" className="px-2 text-xl text-gray-300">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Label = ({ text, children }) => (
  <label className="block mb-3">
    <span className="text-sm font-bold text-neutral-400 block mb-1">{text}</span>
    {children}
  </label>
);
