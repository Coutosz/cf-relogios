import { LegalDocument, legalMetadata } from "@/components/store/legal-document";

export const metadata = legalMetadata("entrega");

export default function Page() {
  return <LegalDocument slug="entrega" />;
}
