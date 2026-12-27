"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const FormSchema = z.object({
    username: z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "Usernames are 3 to 20 letters, numbers or underscores."),
    password: z.string().min(6, "Password needs at least 6 characters.").max(72, "Password can be up to 72 characters."),
});

export default function SignupPage() {
    const form = useForm({
        resolver: zodResolver(FormSchema),
        defaultValues: {
            username: "",
            password: "",
        },
    });

    const onSubmit = async (data) => {
        const { username, password } = data;

        try {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ username, password }),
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

    return (
        <div className="mx-auto bg-[#393b3d] w-96 mt-10 p-4">
            <div className="text-center text-2xl font-black">Sign up and start having fun!</div>
            <div className="mt-4">
                <form onSubmit={form.handleSubmit(onSubmit)}>
                    <input
                        type="text"
                        {...form.register("username")}
                        className="w-full bg-neutral-900 text-white p-2 rounded-md"
                        placeholder="Username"
                    />
                    <input
                        type="password"
                        {...form.register("password")}
                        className="w-full bg-neutral-900 text-white p-2 rounded-md mt-2"
                        placeholder="Password"
                    />
                    {["username", "password", "root"].map((field) => form.formState.errors[field] && (
                        <div key={field} role="alert" className="text-red-500 text-xs mt-1">{form.formState.errors[field].message}</div>
                    ))}
                    <button
                        type="submit"
                        disabled={form.formState.isSubmitting}
                        className="w-full border border-gray-400 text-white p-1 rounded-md mt-2"
                    >
                        Sign Up
                    </button>
                </form>
                <div className="text-center mt-12">
                    <a href="/login">Already have an account? Sign in.</a>
                </div>
            </div>
        </div>
    );
}