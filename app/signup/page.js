"use client";

import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPerson, faPersonDress } from "@fortawesome/free-solid-svg-icons";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthShell, { Field, field } from "@/app/_roxel/AuthShell";
import NoticeButton from "@/app/_roxel/NoticeButton";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const YEAR = new Date().getFullYear();

const FormSchema = z.object({
    month: z.string().min(1, "Pick your birthday."), day: z.string().min(1, "Pick your birthday."), year: z.string().min(1, "Pick your birthday."),
    username: z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "Usernames are 3 to 20 letters, numbers or underscores."),
    password: z.string().min(15, "Password needs at least 15 characters.").max(72, "Password can be up to 72 characters."),
    look: z.enum(["", "a", "b"]),
}).refine((d) => new Date(Number(d.year), Number(d.month) - 1, Number(d.day)).getDate() === Number(d.day), { path: ["day"], message: "That date doesn't exist." });

export default function SignupPage() {
    const form = useForm({
        resolver: zodResolver(FormSchema),
        defaultValues: { month: "", day: "", year: "", username: "", password: "", look: "" },
    });
    const { errors, isSubmitting } = form.formState;
    const values = form.watch();
    const filled = values.month && values.day && values.year && values.username && values.password;

    const onSubmit = async ({ month, day, year, ...account }) => {
        try {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ ...account, invite: new URLSearchParams(window.location.search).get("invite")?.slice(0, 20), birthday: `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` }),
            });

            if (!response.ok) {
                const { error } = await response.json();
                form.setError("root", { message: error });
                return;
            }

            window.location.href = "/login";
        } catch (error) {
            console.error("Error submitting form:", error);
            form.setError("root", { message: "Couldn't sign up. Please try again." });
        }
    };

    const message = (errors.month ?? errors.day ?? errors.year ?? errors.username ?? errors.password ?? errors.root)?.message;
    return (
        <AuthShell tab="signup" title="Join Roxel" text="Create an account to play, customize your avatar, and connect.">
            <form onSubmit={form.handleSubmit(onSubmit)}>
                <div className="mb-4">
                    <span className="block text-[13px] font-semibold text-gray-300 mb-1.5">Discord</span>
                    <NoticeButton title="Link Discord" notice="Linking Discord isn't available yet. You can sign up without it." className={`${field} text-center font-bold !py-2.5`}>Link Discord</NoticeButton>
                </div>
                <fieldset className="mb-4">
                    <legend className="text-[13px] font-semibold text-gray-300 mb-1.5">Birthday</legend>
                    <div className="grid grid-cols-[1.5fr_1fr_1.25fr] gap-2">
                        <select {...form.register("month")} aria-label="Month" className={field}><option value="">Month</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
                        <select {...form.register("day")} aria-label="Day" className={field}><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i}>{i + 1}</option>)}</select>
                        <select {...form.register("year")} aria-label="Year" className={field}><option value="">Year</option>{Array.from({ length: 100 }, (_, i) => <option key={i}>{YEAR - i}</option>)}</select>
                    </div>
                </fieldset>
                <Field label="Username"><input type="text" {...form.register("username")} autoComplete="username" className={field} placeholder="Don't use your real name" /></Field>
                <Field label="Password"><input type="password" {...form.register("password")} autoComplete="new-password" className={field} placeholder="At least 15 characters" /></Field>
                <fieldset className="mb-4">
                    <legend className="text-[13px] font-semibold text-gray-300 mb-1.5">Gender (optional)</legend>
                    <div className="grid grid-cols-2 gap-2">
                        {[["a", "Female", faPersonDress], ["b", "Male", faPerson]].map(([key, name, icon]) => (
                            <button key={key} type="button" aria-label={name} aria-pressed={values.look === key} onClick={() => form.setValue("look", values.look === key ? "" : key)} className={`border rounded-lg py-2 grid place-items-center ${values.look === key ? "border-[#335fff] bg-[#335fff29]" : "border-[#2b2e38] bg-[#191a1f]"}`}>
                                <FontAwesomeIcon icon={icon} className="text-xl" />
                            </button>
                        ))}
                    </div>
                </fieldset>
                <p className="text-xs text-gray-400 mb-3">By clicking Sign Up, you create a Roxel account. See our <Link href="/info/terms" className="text-blue-400">Terms of Use</Link> and <Link href="/info/privacy" className="text-blue-400">Privacy Notice</Link>.</p>
                {message && <div role="alert" className="text-red-400 text-xs mb-3">{message}</div>}
                <button type="submit" disabled={!filled || isSubmitting} className={`w-full rounded-lg h-11 text-[15px] font-bold ${filled ? "bg-emerald-600" : "bg-emerald-600 opacity-60"}`}>Sign Up</button>
            </form>
        </AuthShell>
    );
}
