<template>
    <Teleport to="body">
        <Transition name="assistant-modal" appear>
            <div v-if="modelValue" class="assistant-modal-overlay" :class="{docked:!expanded, 'bottom-dock': bottom, minimized}" @keydown.esc.stop="onKeydown" tabindex="-1">
                <div class="assistant-modal-container">
                    <!-- Sidebar -->
                    <AssistantSidebar v-show="expanded || showNavigation"
                        :selection="selectionKey"
                        @new-agent="openAgentEditor(null)"
                        @edit-agent="openAgentEditor"
                        @select-assistant="selectAssistant"
                        @select-agent="selectAgent" />

                    <!-- Chat area -->
                    <div class="flex-1 min-w-0 flex flex-col bg-surface-elevated">
                        <!-- Header -->
                        <header class="flex items-center gap-3 px-5 py-3 border-b border-border shrink-0">
                            <IconButton v-if="!expanded" icon="sidebar" label="Conversations and agents" @click="showNavigation=!showNavigation"/>
                            <div class="min-w-0 flex-1">
                                <div class="flex items-baseline gap-2">
                                    <h2 class="font-semibold text-text-primary truncate" :title="headerName">{{ headerName }}</h2>
                                    <code v-if="expanded && headerFolderScope"
                                        class="text-[11px] text-text-muted bg-surface px-1.5 py-0.5 rounded">
                                        {{ headerFolderScope }}
                                    </code>
                                </div>
                                <div v-if="expanded && headerSub" class="text-xs text-text-muted truncate">
                                    {{ headerSub }}
                                </div>
                                <!-- Agent scope notice — discreet single line, not a banner. -->
                                <div v-if="selection === 'agent' && activeAgent" class="text-[11px] text-text-muted truncate mt-0.5">
                                    {{ activeAgent.folderScope
                                        ? 'This agent only has access to its working folder.'
                                        : 'This agent has no working folder configured. It can only chat using its instructions.' }}
                                </div>
                            </div>

                            <!-- Pin toggle for agent in the header (mirrors the card star). -->
                            <button v-if="selection === 'agent' && activeAgent"
                                @click="onPinClick"
                                :title="activeAgent.pinned ? 'Unfavorite' : 'Favorite (won\'t expire)'"
                                class="text-lg leading-none px-2 py-1 rounded hover:bg-surface-hover transition-colors cursor-pointer"
                                :class="activeAgent.pinned ? 'text-amber-500' : 'text-text-muted hover:text-text-secondary'">
                                {{ activeAgent.pinned ? '★' : '☆' }}
                            </button>

                            <span v-if="selection === 'agent' && activeAgent && !activeAgent.pinned && agentExpirationText"
                                class="text-[11px] text-text-muted">
                                {{ agentExpirationText }}
                            </span>

                            <button v-if="canShowMemory" @click="toggleMemory"
                                title="Assistant memory"
                                class="flex items-center gap-1.5 px-2.5 py-1 rounded text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer text-sm"
                                :class="{ '!bg-accent-subtle !text-accent-dark': memoryOpen }">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                                    stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                                    <path stroke-linecap="round" stroke-linejoin="round"
                                        d="M12 8c-1.657 0-3 1.343-3 3s1.343 3 3 3 3-1.343 3-3-1.343-3-3-3zm0 0V4m0 14v3m4-7h3M5 11H2m17.071-6.071l-2.121 2.121M7.05 16.95l-2.121 2.121M19.071 19.071l-2.121-2.121M7.05 7.05L4.929 4.929" />
                                </svg>
                                <span :class="{'sr-only':!expanded}">Memory</span>
                            </button>

                            <button v-if="workingFolderOwnerId !== null" @click="toggleWorkingFolder"
                                title="Working folder files"
                                class="flex items-center gap-1.5 px-2.5 py-1 rounded text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer text-sm"
                                :class="{ '!bg-accent-subtle !text-accent-dark': workingFolderOpen }">
                                <AppIcon name="folder" />
                                <span :class="{'sr-only':!expanded}">Files</span>
                            </button>

                            <button v-if="selection === 'assistant' && assistantStore.activeAssistant"
                                @click="chooseAssistantFolder"
                                class="p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                                title="Choose assistant working folder">
                                ⚙
                            </button>

                            <button v-if="selection === 'assistant' && assistantStore.activeAssistant?.folderScope"
                                @click="clearAssistantFolder"
                                class="p-1.5 rounded text-text-muted hover:text-red-600 hover:bg-surface-hover transition-colors cursor-pointer"
                                title="Remove assistant working folder">
                                ⊘
                            </button>

                            <button v-if="selection === 'agent' && activeAgent" @click="openAgentEditor(activeAgent)"
                                class="p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                                title="Edit agent">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                                    stroke="currentColor" stroke-width="1.75">
                                    <path stroke-linecap="round" stroke-linejoin="round"
                                        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                            </button>

                            <button v-if="!expanded" class="icon-control" :aria-label="minimized?'Restore assistant':'Minimize assistant'"
                                :title="minimized?'Restore assistant':'Minimize assistant'" @click="toggleMinimized">{{ minimized ? '▢' : '−' }}</button>
                            <IconButton v-if="!expanded && !minimized" icon="split"
                                :label="bottom ? 'Move assistant to side' : 'Move assistant below'"
                                :reason="requiresBottomDock ? 'Widen the window to move the assistant to the side' : undefined"
                                @click="switchDock" />
                            <IconButton icon="maximize" :label="expanded?'Dock assistant':'Expand assistant'" @click="expanded=!expanded;minimized=false;showNavigation=false"/>
                            <button @click="close"
                                class="p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                                title="Close (Esc)">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24"
                                    stroke="currentColor" stroke-width="1.75">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </header>

                        <input v-if="!expanded && !minimized" v-model.number="share" type="range" min="25" max="48"
                            step="1" aria-label="Assistant panel size" class="h-2 w-24 mx-auto cursor-pointer accent-accent shrink-0" />
                        <div v-show="!minimized" class="flex flex-col min-h-0 flex-1">
                        <AssistantChat v-if="selection === 'assistant'" />
                        <AgentChat v-else-if="selection === 'agent'" />
                        <div v-else class="flex-1 flex items-center justify-center text-text-muted text-sm">
                            Pick a conversation from the sidebar.
                        </div>

                        <AssistantComposer
                            ref="composerRef"
                            :disabled="composerDisabled"
                            :placeholder="composerPlaceholder"
                             :key="selectionKey||'empty'" :conversation="selectionKey" :submit="handleSend" />
                        </div>
                    </div>

                    <MemoryPanel
                        :show="memoryOpen && canShowMemory"
                        :assistant-id="assistantStore.activeAssistant?.id ?? null"
                        @update:show="memoryOpen = $event" />

                    <WorkingFolderPanel
                        :show="workingFolderOpen"
                        :owner-type="workingFolderOwnerType"
                        :owner-id="workingFolderOwnerId"
                        :folder-scope="headerFolderScope"
                        @update:show="workingFolderOpen = $event" />

                </div>

                <AgentEditModal v-model="agentEditorOpen" :agent="agentEditing" />

                <UnfavoriteWarning :is-open="headerUnpinWarning"
                    @confirm="confirmHeaderUnpin" @cancel="headerUnpinWarning = false" />
            </div>
        </Transition>
    </Teleport>
