import Link from "next/link";
import NavItem from "../NavItem";
import Image from "next/image";
import { getMe, getNews } from "../lib/data";
import ClientWrapper from "./ClientWrapper";
import HeaderUserSection from "./HeaderUserSection";

export default async function Header() {
  const me = await getMe().catch(() => null);
  const session = me && { user: true, userData: { id: me.id, username: me.username, robux: me.robux } };

  const news = me && await getNews(me.id).catch(() => ({}));

  return (
    <div className="header flex px-3 items-stretch">
      <div className="flex-1 flex items-stretch">
        <div className="flex items-center ml-2">
          <Link href="/home" className="flex items-center">
            <Image
              src="/roxel-logo-dark.svg"
              alt="Roxel"
              width={118}
              height={30}
            />
          </Link>
        </div>
        <div className="pl-3 hidden md:flex">
          <NavItem href="/chart">Charts</NavItem>
          <NavItem href="/catalog">Marketplace</NavItem>
          <NavItem href="/create">Create</NavItem>
          <NavItem href="/upgrades/robux">Rox</NavItem>
        </div>

        <div className="ml-3 xl:ml-5 hidden md:flex items-center">
          <ClientWrapper />
        </div>
      </div>
      <div className="flex items-center py-1">
        {session?.user ? (
          <>
            <HeaderUserSection session={session} isAdmin={me.is_admin} news={news}
              me={{ display_name: me.display_name, is_verified: me.is_verified, plus: me.plus, skin_color: me.skin_color, worn: me.worn }} />
          </>
        ) : (
          <>
            <Link href="/signup" className="mr-2">
              <button className="bg-emerald-600 h-7 px-3 text-[13px] font-bold rounded-lg">
                Sign Up
              </button>
            </Link>
            <Link href="/login">
              <button className="border border-[#d0d9fb29] h-7 px-3 text-[13px] font-semibold rounded-lg">
                Log In
              </button>
            </Link>
          </>
        )}
      </div>
    </div>
  );
}