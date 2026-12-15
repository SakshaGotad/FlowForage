import WorkflowEditorPage from '../[id]/edit/page';

export default function NewWorkflowPage() {
  return <WorkflowEditorPage params={Promise.resolve({ id: 'new' })} />;
}
