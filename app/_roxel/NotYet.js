import Link from "next/link";
import { button } from "./styles";

export default function NotYet({ title, children, href, link }) {
  return (
    <div className="px-6 pt-5 max-w-3xl mx-auto">
      <h1 className="font-black text-3xl mb-4">{title}</h1>
      <div className="section rounded-lg p-8 text-center">
        <p className="text-gray-300">{children}</p>
        <Link href={href} className={`${button.primary} inline-block mt-5 hover:no-underline`}>{link}</Link>
      </div>
    </div>
  );
}
