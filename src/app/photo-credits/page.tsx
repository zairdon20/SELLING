import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import credits from "@/lib/photo-credits.json";

export const metadata: Metadata = {
  title: "Photo credits - TwendaChina",
};

/** Attribution required by the Creative Commons licences of the shop photos. */
export default function PhotoCreditsPage() {
  return (
    <main className="container mx-auto max-w-3xl px-4 py-12">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Back to the shop
      </Link>
      <h1 className="mt-4 text-3xl font-bold">Photo credits</h1>
      <p className="mt-2 text-muted-foreground">
        These photos are used under open licences. They have been cropped and resized,
        and the edited versions remain under the licence shown.
      </p>
      <ul className="mt-8 divide-y">
        {credits.map((credit) => (
          <li key={credit.file} className="flex items-center gap-4 py-3">
            <Image
              src={`/images/electronics/${credit.file}`}
              alt=""
              width={64}
              height={64}
              className="rounded-md object-cover"
            />
            <div className="min-w-0 text-sm">
              <a href={credit.source} className="break-words font-medium underline" target="_blank" rel="noopener noreferrer">
                {credit.title}
              </a>
              <p className="text-muted-foreground">
                {credit.author} ·{" "}
                <a href={credit.licenseUrl} className="underline" target="_blank" rel="noopener noreferrer">
                  {credit.license}
                </a>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
