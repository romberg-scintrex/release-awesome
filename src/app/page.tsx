import type { Metadata } from "next";
import { PlatformHome } from "@/components/Layouts/PlatformHome";
import { getIndexableProfiles } from "@/lib/queries-by-user";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export const revalidate = 60;

export default async function Home() {
  // The only read this page makes, and it degrades to [] - the homepage has no
  // other dependency on the database and must render without one.
  // Only portfolios with a real name and published content: an empty or squatted
  // account must not get a free link from the platform homepage.
  const showcase = (await getIndexableProfiles(6)).map((x) => x.profile);

  // No JSON-LD here: the root layout emits the WebSite block, and a second one
  // with the same @id would be duplicate structured data.
  return <PlatformHome showcase={showcase} />;
}
