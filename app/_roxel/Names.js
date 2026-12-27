import { PlusIcon } from "./Rox";

// A display name with the badges its owner really has.
export default function Names({ user, className = "", plus = true }) {
  return <span className={`flex items-center gap-1 min-w-0 ${className}`}><span className="truncate">{user.display_name}</span>{user.is_verified && <span className="icon-verified-small shrink-0" title="Verified" />}{plus && user.plus && <span title="Roxel Plus" className="shrink-0 leading-none"><PlusIcon className="w-[18px] h-[18px]" /></span>}</span>;
}
