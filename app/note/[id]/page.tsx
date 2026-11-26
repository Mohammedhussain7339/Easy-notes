import NoteEditorLoader from "@/components/NoteEditorLoader";

export default async function NotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <NoteEditorLoader id={decodeURIComponent(id)} />;
}