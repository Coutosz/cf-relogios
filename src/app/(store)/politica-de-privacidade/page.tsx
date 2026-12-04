import { LegalDocument, legalMetadata } from "@/components/store/legal-document";

export const metadata = legalMetadata("politica-de-privacidade");

export default function Page() {
  return <LegalDocument slug="politica-de-privacidade" />;
}
