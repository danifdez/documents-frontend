import type { OfflineEntity, OfflineItem, OfflinePendingChange } from './offline';
import type { StoredWorkspace } from './Workspace';
import type { CalendarAlarmPayload, CalendarMissedPayload } from '../services/calendar/useCalendarAlarms';
import type { TaskReminderPayload, TaskMissedPayload } from '../services/user-tasks/useTaskReminders';

export interface ElectronSettings {
    language?: string;
    fontSize?: number;
    fontFamily?: string;
    paragraphSpacing?: number;
    theme?: 'light' | 'dark' | 'system';
    disabledFeatures?: string[];
    closeBehavior?: 'tray' | 'quit';
    launchAtLogin?: boolean;
    toggleShortcut?: string | null;
    quickAssistantShortcut?: string | null;
    hideDockIcon?: boolean;
    preloadVoiceModel?: boolean;
}

export type DocumentUploadResult = { resourceId: number | string; error?: never } | { error: string; resourceId?: never };

export interface ElectronAPI {
    getSettings: () => Promise<ElectronSettings>;
    // Returns `{ ok, shortcutOk, quickShortcutOk }`. Older callers that
    // ignore the return value keep working since the IPC channel itself is
    // unchanged.
    setSettings: (settings: ElectronSettings) => Promise<{ ok: boolean; shortcutOk: boolean; quickShortcutOk: boolean } | void>;
    // Runtime info about residente/tray support.
    getTrayAvailable?: () => Promise<boolean>;
    getPlatform?: () => Promise<NodeJS.Platform>;
    uploadDocument: (idProject: string | null, filePath: string, threadId?: string | null) => Promise<DocumentUploadResult>;
    openMultipleFileDialog: () => Promise<{ path: string; name: string }[]>;

    // Workspace management
    getWorkspaces: () => Promise<StoredWorkspace[]>;
    addWorkspace: (workspace: StoredWorkspace) => Promise<StoredWorkspace>;
    updateWorkspace: (workspace: StoredWorkspace) => Promise<StoredWorkspace>;
    removeWorkspace: (id: string) => Promise<boolean>;
    getActiveWorkspace: () => Promise<StoredWorkspace | null>;
    setActiveWorkspace: (id: string) => Promise<StoredWorkspace | null>;
    setDefaultWorkspace: (id: string | null) => Promise<boolean>;
    getDefaultWorkspace: () => Promise<string | null>;

    // Local server (standalone) management
    standaloneCheckInstalled: () => Promise<{ backend: boolean; postgres: boolean; models: boolean }>;
    standaloneIsReady: () => Promise<boolean>;
    standaloneDetectGpu: () => Promise<{ available: boolean; name: string | null; cuda: boolean; vramGB: number }>;
    standaloneHardwareReport: () => Promise<{
        hardware: {
            cpuModel: string;
            cpuCores: number;
            arch: string;
            platform: string;
            ramGB: number;
            freeDiskGB: number | null;
            gpu: { available: boolean; name: string | null; cuda: boolean; vramGB: number };
        };
        canInstall: boolean;
        blockReason: string;
        install: {
            status: 'yes' | 'slow' | 'no';
            reason: string;
            downloadGB: number;
            components: string[];
            bundle: 'models-cpu' | 'models-gpu';
        };
    }>;
    standaloneDownloadAll: () => Promise<{ success: boolean; error?: string }>;
    standaloneUpdateServices: () => Promise<{ success: boolean; updated?: string[]; error?: string }>;
    standaloneInstallProfile: (profile: { key: string; components: string[]; features: string[] }) => Promise<{ success: boolean; error?: string }>;
    standaloneDownloadComponent: (component: string) => Promise<{ success: boolean; error?: string }>;
    standaloneInstallModels: (variant: string) => Promise<{ success: boolean; error?: string }>;
    standaloneUninstallServices: () => Promise<{ success: boolean; error?: string }>;
    standaloneUninstallModels: () => Promise<{ success: boolean; error?: string }>;
    standaloneStart: () => Promise<{ success: boolean; url?: string; error?: string }>;
    standaloneStop: () => Promise<{ success: boolean; error?: string }>;
    splashAction: (action: 'retry' | 'reinstall' | 'reset' | 'open') => Promise<{ success: boolean; error?: string }>;
    standaloneStatus: () => Promise<{
        services: { postgres: string; backend: string; models: string };
        errors: Partial<Record<'postgres' | 'backend' | 'models', string>>;
    }>;
    standaloneGetUrl: () => Promise<string | null>;
    standaloneGetPort: () => Promise<number>;
    standaloneSetPort: (port: number) => Promise<{ success: boolean; url?: string; error?: string }>;
    standaloneGetFeatures: () => Promise<Record<string, boolean>>;
    standaloneSetFeatures: (features: Record<string, boolean>) => Promise<{ success: boolean; error?: string }>;
    onStandaloneDownloadProgress: (callback: (progress: { component: string; downloaded: number; total: number; percent: number; step?: number; totalSteps?: number; overallPercent?: number; warning?: string }) => void) => () => void;

