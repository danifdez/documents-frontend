<template>
    <div class="flex flex-wrap gap-1 justify-between">
        <div class="mb-1 flex flex-wrap gap-1">
            <Button @click="emit('ask')" size="small" borderless variant="secondary" aria-label="Ask Assistant" title="Ask Assistant">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M8 10h.01M12 14h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8s-9-3.582-9-8 4.03-8 9-8 9 3.582 9 8z" />
                </svg>
            </Button>
            <Button v-if="!hasSummary" @click="emit('summarize')" size="small" borderless variant="secondary" aria-label="Summarize Resource" title="Summarize Resource">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                </svg>
            </Button>
            <Button v-if="shouldShowTranslateButton" @click="emit('translate')" size="small" borderless variant="secondary" aria-label="Translate Resource" title="Translate Resource">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
            </Button>
            <Button v-if="!hasEntities && featureStore.isEnabled('relationships')" @click="emit('extractEntities')" size="small" borderless variant="secondary" aria-label="Extract Entities" title="Extract Entities">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                        opacity="0.2" />
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M7 12a3 3 0 100-6 3 3 0 000 6zm10 6a3 3 0 100-6 3 3 0 000 6zM7 12l10 6" />
                </svg>
            </Button>
            <Button v-if="!hasKeyPoints" size="small" @click="emit('keyPoints')" borderless variant="secondary" aria-label="Key Points" title="Key Points">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M5 13l4 4L19 7M3 5h18M3 10h18M3 15h18" />
                </svg>
            </Button>
            <Button v-if="!hasKeywords" size="small" @click="emit('keywords')" borderless variant="secondary" aria-label="Generate Keywords" title="Generate Keywords">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
            </Button>
            <Button @click="emit('download')" size="small" borderless variant="secondary" aria-label="Download Resource" title="Download Resource">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
            </Button>
            <Button v-if="!hasWorkspace && !hideWorkspace" @click="emit('createWorkspace')" size="small"
                borderless variant="secondary" aria-label="Create Workspace" title="Create Workspace">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
            </Button>
            <Button borderless variant="secondary" aria-label="Edit resource"
                v-if="!isEditMode && (actualDisplayMode === 'translated' || actualDisplayMode === 'overview')"
                size="small" @click="emit('startEdit')">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                    stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
            </Button>
        </div>
        <div class="mb-2.5 flex items-center gap-2">
            <ButtonGroup v-if="!isEditMode">
                <Button v-if="hasExtractedContent" size="small" variant="secondary"
                    :active="actualDisplayMode === 'extracted'" @click="changeDisplayMode('extracted')" type="button">
                    Content
                </Button>
                <Button v-if="hasTranslatedContent" size="small" variant="secondary"
                    :active="actualDisplayMode === 'translated'" @click="changeDisplayMode('translated')" type="button">
                    Translated
                </Button>
                <Button v-if="hasSummary || hasKeyPoints || hasKeywords" size="small" variant="secondary"
                    :active="actualDisplayMode === 'overview'" @click="changeDisplayMode('overview')" type="button">
                    Overview
                </Button>
                <Button v-if="hasWorkspace && !hideWorkspace" size="small" variant="secondary"
                    :active="actualDisplayMode === 'workspace'" @click="changeDisplayMode('workspace')" type="button">
                    Workspace
                </Button>
                <Button v-if="featureStore.isEnabled('relationships') && hasRelationships" size="small" variant="secondary"
                    :active="actualDisplayMode === 'relationships'" @click="changeDisplayMode('relationships')" type="button">
                    Relationships
                </Button>
                <Button v-if="!hideOriginal" size="small" variant="secondary" :active="actualDisplayMode === 'raw'"
                    @click="changeDisplayMode('raw')">
                    Original
                </Button>
            </ButtonGroup>
            <div v-if="isEditMode" class="flex gap-2">
                <Button @click="emit('saveEdit')" size="small" :disabled="isSaving">
                    <svg aria-hidden="true" v-if="isSaving" class="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                        xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4">
                        </circle>
                        <path class="opacity-75" fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z">
                        </path>
                    </svg>
                    {{ isSaving ? 'Saving...' : 'Save' }}
                </Button>
                <Button @click="emit('cancelEdit')" size="small" :disabled="isSaving">
                    Cancel
                </Button>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, type PropType } from 'vue';
import Button from '../ui/Button.vue';
import ButtonGroup from '../ui/ButtonGroup.vue';
import { useFeatureStore } from '../../store/featureStore';
import type { ResourceDisplayMode } from '../../types/ResourceDisplayMode';
const featureStore = useFeatureStore();
const props = defineProps({
    isEditMode: { type: Boolean },
    isSaving: { type: Boolean },
    displayMode: { type: String as PropType<ResourceDisplayMode> },
    hasExtractedContent: { type: Boolean },
    hasTranslatedContent: { type: Boolean },
    hasSummary: { type: Boolean, default: false },
    hasKeyPoints: { type: Boolean, default: false },
    hasKeywords: { type: Boolean, default: false },
    hasWorkspace: { type: Boolean, default: false },
    hideWorkspace: { type: Boolean, default: false },
    hideOriginal: { type: Boolean, default: false },
    hasEntities: { type: Boolean, default: false },
    hasRelationships: { type: Boolean, default: false },
    sourceLanguage: { type: String, default: '' },
    defaultLanguage: { type: String, default: 'en' },
    isConfirmed: { type: Boolean, default: true },
});

const actualDisplayMode = ref<ResourceDisplayMode>(props.displayMode || 'extracted');

// Keep internal actualDisplayMode in sync with parent prop changes
watch(() => props.displayMode, (val) => {
    actualDisplayMode.value = val || 'extracted';
});

// If the workspace tab gets hidden (e.g. because it's shown in split), and the toolbar
// was showing the 'workspace' active, switch it to 'extracted' so Content stays active.
watch(() => props.hideWorkspace, (hidden) => {
    if (hidden && actualDisplayMode.value === 'workspace') {
        actualDisplayMode.value = 'extracted';
    }
});

const emit = defineEmits(['download', 'startEdit', 'saveEdit', 'cancelEdit', 'changeDisplayMode', 'ask', 'summarize', 'translate', 'extractEntities', 'createWorkspace', 'keyPoints', 'keywords']);

// Only show translate button if:
// 1. Resource doesn't have translated content already
// 2. Resource language is different from default language
const shouldShowTranslateButton = computed(() => {
    if (props.hasTranslatedContent) {
        return false;
    }

    // If sourceLanguage is not set or empty, assume we should show the button
    if (!props.sourceLanguage || props.sourceLanguage.trim() === '') {
        return true;
    }

    // Show button only if languages are different
    return props.sourceLanguage.toLowerCase() !== props.defaultLanguage.toLowerCase();
});

const changeDisplayMode = (mode: ResourceDisplayMode) => {
    emit('changeDisplayMode', mode);
    actualDisplayMode.value = mode;
};
</script>
