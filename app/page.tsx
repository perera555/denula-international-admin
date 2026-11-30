import { Suspense } from "react";
import AdminApp from "@/components/admin/AdminApp";

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6">
      {/* AdminApp reads ?tab=, so it needs a Suspense boundary */}
      <Suspense fallback={<div className="glass h-96 animate-pulse rounded-3xl" />}>
        <AdminApp />
      </Suspense>
    </main>
  );
}
