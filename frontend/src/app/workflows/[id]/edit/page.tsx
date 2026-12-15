import { Suspense } from 'react';
import WorkflowEditorClient from './WorkflowEditorClient';

export default function WorkflowEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-canvas flex items-center justify-center font-mono text-xs text-text-muted">
          Loading workflow canvas...
        </div>
      }
    >
      <EditorWrapper params={params} />
    </Suspense>
  );
}

async function EditorWrapper({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <WorkflowEditorClient id={id} />;
}
