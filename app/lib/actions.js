"use server";

import { signIn } from "@/auth";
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