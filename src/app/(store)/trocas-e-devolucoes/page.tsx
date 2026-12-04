import { LegalDocument, legalMetadata } from "@/components/store/legal-document";

export const metadata = legalMetadata("trocas-e-devolucoes");

export default function Page() {
  return <LegalDocument slug="trocas-e-devolucoes" />;
}
