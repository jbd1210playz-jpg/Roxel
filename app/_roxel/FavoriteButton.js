"use client";

import { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faStar } from "@fortawesome/free-solid-svg-icons";
import { setExperienceFavorite, setItemFavorite } from "../lib/roxel-actions";
import { commas } from "../lib/catalog";
import { ErrorText, useAction } from "./ui";

export default function FavoriteButton({ kind, id, favorited, count }) {
  const [on, setOn] = useState(favorited);
  const { run, pending, error } = useAction();
  const save = kind === "item" ? setItemFavorite : setExperienceFavorite;
  const total = count + (on ? 1 : 0) - (favorited ? 1 : 0);
  return (
    <div>
      <button type="button" aria-pressed={on} disabled={pending}
        className={`flex items-center gap-2 font-medium ${on ? "text-yellow-400" : "text-gray-300 hover:text-white"}`}
        onClick={() => run(() => save({ id, on: !on }), () => setOn(!on))}>
        <FontAwesomeIcon icon={faStar} />
        {on ? "Favorited" : "Favorite"} <span className="text-gray-400">{commas(total)}</span>
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
