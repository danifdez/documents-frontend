import { ref } from 'vue';
import { useTaskPanel } from './useTaskPanel';

const showSearch = ref(false);
const showGlobalSearch = ref(false);
const showNotesPanel = ref(false);
const quickNoteRequested = ref(0);
export const eventToOpen = ref<number | null>(null);
const noteToOpen = ref<number | null>(null);
const showAssistant = ref(false);
const showAgenda = ref(false);

let initialized = false;

function isKey(event: KeyboardEvent, key: string): boolean {
    return event.key.toLowerCase() === key;
}

function handleSearchShortcut(event: KeyboardEvent): void {
    if (!event.ctrlKey || !isKey(event, 'f')) {
        return;
    }
    if (event.shiftKey) {
        event.preventDefault();
        showGlobalSearch.value = true;
    } else if (event.key === 'f') {
        event.preventDefault();
        showSearch.value = true;
    }
}

function handleTaskPanelShortcut(event: KeyboardEvent, toggleTaskPanel: () => void): void {
    if (event.ctrlKey && event.shiftKey && isKey(event, 't')) {
        event.preventDefault();
        toggleTaskPanel();
    }
}

function handleNotesPanelShortcut(event: KeyboardEvent): void {
    // Ctrl+Shift+N: Toggle notes panel
    if (event.ctrlKey && event.shiftKey && isKey(event, 'n')) {
        event.preventDefault();
        showNotesPanel.value = !showNotesPanel.value;
    }
}

function handleQuickNoteShortcut(event: KeyboardEvent): void {
    // Ctrl+Alt+N: Quick create note
    if (event.ctrlKey && event.altKey && isKey(event, 'n')) {
        event.preventDefault();
        showNotesPanel.value = true;
        quickNoteRequested.value++;
    }
}

function handleAssistantShortcut(event: KeyboardEvent): void {
    // Ctrl+J: Toggle assistant modal
    if (event.ctrlKey && !event.shiftKey && !event.altKey && isKey(event, 'j')) {
        event.preventDefault();
        showAssistant.value = !showAssistant.value;
    }
}

export function useGlobalKeyboard() {
    const { toggleTaskPanel } = useTaskPanel();

    if (!initialized) {
        initialized = true;

        window.addEventListener('keydown', (event: KeyboardEvent) => {
            if (event.isComposing || event.defaultPrevented || document.querySelector('dialog[open]')) return;
            handleSearchShortcut(event);
            handleTaskPanelShortcut(event, toggleTaskPanel);
            handleNotesPanelShortcut(event);
            handleQuickNoteShortcut(event);
            handleAssistantShortcut(event);

            if (event.key === 'Escape') {
                showSearch.value = false;
                showGlobalSearch.value = false;
                showNotesPanel.value = false;
            }
        }, true);
    }

    return {
        showSearch,
        showGlobalSearch,
        showNotesPanel,
        quickNoteRequested,
        noteToOpen,
        showAssistant,
        showAgenda,
    };
}
