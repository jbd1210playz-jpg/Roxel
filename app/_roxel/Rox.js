// The Rox coin and a price label. Rox is demo currency that only exists on Roxel.
import { commas } from "../lib/catalog";

export function RoxIcon({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 28 28" className={`inline-block shrink-0 ${className}`} aria-hidden="true">
      <circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M10.5 20V8.5H15Q18.5 8.5 18.5 12T15 15.5H10.5M14.5 15.5L18.5 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Price({ price, onSale = true, className = "" }) {
  if (!onSale) return <span className={`text-gray-400 ${className}`}>Off Sale</span>;
  if (price === 0) return <span className={className}>Free</span>;
  return <span className={`inline-flex items-center gap-1 ${className}`}><RoxIcon />{commas(price)}</span>;
}

export const PlusIcon = ({ className = "w-5 h-5" }) => (
  <svg viewBox="0 0 28 28" className={`inline-block shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="14" cy="14" r="11" strokeDasharray="58 11" transform="rotate(-62 14 14)" /><path d="M14 9v10M9 14h10" />
  </svg>
);
