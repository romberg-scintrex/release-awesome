import type { Metadata } from "next";
import { RecoverForm } from "@/components/Fragments/RecoverForm";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function RecoverPage() {
  return <RecoverForm />;
}
