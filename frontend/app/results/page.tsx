import { redirect } from "next/navigation";

export default async function ResultsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  redirect(params?.id ? `/report?id=${encodeURIComponent(params.id)}` : "/report");
}