</template>

<script setup lang="ts">
import { getErrorMessage, getResponseError } from '../../utils/errorDetails';
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import IconButton from '../ui/IconButton.vue';
import { workspaceKey } from '../../services/workspaceScope';
const expanded=ref(false);
const minimized = ref(false);
const SIDE_DOCK_BREAKPOINT = 860;
const requiresBottomDock = ref(window.innerWidth <= SIDE_DOCK_BREAKPOINT);
const preferredBottom = ref(false);
const bottom = computed(() => requiresBottomDock.value || preferredBottom.value);

function updateDockConstraint() {
    requiresBottomDock.value = window.innerWidth <= SIDE_DOCK_BREAKPOINT;
}
const share = ref(30);
const placementKey = () => workspaceKey('assistant-dock');
function toggleMinimized(){
    minimized.value=!minimized.value;
    showNavigation.value = memoryOpen.value = workingFolderOpen.value = false;
}
function switchDock() {
    preferredBottom.value = !preferredBottom.value;
    try { localStorage.setItem(placementKey(), preferredBottom.value ? 'bottom' : 'side'); } catch { /* Optional preference */ }
}
watch(share,value=>{
    try { localStorage.setItem(placementKey()+'-share',String(value)); } catch { /* Optional preference */ }
});

const showNavigation=ref(false);
import AssistantSidebar from './AssistantSidebar.vue';
import AssistantChat from './AssistantChat.vue';
import AssistantComposer from './AssistantComposer.vue';
import MemoryPanel from './MemoryPanel.vue';
import WorkingFolderPanel from './WorkingFolderPanel.vue';
import AgentChat from '../agent/AgentChat.vue';
import AgentEditModal from '../agent/AgentEditModal.vue';
import UnfavoriteWarning from '../agent/UnfavoriteWarning.vue';
import { expirationLabel } from '../agent/expirationLabel';
import { useAssistantStore } from '../../store/assistantStore';
import { useAgentStore } from '../../store/agentStore';
import type { Agent } from '../../types/Agent';
import { useFolderPicker } from '../../composables/useFolderPicker';

