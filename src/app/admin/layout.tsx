import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "관리자", template: "%s · 관리자" }, robots: { index: false, follow: false } };

/** 관리자 화면 틀. 화면마다 requireAdmin 을 다시 부른다 (layout 은 화면을 옮길 때 다시 돌지 않는다) */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-dvh lg:flex">
      <AdminNav />
      <main className="mx-auto flex w-full max-w-[1120px] min-w-0 flex-1 flex-col gap-5 px-4 py-6 lg:px-8 lg:py-10">{children}</main>
    </div>
  );
}
