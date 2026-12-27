"use server";

import { signIn } from "@/auth";
import { db } from "./data";
import { unstable_rethrow } from "next/navigation";

export async function authenticate(prevState, formData) {
    try {
        // Without this, signing in returns to the page it was sent from: /login.
        formData.set("redirectTo", "/home");
        await signIn("credentials", formData);
    } catch (error) {
        // A successful login redirects by throwing, so let that through.
        unstable_rethrow(error);
        console.error("Login failed:", error.type ?? error.message);
        // Only reached with the right password, so this tells nobody else about it.
        if (error.code === "suspended") {
            const name = String(formData.get("username"));
            const [user] = await db()`SELECT banned_until, ban_reason FROM users WHERE lower(username) = lower(${name}) OR email = ${name} ORDER BY email = ${name} DESC, username = ${name} DESC LIMIT 1`.catch(() => []);
            const until = user && new Date(user.banned_until).getUTCFullYear() < 2100 ? ` until ${new Date(user.banned_until).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}` : "";
            return `This account is suspended${until}.${user?.ban_reason ? ` Reason: ${user.ban_reason}` : ""}`;
        }
        switch(error.type) {
            case "CredentialsSignin":
                return 'Invalid username or password';
            case "CredentialsSignin":
                    throw error;
            default:
                return 'An error occurred';
        }
        throw error;
    }
}