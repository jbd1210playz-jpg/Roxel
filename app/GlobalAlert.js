// The strip across the top of every page. Admins change it in the admin panel.
export default function GlobalAlert({ text, link }) {
  if (!text && !link) return null;
  return <div className="py-2.5 px-4 text-center bg-white text-gray-900 font-medium">{text} {link && <a href={link} target="_blank" rel="noopener noreferrer" className="underline">{link}</a>}</div>;
}
