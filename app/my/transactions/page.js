import { redirect } from "next/navigation";

export default function MyTransactionsRedirect() {
  redirect("/transactions");
}
