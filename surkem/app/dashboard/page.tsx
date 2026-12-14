import { redirect } from "next/navigation";
import { sesiWajib } from "@/lib/dal";

export const instant = false;

export default async function DashboardPage() {
  await sesiWajib();
  redirect("/dasbor");
}
