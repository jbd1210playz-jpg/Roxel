"use client";

import { useEffect } from "react";
import { recordSearch } from "../lib/roxel-actions";

export default function RecordSearch({ keyword }) {
  useEffect(() => { recordSearch(keyword); }, [keyword]);
  return null;
}
