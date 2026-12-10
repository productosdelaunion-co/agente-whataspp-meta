import Link from "next/link";
import CatalogEditor from "@/components/CatalogEditor";

export default function CatalogoPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-gray-200 px-6 py-3">
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-900">
          ← Volver al panel
        </Link>
      </div>
      <CatalogEditor />
    </div>
  );
}
