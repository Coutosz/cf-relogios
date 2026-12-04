import { LegalDocument, legalMetadata } from "@/components/store/legal-document";

export const metadata = legalMetadata("pagamento");

export default function Page() {
  return <LegalDocument slug="pagamento" />;
}
