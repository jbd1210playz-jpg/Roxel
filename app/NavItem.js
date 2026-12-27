import Link from 'next/link';

export default function NavItem({ children, href = '/' }) {
  return (
    <Link href={href} className="hover:no-underline">
      <div className="flex h-full items-center font-medium px-3 lg:px-[22px] xl:px-[30px] hover:opacity-80">
        {children}
      </div>
    </Link>
  );
}