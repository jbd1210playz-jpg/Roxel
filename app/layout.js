
import InApp from "./_roxel/InApp";
import PhoneNav from "./_roxel/PhoneNav";
import ChatMenu from "./_chatmenu/ChatMenu";
import Footer from "./Footer";
import GlobalAlert from "./GlobalAlert";
import "./globals.css";
import "./icons.css";
import "./roxel.css";
import Header from "./Header/Header";
import Sidebar from "./_sidebar/Sidebar";
import { getBanner, getMe } from "./lib/data";
import { accentStyle, backgroundStyle, profilePalette } from "./lib/themes";

import { config } from '@fortawesome/fontawesome-svg-core'
import '@fortawesome/fontawesome-svg-core/styles.css'
config.autoAddCss = false

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#191b1d" };

export const metadata = {
  icons: { apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "Roxel", statusBarStyle: "black" },
  title: {
    template: "%s - Roxel",
    default: "Roxel",
  }
}


export default async function RootLayout({ children }) {
  const me = await getMe().catch(() => null);
  const theme = me?.theme ?? {};
  const tint = profilePalette(me?.plus ? theme.profile : "");
  const banner = await getBanner().catch(() => ({ text: "" }));
  return (
    <html lang="en">
      <body
        className={`antialiased`}
        style={{ ...tint.vars, "--app-page": tint.page || "#232527", ...backgroundStyle(theme.site, { dim: true }), backgroundAttachment: theme.site ? "fixed" : undefined, ...accentStyle(theme.accent) }}
        data-themed={theme.site ? "" : undefined}
        data-tint={tint.page && !theme.site ? "" : undefined}
        data-accent={theme.accent ? "" : undefined}
      >
        <InApp />
        <Header />
        <div className="flex">
          <Sidebar />
          <div className="roxel-scroller overflow-y-auto flex flex-col overflow-x-hidden h-[calc(100dvh-42px)] flex-1 min-w-0 pb-[72px] md:pb-0">
            <GlobalAlert {...banner} />
            <div className="flex-grow">
              {children}
            </div>
            <Footer />
          </div>
        </div>
        <div className="hidden md:block"><ChatMenu /></div>
        <PhoneNav />
      </body>
    </html>
  );
}
