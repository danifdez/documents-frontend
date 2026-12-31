import { useRouter } from 'vue-router';
import { useAuthStore } from '../store/authStore';
import { useProjectStore } from '../store/projectStore';
import { useWorkspaceStore } from '../store/workspaceStore';
import { finishPendingWrites } from './usePendingWrites';

const sessionTransitions = new WeakSet<ReturnType<typeof useWorkspaceStore>>();

export function useWorkspaceSession() {
  const router = useRouter();
  const authStore = useAuthStore();
  const projectStore = useProjectStore();
  const workspaceStore = useWorkspaceStore();

  async function changeWorkspaceSession(change: () => Promise<void>) {
    if (sessionTransitions.has(workspaceStore)) return;
    sessionTransitions.add(workspaceStore);
    try {
      // Keep the current UI mounted while its editors finish saving.
      if (!(await finishPendingWrites())) return;
      const previousId = workspaceStore.activeWorkspaceId;
      workspaceStore.changingSession = true;
      let completed = false;
      try {
        projectStore.clearCurrentProject();
        await change();
        await authStore.checkAuthStatus();
        completed = true;
      } finally {
        if (completed || workspaceStore.activeWorkspaceId !== previousId) await router.replace('/');
      }
    } finally {
      workspaceStore.changingSession = false;
      sessionTransitions.delete(workspaceStore);
    }
  }

  async function switchWorkspaceSession(id: string) {
    if (id === workspaceStore.activeWorkspaceId) return;
    await changeWorkspaceSession(() => workspaceStore.switchWorkspace(id));
  }

  async function removeWorkspaceConnection(id: string) {
    if (id !== workspaceStore.activeWorkspaceId) {
      await workspaceStore.removeWorkspace(id);
      return;
    }
    await changeWorkspaceSession(() => workspaceStore.removeWorkspace(id));
  }

  return { switchWorkspaceSession, removeWorkspaceConnection };
}
