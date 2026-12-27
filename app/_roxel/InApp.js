"use client";

import { useEffect } from "react";

// Marks Roxel as an app when it was installed from the browser (Add to Home Screen, or Install in Chrome).
export default function InApp() {
  useEffect(() => {
    if (window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches) document.cookie = "roxel_app=installed; path=/; max-age=31536000; samesite=lax; secure";
  }, []);
  return null;
}
