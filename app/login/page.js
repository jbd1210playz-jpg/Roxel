"use client";

import { useActionState } from "react";
import NoticeButton from "@/app/_roxel/NoticeButton";
import { authenticate } from "../lib/actions";

export default function LoginPage() {
    const [errorMessage, formAction, isPending] = useActionState(
        authenticate,
        undefined,
    );

    return (
        <div className="mx-auto bg-[#393b3d] w-96 mt-10 p-4">
            <div className="text-center text-2xl font-black">Login to Roxel</div>
            <div className="mt-4">
                <form action={formAction}>
                    <input type="text" name="username" className="w-full bg-neutral-900 text-white p-2 rounded-md" placeholder="Username" />

                    <input type="password" name="password" className="w-full bg-neutral-900 text-white p-2 rounded-md mt-2" placeholder="Password" />
                    {errorMessage && (
                        <div className="text-red-500 text-xs mt-1">{errorMessage}</div>
                    )}
                    <button
                        className="w-full border border-gray-400 text-white p-1 rounded-md mt-2"
                        aria-disabled={isPending}
                    >
                        Log In
                    </button>
                </form>
                <div className="text-center mt-2">
                    <NoticeButton title="Forgot password" className="hover:underline" notice="Roxel can't send reset emails yet. Ask the site owner for help.">Forgot password or username?</NoticeButton>
                </div>
                <hr className="my-4 brightness-50" />

                <div className="text-center">
                    <NoticeButton title="Email Me a One-Time Code" notice="This way of logging in isn't available yet. Use your username and password." className="w-full border border-gray-400 text-white p-1 rounded-md">
                        Email Me a One-Time Code
                    </NoticeButton>
                    <NoticeButton title="Use Another Device" notice="This way of logging in isn't available yet. Use your username and password." className="w-full border border-gray-400 text-white p-1 rounded-md mt-2">
                        Use Another Device
                    </NoticeButton>
                </div>
                <div className="text-center mt-12">
                    <a href="/signup">Don&apos;t have an account? Sign Up</a>
                </div>
            </div>
        </div>
    )
}