import { useDocument } from '../services/documents/useDocument';
import { useResource } from '../services/resources/useResource';
import { useResourceList } from '../services/resources/useResourceList';
import { useCanvas } from '../services/canvas/useCanvas';

export function useMoveContent() {
  const { saveDocument } = useDocument();
  const { saveCanvas } = useCanvas();
  const { updateResource } = useResource();
  const { assignResourceToThread } = useResourceList();
  return async (kind: string, id: number, threadId: number | null) => {
    switch (kind) {
      case 'document':
        return saveDocument(id, { threadId });
      case 'canvas':
        return saveCanvas(id, { threadId });
      case 'resource':
        return threadId === null
          ? updateResource(id, { thread: null })
          : assignResourceToThread(id, threadId);
      default:
        throw new Error('Unsupported content type');
    }
  };
}
