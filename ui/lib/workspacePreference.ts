export type WorkspacePreference = { id: string; name: string };
export type WorkspaceChange = { userId: string; workspace: WorkspacePreference };

export const workspaceChangeEvent = "faultplane:workspace-change";

export function workspaceStorageKey(userId: string) {
  return `faultplane:workspaces:v1:${userId}`;
}

export function notifyWorkspaceChange(userId: string, workspace: WorkspacePreference) {
  window.dispatchEvent(new CustomEvent<WorkspaceChange>(workspaceChangeEvent, {
    detail: { userId, workspace },
  }));
}
