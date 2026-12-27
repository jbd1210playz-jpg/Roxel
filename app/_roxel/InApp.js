"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Is this page inside a Roxel app? Phone apps say so in their name, the Windows app is a WebView2 window,
// and Roxel installed from a browser opens without browser bars.
export const isApp = () => /RoxelApp\//.test(navigator.userAgent) || Boolean(window.chrome?.webview) || Boolean(window.navigator.standalone) || window.matchMedia("(display-mode: standalone)").matches;
const remember = () => { document.cookie = `roxel_app=1; path=/; max-age=31536000; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`; };

export default function InApp() {
  useEffect(() => { if (isApp()) remember(); }, []);
  return null;
}

// On the download page: an app never needs it, so go straight back to the game.
export function OpenInApp({ id }) {
  const router = useRouter();
  useEffect(() => {
    if (!isApp()) return;
    remember();
    if (document.cookie.includes("roxel_app=")) router.replace(`/play/${id}`);
  }, [id, router]);
  return null;
}