const props = defineProps<{
    modelValue: boolean;
}>();

const emit = defineEmits<{
    (e: 'update:modelValue', v: boolean): void;
}>();

const assistantStore = useAssistantStore();
const agentStore = useAgentStore();
const folderPicker = useFolderPicker();

const composerRef = ref<InstanceType<typeof AssistantComposer> | null>(null);
const agentEditorOpen = ref(false);
const agentEditing = ref<Agent | null>(null);
const memoryOpen = ref(false);
const workingFolderOpen = ref(false);
const headerUnpinWarning = ref(false);

// Active selection: 'assistant' | 'agent' | null.
const selection = ref<'assistant' | 'agent' | null>(null);

const selectionKey = computed(() => {
    if (selection.value === 'assistant' && assistantStore.activeId != null)
        return `assistant-${assistantStore.activeId}`;
    if (selection.value === 'agent' && agentStore.activeId != null)
        return `agent-${agentStore.activeId}`;
    return null;
});

const activeAgent = computed(() => agentStore.activeAgent);

const headerName = computed(() => {
    if (selection.value === 'assistant') return assistantStore.activeAssistant?.name || 'Assistant';
    if (selection.value === 'agent') return activeAgent.value?.name || 'Agent';
    return 'Assistant';
});

const headerSub = computed(() => {
    if (selection.value === 'assistant') return assistantStore.activeAssistant?.sub || '';
    if (selection.value === 'agent') return activeAgent.value?.sub || '';
    return '';
});

const headerFolderScope = computed(() => {
    if (selection.value === 'assistant') return assistantStore.activeAssistant?.folderScope || null;
    if (selection.value === 'agent') return activeAgent.value?.folderScope || null;
    return null;
});

const workingFolderOwnerType = computed(() => selection.value);
const workingFolderOwnerId = computed(() => {
    if (selection.value === 'assistant') return assistantStore.activeAssistant?.id ?? null;
    if (selection.value === 'agent') return activeAgent.value?.id ?? null;
    return null;
});

const agentExpirationText = computed(() => {
    const a = activeAgent.value;
    return a ? expirationLabel(a.expiresAt, a.pinned) : null;
});

const canShowMemory = computed(
    () => selection.value === 'assistant' && assistantStore.activeAssistant != null,
);

const composerDisabled = computed(() => {
    if (selection.value === 'assistant') {
        return !assistantStore.activeAssistant || assistantStore.isActivePending;
    }
    if (selection.value === 'agent') {
        return !agentStore.activeAgent || agentStore.isActivePending;
    }
    return true;
});

const composerPlaceholder = computed(() => {
    if (selection.value === 'assistant') {
        if (!assistantStore.activeAssistant) return 'Select a conversation…';
        if (assistantStore.isActivePending) return 'Waiting for response…';
        return `Message ${assistantStore.activeAssistant.name}… (Shift+Enter for a new line)`;
    }
    if (selection.value === 'agent') {
        if (!agentStore.activeAgent) return 'Select a conversation…';
        if (agentStore.isActivePending) return 'Waiting for response…';
        return `Message ${agentStore.activeAgent.name}… (Shift+Enter for a new line)`;
    }
    return 'Select a conversation…';
});

function toggleMemory() {
    memoryOpen.value = !memoryOpen.value;
    if (memoryOpen.value) workingFolderOpen.value = false;
}

function toggleWorkingFolder() {
    workingFolderOpen.value = !workingFolderOpen.value;
    if (workingFolderOpen.value) memoryOpen.value = false;
}

async function chooseAssistantFolder() {
    const selected = await folderPicker.pick({ title: 'Pick the assistant working folder' });
    if (!selected) return;
    try {
        await assistantStore.updateWorkingFolder(selected);
        workingFolderOpen.value = true;
        memoryOpen.value = false;
    } catch (error: unknown) {
        alert(getResponseError(error) || getErrorMessage(error) || 'Could not set the working folder');
    }
}

async function clearAssistantFolder() {
    if (!confirm('Remove the assistant working folder? Files on disk will not be deleted.')) return;
    await assistantStore.updateWorkingFolder(null);
    workingFolderOpen.value = false;
}

function close() {
    emit('update:modelValue', false);
}

function handleSend(text: string) {
    if (selection.value === 'assistant') {
        return assistantStore.sendMessage(text);
    } else if (selection.value === 'agent') {
        return agentStore.sendMessage(text);
    }
    return Promise.resolve(false);
}

