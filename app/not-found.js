"use client";

import Avatar from "./_roxel/Avatar";

export default function NotFound() {
  return (
    <div className="max-w-4xl mx-auto w-full">
      <div className="bg-white bg-opacity-10 mt-20 flex p-6">
        <div className="flex-1">
          <div className="w-[55%] flex flex-col h-full">
            <div className="text-4xl w-full">
              Page cannot be found or no longer exists
            </div>
            <div className="mt-6 text-lg">
              404 | Page not found
            </div>
            <div className="flex-1 flex items-end">
              <div>
                <button
                  className="bg-white text-gray-700 p-1 font-medium px-6 rounded-lg text-lg"
                  type="button"
                  onClick={() => window.history.back()}
                >
                  Back
                </button>
                <button
                  className="bg-opacity-0 text-slate-300 p-1 font-medium px-6 rounded-lg text-lg border-[1px] border-slate-300 ml-3"
                  type="button"
                  onClick={() => { window.location.href = "/home"; }}
                >
                  Home
                </button>
              </div>
            </div>
          </div>
        </div>
        <div>
          <Avatar
            view="full"
            label="A confused builder"
            items={[
              { type: "face", style: "surprised", color: "#26282c", color2: "#b8404c" },
              { type: "hat", style: "cap", color: "#e8b13c", color2: "#c98a1e" },
              { type: "shirt", style: "jacket", color: "#33383f", color2: "#e8e4da" },
              { type: "pants", style: "jeans", color: "#3a5f95", color2: "#28456f" },
            ]}
            className="w-[300px] h-[300px]"
          />
        </div>
      </div>
    </div>
  );
}