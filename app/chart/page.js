import { redirect } from "next/navigation";

// The header links to /chart; the page itself lives at /charts.
export default function ChartRedirect() {
  redirect("/charts");
}
