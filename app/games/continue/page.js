import { redirect } from "next/navigation";

// "See All" on the home page links here.
export default function ContinueRedirect() {
  redirect("/charts");
}
