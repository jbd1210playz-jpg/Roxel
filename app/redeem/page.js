import { redirect } from "next/navigation";
import RedeemForm from "./RedeemForm";
import { getMe } from "../lib/data";

export const metadata = { title: "Redeem Codes" };

export default async function RedeemPage() {
  if (!(await getMe())) redirect("/login");
  return <RedeemForm />;
}
