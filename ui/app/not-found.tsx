import Link from "next/link";

export default function NotFound() {
  return (
    <section className="fp-resource-not-found">
      <p className="fp-eyebrow">Not found</p>
      <h1>This resource is unavailable</h1>
      <p>It may not exist, or you may not have permission to access it.</p>
      <Link href="/workspace">Back to workspace</Link>
    </section>
  );
}
