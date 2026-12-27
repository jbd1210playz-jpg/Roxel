import { redirect } from "next/navigation";
import TransactionsView from "./TransactionsView";
import { getMe, getTransactions } from "../lib/data";

export const metadata = {
  title: "My Transactions",
}

export default async function TransactionsPage() {
  const me = await getMe();
  if (!me) redirect("/login");
  return <TransactionsView username={me.display_name} balance={me.robux} transactions={await getTransactions(me.id)} now={Date.now()} />;
}