    // Offline filesystem storage
    offlinePutItem: (wsId: string, type: string, id: number, data: OfflineEntity, syncedAt: string, parentType?: string, parentId?: number) => Promise<void>;
    offlineGetItem: (wsId: string, type: string, id: number) => Promise<OfflineItem | null>;
    offlineDeleteItem: (wsId: string, type: string, id: number) => Promise<void>;
    offlineGetAllItemsByWorkspace: (wsId: string) => Promise<OfflineItem[]>;
    offlinePutFile: (wsId: string, resourceId: number, base64Data: string, mimeType: string, ext: string) => Promise<void>;
    offlineGetFilePath: (wsId: string, resourceId: number) => Promise<string | null>;
    offlineDeleteFile: (wsId: string, resourceId: number) => Promise<void>;
    offlineAddPendingChange: (wsId: string, entityType: string, entityId: number, method: string, payload: unknown) => Promise<void>;
    offlineGetPendingChanges: (wsId: string) => Promise<OfflinePendingChange[]>;
    offlineCountPendingChanges: (wsId: string) => Promise<number>;
    offlineAcknowledgeChanges: (wsId: string, changes: OfflinePendingChange[], rejected?:OfflinePendingChange[]) => Promise<number>;
    offlineClearPendingChanges: (wsId: string) => Promise<void>;
    offlineGetManifest: (wsId: string) => Promise<{ keys: string[]; lastSync: string | null }>;
    offlineUpdateManifest: (wsId: string, keys: string[], lastSync: string | null) => Promise<void>;
    offlineClearAll: (wsId: string) => Promise<void>;
}

export interface FolderScopeBridge {
    pick: (opts?: { title?: string }) => Promise<string | null>;
}

export interface ShellOpsBridge {
    openPath: (path: string) => Promise<{ ok: boolean; error?: string }>;
    showItemInFolder: (path: string) => Promise<{ ok: boolean }>;
}

export interface VoiceLocalBridge {
    isLocalAvailable: () => boolean;
    refreshAvailability: () => Promise<boolean>;
    hasModel: () => Promise<boolean>;
    preloadLocal: () => Promise<void>;
    startLocal: (options?: import('./voice').LocalVoiceStartOptions) => Promise<import('../main/voice/types').StartLocalResult>;
    getStatusLocal: (requestId: string) => Promise<import('./voice').LocalCaptureStatus>;
    getCaptureLocal: (requestId: string, exportEvidence?: boolean) => Promise<import('./voice').LocalCaptureSnapshot | import('./voice').LocalCaptureReceipt>;
    pushChunkLocal: (sessionId: string, buf: ArrayBuffer, sequence?: number) => Promise<void>;
    stopLocal: (sessionId: string) => Promise<void>;
    cancelLocal: (sessionId?: string) => Promise<void>;
    onPartialLocal: (cb: (p: { sessionId: string; text: string; isFinal: boolean }) => void) => () => void;
    onErrorLocal: (cb: (p: { sessionId: string; message: string }) => void) => () => void;
    onLoadingProgress: (cb: (p: { downloaded: number; total: number | null; percent: number }) => void) => () => void;
}

export interface CalendarAlarmsBridge {
    showAlarmNotification: (payload: CalendarAlarmPayload) => Promise<void>;
    showMissedAggregate: (payload: CalendarMissedPayload) => Promise<void>;
    onNavigateToEvent: (cb: (eventId: number) => void) => () => void;
    onNavigateMissedPanel: (cb: () => void) => () => void;
}

export interface QuickAssistantBridge {
    show: () => Promise<{ ok: boolean }>;
    hide: () => Promise<{ ok: boolean }>;
    toggle: () => Promise<{ ok: boolean }>;
    onShown: (cb: () => void) => () => void;
}

export interface TaskRemindersBridge {
    showReminderNotification: (payload: TaskReminderPayload) => Promise<void>;
    showMissedAggregate: (payload: TaskMissedPayload) => Promise<void>;
    onNavigateToTask: (cb: (taskId: number) => void) => () => void;
    onNavigateMissedTasksPanel: (cb: () => void) => () => void;
}

declare global {
    interface Window {
        electronAPI: ElectronAPI;
        voice?: VoiceLocalBridge;
        folderScope?: FolderScopeBridge;
        shellOps?: ShellOpsBridge;
        calendarAlarms?: CalendarAlarmsBridge;
        taskReminders?: TaskRemindersBridge;
        quickAssistant?: QuickAssistantBridge;
    }
}

export { };
