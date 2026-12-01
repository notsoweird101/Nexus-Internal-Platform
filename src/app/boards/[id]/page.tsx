import { redirect } from 'next/navigation';

// Board detail is implemented by the existing query-driven page. Keep copied
// /boards/:id links useful without creating a second state/provider tree.
export default async function BoardLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/boards?boardId=${encodeURIComponent(id)}`);
}
