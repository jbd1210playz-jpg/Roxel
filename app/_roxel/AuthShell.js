import Image from "next/image";
import Link from "next/link";
import AuthPicture from "./AuthPicture";

export default function AuthShell({ tab, title, text, children }) {
  const pill = (on) => `px-3 py-1 rounded-md text-sm font-bold hover:no-underline ${on ? "bg-emerald-600 text-white" : "text-gray-300"}`;
  return (
    <div className="fixed inset-0 z-50 bg-[#0f1013] flex">
      <div className="w-full md:w-[400px] shrink-0 h-full overflow-y-auto border-r border-[#1d1f24] flex flex-col px-7 py-6">
        <div className="flex items-center justify-between">
          <Link href="/home"><Image src="/roxel-logo-dark.svg" width={118} height={30} alt="Roxel" /></Link>
          <nav className="border border-[#2a2c32] rounded-lg p-1 flex"><Link href="/login" className={pill(tab === "login")}>Log In</Link><Link href="/signup" className={pill(tab === "signup")}>Sign Up</Link></nav>
        </div>
        <div className="my-auto py-8">
          <h1 className="text-[27px] font-black">{title}</h1>
          <p className="text-sm text-gray-400 mt-2 mb-5">{text}</p>
          {children}
        </div>
        <div className="border-t border-[#2a2c32] pt-4 text-xs text-gray-400 flex gap-4"><span>© 2026 Roxel</span><Link href="/info/terms">Terms</Link><Link href="/info/privacy">Privacy</Link></div>
      </div>
      <div className="hidden md:block relative flex-1 overflow-hidden">
        <AuthPicture />
        <Link href="/home" className="absolute top-6 right-6 bg-black bg-opacity-70 rounded-full px-4 py-2 text-sm font-bold hover:no-underline">Explore Roxel</Link>
        <div className="absolute bottom-5 right-6 text-right"><div className="text-2xl font-black">Build. Play. Connect.</div><div className="text-sm text-gray-300">Explore experiences with your friends on Roxel.</div></div>
      </div>
    </div>
  );
}

export const field = "w-full bg-[#17191d] border border-[#2a2c32] rounded-lg px-3 py-2 text-sm text-white placeholder:text-gray-500";
export const Field = ({ label, children }) => <label className="block mb-4"><span className="block text-xs font-bold mb-2">{label}</span>{children}</label>;
