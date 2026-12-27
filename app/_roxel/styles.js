// Class names shared by server and client components.
const base = "inline-flex items-center justify-center min-h-[36px] rounded-lg px-4 py-1.5 text-[15px] font-semibold transition-colors hover:no-underline disabled:opacity-50 disabled:cursor-not-allowed";
export const button = {
  primary: `${base} bg-emerald-600 text-white hover:brightness-90`,
  outline: `${base} bg-[#d0d9fb1f] hover:bg-[#d0d9fb33]`,
  chip: "inline-flex items-center justify-center h-8 rounded-full px-4 text-sm font-semibold bg-[#d0d9fb1f] hover:bg-[#d0d9fb33]",
  chipOn: "inline-flex items-center justify-center h-8 rounded-full px-4 text-sm font-semibold bg-[#f7f7f8] text-[#191a1f]",
};
export const input = "w-full min-h-[40px] bg-[#191a1f] border border-[#363a46] text-white px-3 py-2 rounded-lg placeholder:text-[#8f95a6]";
