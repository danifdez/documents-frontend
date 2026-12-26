<template>
    <WorkspaceDialog v-if="sidePanel && modelValue" :label="title || 'Dialog'" compact
        @close="dismissFromBackdrop">
        <header class="workflow-header modal-header">
            <h3 class="modal-title">{{ title }}</h3>
            <button type="button" aria-label="Close dialog" class="modal-close" @click="emit('update:modelValue', false)">×</button>
        </header>
        <div class="workflow-fields p-5"><slot /></div>
        <footer class="workflow-footer modal-footer" v-if="$slots.footer"><slot name="footer" /></footer>
    </WorkspaceDialog>
    <Teleport v-else-if="!sidePanel" to="body">
        <Transition name="modal" appear @after-leave="emit('closed')">
            <dialog v-if="modelValue" class="modal-overlay" :aria-label="title || 'Dialog'" v-bind="$attrs"
                @vue:mounted="openDialog($event.el as HTMLDialogElement)"
                @click.self="dismissFromBackdrop"
                @keydown.esc.stop.prevent="dismissFromBackdrop"
                @cancel.prevent="dismissFromBackdrop">
                <div class="modal-container" :class="{ 'modal-wide': wide }">
                    <div class="modal-header">
                        <h3 class="modal-title">{{ title }}</h3>
                        <button aria-label="Close dialog" class="modal-close" @click="$emit('update:modelValue', false)">
                            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24"
                                stroke="currentColor" stroke-width="1.75">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                    <div class="modal-body">
                        <slot></slot>
                    </div>
                    <div class="modal-footer" v-if="$slots.footer">
                        <slot name="footer"></slot>
                    </div>
                </div>
            </dialog>
        </Transition>
    </Teleport>
</template>

<script setup lang="ts">
import WorkspaceDialog from '../WorkspaceDialog.vue';
const props = defineProps({
    sidePanel: Boolean,
    toolbarPanel: Boolean,
    modelValue: {
        type: Boolean,
        required: true
    },
    title: {
        type: String,
        default: ''
    },
    closeOnBackdrop: {
        type: Boolean,
        default: true
    },
    wide: {
        type: Boolean,
        default: false
    }
});

const emit = defineEmits(['update:modelValue', 'closed']);

function openDialog(dialog: HTMLDialogElement) {
    if (props.toolbarPanel) dialog.show();
    else dialog.showModal();
}

function dismissFromBackdrop() {
    if (props.closeOnBackdrop) emit('update:modelValue', false);
}
</script>

<style scoped>
.modal-overlay {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    color: inherit;
    background-color: rgb(15 23 48 / 24%);
    backdrop-filter: none;
    display: flex;
    align-items: center;
    justify-content: center;
}

.modal-overlay.bottom-panel {
    justify-content: flex-end;
    align-items: flex-end;
    background: rgb(15 23 48 / 5%);
}
.bottom-panel .modal-container {
    width: calc(100% - var(--sidebar-width, 0px));
    max-width: none;
    max-height: 65dvh;
    overflow: auto;
    border-radius: 0;
}
.bottom-panel .modal-body { display:block; min-height:auto; }
.bottom-panel form { grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); }
.bottom-panel form > div:last-child { grid-column:1/-1; }
.modal-overlay.import-panel {
    justify-content: flex-start;
    align-items: flex-end;
    background: transparent;
}
.import-panel .modal-container {
    width: min(100%, clamp(320px, 20vw, 380px));
    max-height: calc(100dvh - 56px);
    height: calc(100dvh - 56px);
    border-right: 1px solid var(--color-border);
    border-radius: 0;
    box-shadow: 6px 0 20px rgb(15 23 48 / 8%);
}
.import-panel .modal-body { flex: 1; }
.import-panel .modal-footer { margin-top:auto; }
.modal-overlay::backdrop {
    background: transparent;
}

.modal-container {
    background-color: var(--color-surface-elevated);
    border-radius: 10px;
    box-shadow:
        0 0 0 1px rgba(0, 0, 0, 0.03),
        0 24px 48px -12px rgba(0, 0, 0, 0.15);
    width: 90%;
    max-width: 480px;
    max-height: 85vh;
    overflow: hidden;
    display: flex;
    flex-direction: column;
}

.modal-container.modal-wide {
    max-width: 1280px;
    max-height: 90vh;
}

.modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1.25rem 1.5rem;
    border-bottom: 1px solid var(--color-border-light);
}

.modal-title {
    font-size: 1.1rem;
    font-weight: 600;
    color: var(--color-text-primary);
    letter-spacing: -0.01em;
}

.modal-close {
    background: transparent;
    border: none;
    cursor: pointer;
    color: var(--color-text-muted);
    padding: 0.375rem;
    border-radius: 0.5rem;
    transition: color 0.2s, background-color 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
}

.modal-close:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text-secondary);
}

.modal-body {
    padding: 1.5rem;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
}

.modal-body > * {
    min-height: 0;
}

.modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    padding: 1rem 1.5rem;
    border-top: 1px solid var(--color-border-light);
}

/* Transitions */
.modal-enter-active {
    transition: opacity 0.25s ease;
}
.modal-leave-active {
    transition: opacity 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
    opacity: 0;
}





@keyframes modal-in {
    from {
        opacity: 0;
        transform: scale(0.96) translateY(8px);
    }
    to {
        opacity: 1;
        transform: scale(1) translateY(0);
    }
}

@keyframes modal-out {
    from {
        opacity: 1;
        transform: scale(1) translateY(0);
    }
    to {
        opacity: 0;
        transform: scale(0.97) translateY(4px);
    }
}
@media (prefers-reduced-motion: no-preference) {
    .modal-enter-active .modal-container {
        animation: modal-in 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .modal-leave-active .modal-container {
        animation: modal-out 0.15s ease-in forwards;
    }
}
</style>
