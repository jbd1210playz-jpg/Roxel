"use client";

import { useActionState } from "react";
import AuthShell, { Field, field } from "@/app/_roxel/AuthShell";
import NoticeButton from "@/app/_roxel/NoticeButton";
import { authenticate } from "../lib/actions";

const other = "w-full bg-[#191a1f] border border-[#2b2e38] hover:bg-[#1f2126] rounded-lg h-11 text-sm font-semibold mt-2";

export default function LoginPage() {
    const [errorMessage, formAction, isPending] = useActionState(
        authenticate,
        undefined,
    );

    return (
        <AuthShell tab="login" title="Login to Roxel" text="Welcome back. Pick up where you left off.">
            <form action={formAction}>
                <Field label="Username"><input type="text" name="username" autoComplete="username" className={field} placeholder="Username" /></Field>
                <Field label="Password"><input type="password" name="password" autoComplete="current-password" className={field} placeholder="Password" /></Field>
                {errorMessage && (
                    <div role="alert" className="text-red-400 text-xs mb-3">{errorMessage}</div>
                )}
                <button className="w-full bg-emerald-600 disabled:opacity-60 rounded-lg h-11 text-[15px] font-bold" disabled={isPending}>
                    {isPending ? "Logging in…" : "Log In"}
                </button>
            </form>
            <div className="text-center text-sm my-4">
                <NoticeButton title="Forgot password" className="hover:underline" notice="Roxel can't send reset emails yet. Ask the site owner for help.">Forgot password or username?</NoticeButton>
            </div>
            <NoticeButton title="Email Me a One-Time Code" notice="This way of logging in isn't available yet. Use your username and password." className={other}>Email Me a One-Time Code</NoticeButton>
            <NoticeButton title="Use Another Device" notice="This way of logging in isn't available yet. Use your username and password." className={other}>Use Another Device</NoticeButton>
        </AuthShell>
    )
}
