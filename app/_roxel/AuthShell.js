import Image from "next/image";
import Link from "next/link";
import AuthPicture from "./AuthPicture";

export default function AuthShell({ tab, title, text, children }) {
  const mode = (on) => `text-center text-sm pt-2 pb-[9px] border-b-2 -mb-px hover:no-underline hover:text-white ${on ? "border-[#f7f7f8] font-bold" : "border-transparent font-semibold text-gray-400"}`;
  return (
    <div className="fixed inset-0 z-50 bg-[#0f1014] flex">
      <div className="w-full md:w-[clamp(338px,28vw,420px)] shrink-0 h-full overflow-y-auto flex flex-col px-5 pt-[42px] pb-6 [&>*]:w-full [&>*]:max-w-[380px] [&>*]:mx-auto">
        <nav aria-label="Log in or sign up" className="grid grid-cols-2 border-b border-[#272930]"><Link href="/login" aria-current={tab === "login" ? "page" : undefined} className={mode(tab === "login")}>Log In</Link><Link href="/signup" aria-current={tab === "signup" ? "page" : undefined} className={mode(tab === "signup")}>Sign Up</Link></nav>
        <div className="!my-auto py-7">
          <Link href="/home" className="inline-block mb-6"><Image src="/roxel-logo-dark.svg" width={134} height={34} alt="Roxel" /></Link>
          <h1 className="text-[26px] font-bold">{title}</h1>
          <p className="text-sm text-gray-400 mt-2 mb-5">{text}</p>
          {children}
        </div>
        <div className="border-t border-[#2b2e38] pt-4 text-xs text-gray-400 flex gap-4"><span>© 2026 Roxel</span><Link href="/info/terms">Terms</Link><Link href="/info/privacy">Privacy</Link></div>
      </div>
      <div className="hidden md:block relative flex-1 overflow-hidden">
        <AuthPicture /><div className="absolute inset-0 bg-[linear-gradient(90deg,#0f1014_0%,rgba(15,16,20,.55)_35%,rgba(15,16,20,.2)_100%)]" />
        <Link href="/home" className="absolute top-6 right-6 bg-black bg-opacity-70 rounded-full px-4 py-2 text-sm font-bold hover:no-underline">Explore Roxel</Link>
        <div className="absolute bottom-5 right-6 text-right"><div className="text-2xl font-black">Build. Play. Connect.</div><div className="text-sm text-gray-300">Explore experiences with your friends on Roxel.</div></div>
      </div>
    </div>
  );
}

export const field = "w-full h-[42px] bg-[#191a1f] border border-[#2b2e38] rounded-lg px-3 text-sm text-white placeholder:text-[#717686]";
export const Field = ({ label, children }) => <label className="block mb-4"><span className="block text-[13px] font-semibold text-gray-300 mb-1.5">{label}</span>{children}</label>;
