import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMember } from "@/lib/auth/member";
import { Withdraw } from "@/components/screens/Withdraw";

export const metadata: Metadata = { title: "탈퇴", robots: { index: false } };

export default async function WithdrawPage() {
  if (!(await getMember())) redirect("/me/settings");
  return <Withdraw />;
}
