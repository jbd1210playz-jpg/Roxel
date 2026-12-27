"use client";

import { button } from "./_roxel/styles";

export default function ErrorPage({ reset }) {
  return (
    <div className="max-w-xl mx-auto mt-20 section p-8 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-gray-300">Roxel couldn&apos;t load this page. If you run this site, check that DATABASE_URL is set and that you ran npm run db:setup.</p>
      <button type="button" className={`${button.primary} mt-5`} onClick={reset}>Try Again</button>
    </div>
  );
}
