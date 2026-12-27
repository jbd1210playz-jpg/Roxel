import Image from "next/image";

// The picture beside the login and sign-up forms. To change it, replace public/auth-placeholder.jpg.
export default function AuthPicture() {
  return <Image src="/auth-placeholder.jpg" alt="" fill sizes="75vw" quality={90} priority className="object-cover" />;
}