function openAgentEditor(a: Agent | null) {
    agentEditing.value = a;
    agentEditorOpen.value = true;
}

async function selectAssistant(id: number) {
    showNavigation.value = false;
    selection.value = 'assistant';
    await assistantStore.selectAssistant(id);
    await nextTick();
    composerRef.value?.focus();
}

async function selectAgent(a: Agent) {
    showNavigation.value = false;
    selection.value = 'agent';
    await agentStore.selectAgent(a.id);
    await nextTick();
    composerRef.value?.focus();
}

function onPinClick() {
    const a = activeAgent.value;
    if (!a) return;
    if (a.pinned) {
        headerUnpinWarning.value = true;
    } else {
        void agentStore.togglePin(a.id);
    }
}

function confirmHeaderUnpin() {
    headerUnpinWarning.value = false;
    if (activeAgent.value) void agentStore.togglePin(activeAgent.value.id);
}

function onKeydown(e: KeyboardEvent) {
    if (!props.modelValue) return;
    if (e.key === 'Escape') {
        if (agentEditorOpen.value) return;
        if (showNavigation.value) { showNavigation.value = false; return; }
        if (memoryOpen.value) {
            e.preventDefault();
            memoryOpen.value = false;
            return;
        }
        if (workingFolderOpen.value) {
            e.preventDefault();
            workingFolderOpen.value = false;
            return;
        }
        e.preventDefault();
        close();
    }
}

watch(
    () => props.modelValue,
    async (v) => {
        expanded.value = false;
        memoryOpen.value = workingFolderOpen.value = false;
        showNavigation.value = false;
        if (v) {
            minimized.value=false;
            // Preserve the opening default when there is no saved workspace preference.
            preferredBottom.value = !!document.querySelector('.workspace-grid > .tab-row ~ .tab-row') || window.innerWidth < 900;
            try {
                const preference=localStorage.getItem(placementKey());
                if (preference) preferredBottom.value = preference === 'bottom';
                const size=Number(localStorage.getItem(placementKey()+'-share'));
                share.value=size>=25 && size<=48 ? size : 30;
            } catch { /* Optional preference */ }
            await Promise.all([assistantStore.load(), agentStore.load()]);
            const personal = assistantStore.assistants[0];
            if (personal) {
                await selectAssistant(personal.id);
            }
        }
    },
);

watch(
    () => selection.value,
    () => {
        if (!canShowMemory.value) memoryOpen.value = false;
        workingFolderOpen.value = false;
    },
);

watch([share,()=>props.modelValue],([percent,open])=>{
    if(open)document.documentElement.style.setProperty('--assistant-share',String(percent));
    else document.documentElement.style.removeProperty('--assistant-share');
});

onMounted(() => {
    window.addEventListener('resize', updateDockConstraint);
    document.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
    document.documentElement.style.removeProperty('--assistant-share');
    window.removeEventListener('resize', updateDockConstraint);
    document.removeEventListener('keydown', onKeydown);
});
</script>

<style scoped>
.assistant-modal-overlay {
    position: fixed;
    inset: 0;
    background-color: var(--color-surface);
    z-index: 40;
    display: flex;
}

.assistant-modal-overlay.docked {
    inset:56px 0 0 auto; width:var(--assistant-panel-width);border-left:1px solid var(--color-border);box-shadow:-8px 0 24px #0001;
}
.docked header { gap:2px; padding:8px; overflow-x:auto; min-height:48px; }
.docked.minimized header { padding-block:4px; }
.docked header button { flex-shrink:0; padding-inline:6px; }
.docked .assistant-modal-container > :first-child:not(.flex-1) {
    position:absolute;z-index:2;inset:0 auto 0 0;
}
.docked .assistant-modal-container > :is(.memory-panel, .working-folder-panel) {
    position: absolute;
    inset: 0 0 0 auto;
    z-index: 3;
    width: 100%;
    box-shadow: -4px 0 18px #0001;
}
.assistant-modal-container {
    position: relative;
    width: 100%;
    height: 100%;
    background-color: var(--color-surface);
    overflow: hidden;
    display: flex;
}

.assistant-modal-enter-active,
.assistant-modal-leave-active {
    transition: opacity 0.2s ease;
}

.assistant-modal-enter-from,
.assistant-modal-leave-to {
    opacity: 0;
}

.assistant-modal-enter-active .assistant-modal-container {
    animation: amodal-in 0.2s ease-out;
}

@keyframes amodal-in {
    from { opacity: 0; }
    to { opacity: 1; }
}
</style>
