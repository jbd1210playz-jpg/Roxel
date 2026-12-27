import { redirect } from "next/navigation";
import TransactionsView from "./TransactionsView";
import { getMe, getTransactions, getTransactionTotals } from "../lib/data";

export const metadata = {
  title: "My Transactions",
}

export default async function TransactionsPage() {
  const me = await getMe();
  if (!me) redirect("/login");
  const [transactions, totals] = await Promise.all([getTransactions(me.id), getTransactionTotals(me.id)]);
  return <TransactionsView username={me.display_name} balance={me.robux} transactions={transactions} totals={totals} now={Date.now()} />;
}
