import { button } from "@/app/_roxel/styles";

export const metadata = { title: "Download" };

const APPS = [
  ["Roxel for Windows", "Play Roxel in its own window.", "/downloads/Roxel.exe", "Windows 10 or 11"],
  ["Roxel Studio for Windows", "Build your own games.", "/downloads/Roxel-Studio.exe", "Windows 10 or 11"],
  ["Roxel for Android", "Play Roxel on a phone or tablet.", "/downloads/Roxel.apk", "Android 7 or newer"],
];

export default function DownloadPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 pt-5">
      <h1 className="font-black text-3xl mb-5">Download</h1>
      <div className="grid md:grid-cols-3 gap-4">
        {APPS.map(([name, text, file, needs]) => (
          <div key={file} className="section rounded-lg p-5 flex flex-col">
            <h2 className="font-bold text-xl">{name}</h2><p className="mt-1">{text}</p><p className="text-sm text-gray-400 mt-1 mb-5">{needs}</p>
            <a href={file} download className={`${button.primary} mt-auto text-center hover:no-underline`}>Download</a>
          </div>
        ))}
      </div>
      <p className="text-gray-300 text-sm mt-5">Windows may say it doesn&apos;t recognize these apps, because they aren&apos;t signed by a paid certificate. Choose More info, then Run anyway. On iPhone, open Roxel in Safari, tap Share, then Add to Home Screen.</p>
    </div>
  );
}
