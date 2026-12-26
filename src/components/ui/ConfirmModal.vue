<template>
    <Teleport to="body" :disabled="contextual">
        <Transition name="confirm">
            <dialog v-if="isOpen" :aria-label="title"
                :class="contextual ? 'contextual-confirm' : 'fixed inset-0 m-0 flex h-full w-full max-h-none max-w-none items-center justify-center bg-black/40 p-0 text-inherit backdrop-blur-sm backdrop:bg-transparent'"
                @vue:mounted="openDialog($event.el as HTMLDialogElement)" @cancel.prevent="handleCancel">
                <div
                    class="bg-surface-elevated rounded-[10px] shadow-2xl shadow-black/10 border border-border max-w-md w-full mx-4 overflow-hidden">
                    <!-- Header -->
                    <div class="px-6 py-4 border-b border-border-light">
                        <h3 class="text-base font-semibold text-text-primary tracking-tight">{{ title }}</h3>
                    </div>

                    <!-- Body -->
                    <div class="px-6 py-5">
                        <p class="text-sm text-text-secondary leading-relaxed">{{ message }}</p>
                        <label v-if="requiredName" class="block text-sm mt-4">
                            Type <strong>{{ requiredName }}</strong> to confirm
                            <input class="input-field mt-2" v-model="typed" autocomplete="off" />
                        </label>
                    </div>

                    <!-- Footer -->
                    <div class="px-6 py-4 border-t border-border-light flex justify-end gap-2.5">
                        <Button @click="handleCancel" variant="secondary">
                            {{ cancelText }}
                        </Button>
                        <Button @click="handleConfirm" :disabled="!!requiredName && requiredName !== typed" :variant="confirmVariant">
                            {{ confirmText }}
                        </Button>
                    </div>
                </div>
            </dialog>
        </Transition>
    </Teleport>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import Button from './Button.vue';

interface Props {
    isOpen: boolean;
    requiredName?: string;
    contextual?: boolean;
    title?: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    confirmVariant?: 'primary' | 'secondary' | 'danger' | 'warning' | 'info';
}

interface Emits {
    (e: 'confirm'): void;
    (e: 'cancel'): void;
}

const props = withDefaults(defineProps<Props>(), {
    title: 'Confirm Action',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    confirmVariant: 'primary'
});

function openDialog(dialog: HTMLDialogElement) {
    if (props.contextual) {
        const panel = dialog.closest('.assistant-modal-container');
        if (panel) {
            const box = panel.getBoundingClientRect();
            const width = Math.min(420, box.width - 16);
            dialog.style.width = width + 'px';
            dialog.style.left = box.right - width - 8 + 'px';
            dialog.style.top = Math.min(box.top + 64, window.innerHeight * 0.3) + 'px';
            dialog.style.margin = '0';
        }
    }
    dialog.showModal();
}

const typed = ref('');
watch(() => props.isOpen, () => { typed.value = ''; });
const emit = defineEmits<Emits>();

const handleConfirm = () => {
    emit('confirm');
};

const handleCancel = () => {
    emit('cancel');
};
</script>

<style scoped>
.contextual-confirm {
    padding: 0;
    border: 0;
    width: min(420px, 94vw);
    max-height: 65dvh;
    background: transparent;
    color: inherit;
    border-radius: 10px;
    box-shadow: 0 6px 24px rgb(15 23 48 / 14%);
}
.contextual-confirm > div { margin: 0; }
.contextual-confirm::backdrop { background: rgb(10 20 52 / 5%); }

.confirm-enter-active {
    transition: opacity 0.2s ease;
}

.confirm-leave-active {
    transition: opacity 0.15s ease;
}

.confirm-enter-from,
.confirm-leave-to {
    opacity: 0;
}
</style>
