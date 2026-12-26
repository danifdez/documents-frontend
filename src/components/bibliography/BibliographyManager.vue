<template>
    <div :class="fullScreen ? 'h-full flex overflow-hidden' : 'bibliography-manager p-4 h-full flex flex-col gap-3'">

        <!-- ── FULL-SCREEN: two-column layout ── -->
        <template v-if="fullScreen">
            <!-- Left column: list -->
            <div class="w-[25%] min-w-[18rem] max-w-[24rem] shrink-0 flex flex-col border-r border-border overflow-hidden">
                <!-- Toolbar -->
                <ListToolbar compact v-model="searchQuery" placeholder="Search bibliography" class="px-4 py-3 border-b border-border">
                    <button @click="openCreateForm" class="btn-primary">New entry</button>
                </ListToolbar>

                <!-- Scope toggle -->
                <div v-if="projectId" class="px-4 py-2 border-b border-border flex gap-1 shrink-0">
                    <button @click="scope = 'all'"
                        :class="scope === 'all' ? 'bg-accent text-white' : 'border border-border hover:bg-surface-hover'"
                        class="px-2 py-1 text-xs rounded">All</button>
                    <button @click="scope = 'project'"
                        :class="scope === 'project' ? 'bg-accent text-white' : 'border border-border hover:bg-surface-hover'"
                        class="px-2 py-1 text-xs rounded">Project</button>
                    <button @click="scope = 'global'"
                        :class="scope === 'global' ? 'bg-accent text-white' : 'border border-border hover:bg-surface-hover'"
                        class="px-2 py-1 text-xs rounded">Global</button>
                </div>

                <!-- Entry list -->
                <div class="flex-1 overflow-y-auto">
                    <div v-if="isLoading" class="flex justify-center py-12">
                        <div class="animate-spin rounded-full h-6 w-6 border-2 border-accent border-t-transparent"></div>
                    </div>
                    <div v-else-if="filteredEntries.length === 0"
                        class="flex flex-col items-center justify-center h-full text-text-muted py-12 px-4 text-center">
                        <svg aria-hidden="true" class="h-10 w-10 mb-3 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                        <p class="text-sm">No bibliography entries yet.</p>
                        <p class="text-xs mt-1">Create an entry or import a .bib file</p>
                    </div>
                    <div v-else>
                        <div v-for="entry in filteredEntries" :key="entry.id" class="flex items-center pl-3">
                        <input type="checkbox" v-model="checked" :value="entry.id" :aria-label="'Export '+(entry.title||entry.citeKey||entry.id)" class="accent-accent"/>
                        <button type="button"
                            @click="selectEntry(entry)"
                            :class="selectedEntry?.id === entry.id ? 'bg-accent/10 border-l-2 border-accent' : 'hover:bg-surface-hover border-l-2 border-transparent'"
                            class="min-w-0 flex-1 text-left flex items-start gap-2 px-4 py-3 cursor-pointer transition-colors border-b border-border/50">
                            <span class="block flex-1 min-w-0">
                                <span class="block text-sm font-medium truncate">{{ entry.title || entry.citeKey || 'Untitled' }}</span>
                                <span class="block text-xs text-text-muted mt-0.5 truncate">
                                    {{ formatCreators(entry.creators) }}
                                    <span v-if="entry.year"> · {{ entry.year }}</span>
                                </span>
                                <span class="flex items-center gap-1 mt-1">
                                    <span class="text-[10px] px-1.5 py-0.5 rounded bg-surface-hover text-text-muted">{{ entry.entryType }}</span>
                                    <span v-if="!entry.project" class="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">global</span>
                                    <span v-if="entry.project && !projectId" class="text-[10px] px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 truncate max-w-[12rem]">{{ entry.project.name }}</span>
                                    <span v-if="entry.sourceResource" class="text-[10px] px-1.5 py-0.5 rounded bg-surface-hover text-text-muted flex items-center gap-0.5">
                                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                                            <path fill-rule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clip-rule="evenodd" />
                                        </svg>
                                        recurso
                                    </span>
                                </span>
                            </span>
                        </button>
                        </div>
                    </div>
                </div>

                <!-- Bottom actions -->
                <div class="px-4 py-3 border-t border-border flex flex-col gap-1.5 shrink-0">
                    <button v-if="importableResources.length > 0"
                        @click="toggleResourceImport"
                        :class="showResourceImport ? 'bg-accent text-white' : 'border border-border hover:bg-surface-hover'"
                        class="w-full px-2 py-1.5 text-xs rounded flex items-center justify-between">
                        <span>Add from resources</span>
                        <span class="font-medium">{{ importableResources.length }}</span>
                    </button>
                    <div class="flex gap-1.5">
                        <button @click="showImportBibTeX = true"
                            class="flex-1 px-2 py-1.5 text-xs border border-border rounded hover:bg-surface-hover">
                            Import .bib
                        </button>
                        <button :disabled="exporting || !filteredEntries.length" @click="handleExportBibTeX"
                            class="flex-1 px-2 py-1.5 text-xs border border-border rounded hover:bg-surface-hover">
                            {{ exportIds?.length?'Export '+exportIds.length+' .bib':'Export .bib' }}
                        </button>
                    </div>
                </div>
            </div>

            <!-- Right column: detail / form / resources -->
            <div class="flex-1 flex flex-col overflow-hidden">
                <!-- No selection state -->
                <div v-if="!showForm && !selectedEntry && !showResourceImport"
                    class="flex-1 flex flex-col items-center justify-center text-text-muted gap-3">
                    <svg class="h-12 w-12 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                    <p class="text-sm">Select an entry or create one</p>
                </div>

                <!-- Entry detail view -->
                <div v-else-if="selectedEntry && !showForm" class="flex-1 overflow-y-auto px-8 py-6">
                    <div>
                        <div class="flex items-start flex-wrap gap-y-3 justify-between mb-6">
                            <div>
                                <h2 class="text-xl font-semibold">{{ selectedEntry.title || selectedEntry.citeKey || 'Untitled' }}</h2>
                                <p class="text-sm text-text-muted mt-1">{{ formatCreators(selectedEntry.creators) }}{{ selectedEntry.year ? ` · ${selectedEntry.year}` : '' }}</p>
                            </div>
                            <div class="flex flex-wrap gap-1.5 items-center">
                                <!-- Assign to project (shown when entry is global) -->
                                <div v-if="!selectedEntry.project" class="flex items-center gap-1">
                                    <select aria-label="Destination project" v-if="showAssignProject"
                                        v-model="assignProjectId"
                                        @change="handleAssignToProject(selectedEntry.id)"
                                        class="px-2 py-1 text-xs border border-border rounded bg-surface-elevated focus:outline-none focus:ring-1 focus:ring-accent">
                                        <option value="" disabled>Select project...</option>
                                        <option v-for="p in availableProjects" :key="p.id" :value="p.id">{{ p.name }}</option>
                                    </select>
                                    <button @click="showAssignProject = !showAssignProject"
                                        class="px-2 py-1 text-xs border border-border rounded hover:bg-surface-hover text-text-muted">
                                        {{ showAssignProject ? 'Cancel' : 'Assign to project' }}
                                    </button>
                                </div>
                                <!-- Make global (shown when entry has a project) -->
                                <button v-if="selectedEntry.project"
                                    @click="handleMakeGlobal(selectedEntry.id)"
                                    class="px-2 py-1 text-xs border border-border rounded hover:bg-surface-hover text-text-muted">
                                    Make global
                                </button>
                                <button @click="openEditForm(selectedEntry)"
                                    class="px-2 py-1 text-xs border border-border rounded hover:bg-surface-hover">
                                    Edit
                                </button>
                                <button @click="handleDelete(selectedEntry.id)"
                                    class="px-2 py-1 text-xs border border-red-200 text-red-600 rounded hover:bg-red-50">
                                    Delete
                                </button>
                            </div>
                        </div>

                        <dl class="grid grid-cols-3 gap-x-6 gap-y-3 text-sm">
                            <template v-for="[label, value, wide] in entryDetailFields(selectedEntry)" :key="label">
                                <div v-if="value" :class="wide ? 'col-span-3' : ''">
                                    <dt class="text-xs text-text-muted uppercase tracking-wide">{{ label }}</dt>
                                    <dd :class="wide ? 'mt-0.5 truncate' : 'mt-0.5 break-words'" :title="wide ? value : undefined">{{ value }}</dd>
                                </div>
                            </template>
                        </dl>

                        <!-- Source resource link -->
                        <div v-if="selectedEntry.sourceResource" class="mt-4">
                            <router-link
                                :to="`/resource/${selectedEntry.sourceResource.id}`"
                                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-border rounded hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                                    <path fill-rule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clip-rule="evenodd" />
                                </svg>
                                Open resource · {{ selectedEntry.sourceResource.name }}
                            </router-link>
                            <button class="btn-secondary ml-2" :aria-pressed="preview"
                              @click="preview = !preview">{{ preview ? 'Hide preview' : 'Open beside' }}</button>
                        </div>

                        <div v-if="selectedEntry.citeKey" class="mt-4 p-3 bg-surface-hover rounded font-mono text-xs text-text-muted">
                            @{{ selectedEntry.entryType }}{{'{'}}{{ selectedEntry.citeKey }}{{'}'}}
                        </div>
                    </div>
                </div>

                <!-- Entry form -->
                <div v-else-if="showForm" class="flex-1 overflow-y-auto px-8 py-6">
                    <div>
                        <div class="flex items-center justify-between mb-6">
                            <h2 class="text-lg font-semibold">{{ editingEntry ? 'Edit entry' : 'New entry' }}</h2>
                            <button @click="closeForm" class="text-text-muted hover:text-text-primary">✕</button>
                        </div>
                        <BibliographyEntryForm
                            :entry="editingEntry"
                            :project-id="scope === 'global' ? null : projectId"
                            @save="handleSave"
                            @cancel="closeForm"
                        />
                    </div>
                </div>

                <!-- Resource import panel -->
                <div v-else-if="showResourceImport" class="flex-1 overflow-hidden flex flex-col">
                    <div class="px-8 py-4 border-b border-border shrink-0">
                        <div class="flex items-center justify-between mb-3">
                            <h2 class="text-lg font-semibold">Add from resources</h2>
                            <button aria-label="Cancel resource import" @click="showResourceImport = false" class="text-text-muted hover:text-text-primary">✕</button>
                        </div>
                        <div class="flex gap-2">
                            <input aria-label="Search resources by title" v-model="resourceSearchQuery" type="text" placeholder="Search by title..."
                                class="flex-1 px-3 py-1.5 text-sm border border-border rounded focus:outline-none focus:ring-1 focus:ring-accent" />
                            <select aria-label="Filter resources by project" v-if="!projectId" v-model="resourceProjectFilter"
                                class="px-2 py-1.5 text-sm border border-border rounded bg-surface-elevated focus:outline-none focus:ring-1 focus:ring-accent">
                                <option value="">All projects</option>
                                <option v-for="p in resourceProjects" :key="p.id" :value="p.id">{{ p.name }}</option>
                            </select>
                        </div>
                    </div>
                    <div class="flex-1 overflow-y-auto px-8 py-4">
                        <div class="space-y-2">
                            <div v-for="resource in filteredImportableResources" :key="resource.id"
                                class="flex items-center justify-between px-4 py-3 border border-border rounded hover:bg-surface-hover">
                                <div class="min-w-0 flex-1">
                                    <p class="text-sm font-medium truncate">{{ resource.title || resource.name }}</p>
                                    <p class="text-xs text-text-muted mt-0.5">
                                        <span v-if="resource.project && !projectId" class="text-violet-600">{{ resource.project.name }} · </span>
                                        <span v-if="resource.publicationDate">{{ resource.publicationDate.slice(0, 4) }}</span>
                                    </p>
                                </div>
                                <button @click="handleImportResource(resource.id)"
                                    :disabled="importingResourceId !== null"
                                    class="ml-4 px-3 py-1.5 text-sm border border-border rounded hover:bg-surface-hover shrink-0 disabled:opacity-50">
                                    {{ importingResourceId === resource.id ? '...' : 'Add' }}
                                </button>
                            </div>
                            <div v-if="filteredImportableResources.length === 0" class="text-sm text-text-muted text-center py-8">
                                {{ importableResources.length === 0 ? 'All resources are already in the bibliography.' : 'No results match these filters.' }}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <LinkedSource v-if="preview && selectedEntry?.sourceResource && !showForm && !showResourceImport"
                :id="selectedEntry.sourceResource.id" @close="preview=false"/>
        </template>

        <!-- ── PANEL MODE: compact vertical layout (for sidebars) ── -->
        <template v-else>
            <div class="flex items-center justify-between">
                <h2 class="font-semibold text-base">Bibliography</h2>
                <div class="flex gap-1">
                    <button @click="showImportBibTeX = true"
                        class="px-2 py-1 text-xs border border-border rounded hover:bg-surface-hover">
                        Import .bib
                    </button>
                    <button :disabled="exporting || !filteredEntries.length" @click="handleExportBibTeX"
                        class="px-2 py-1 text-xs border border-border rounded hover:bg-surface-hover">
                        {{ exportIds?.length?'Export '+exportIds.length+' .bib':'Export .bib' }}
                    </button>
                    <button @click="openCreateForm"
                        class="px-2 py-1 text-xs bg-accent text-white rounded hover:opacity-90">
                        + Add
                    </button>
                </div>
            </div>

            <div v-if="projectId" class="flex gap-1 text-xs">
                <button @click="scope = 'all'"
                    :class="scope === 'all' ? 'bg-accent text-white' : 'border border-border hover:bg-surface-hover'"
                    class="px-2 py-1 rounded">All</button>
                <button @click="scope = 'project'"
                    :class="scope === 'project' ? 'bg-accent text-white' : 'border border-border hover:bg-surface-hover'"
                    class="px-2 py-1 rounded">Project</button>
                <button @click="scope = 'global'"
                    :class="scope === 'global' ? 'bg-accent text-white' : 'border border-border hover:bg-surface-hover'"
                    class="px-2 py-1 rounded">Global</button>
            </div>

            <input aria-label="Search bibliography entries" v-model="searchQuery" type="text" placeholder="Search entries..."
                class="w-full px-2 py-1.5 text-sm border border-border rounded focus:outline-none focus:ring-1 focus:ring-accent" />

            <div class="flex-1 overflow-y-auto space-y-1 min-h-0">
                <div v-if="isLoading" class="text-sm text-text-muted text-center py-4">Loading...</div>
                <div v-else-if="filteredEntries.length === 0" class="text-sm text-text-muted text-center py-4">
                    No bibliography entries yet.
                </div>
                <div v-else v-for="entry in filteredEntries" :key="entry.id"
                    class="flex items-start justify-between gap-2 px-2 py-2 border border-border rounded hover:bg-surface-hover group">
                    <input type="checkbox" v-model="checked" :value="entry.id" :aria-label="'Export '+(entry.title||entry.citeKey||entry.id)" class="accent-accent"/>
                    <div class="flex-1 min-w-0">
                        <div class="text-sm font-medium truncate">{{ entry.title || entry.citeKey || 'Untitled' }}</div>
                        <div class="text-xs text-text-muted">
                            {{ formatCreators(entry.creators) }}
                            <span v-if="entry.year"> · {{ entry.year }}</span>
                            <span class="ml-1 px-1 bg-surface-hover rounded">{{ entry.entryType }}</span>
                            <span v-if="!entry.project" class="ml-1 px-1 bg-blue-100 text-blue-700 rounded">global</span>
                        </div>
                    </div>
                    <div class="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button @click="openEditForm(entry)" class="p-1 hover:bg-surface-hover rounded text-text-muted hover:text-text-primary" title="Edit">
                            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="none">
                                <path d="M15 3L17 5L7 15H5V13L15 3Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                            </svg>
                        </button>
                        <button @click="handleDelete(entry.id)" class="p-1 hover:bg-surface-hover rounded text-text-muted hover:text-red-500" title="Delete">
                            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="none">
                                <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>

            <div v-if="showForm" class="border-t border-border pt-3">
                <div class="flex items-center justify-between mb-2">
                    <span class="text-sm font-medium">{{ editingEntry ? 'Edit entry' : 'New entry' }}</span>
                    <button @click="closeForm" class="text-text-muted hover:text-text-primary text-xs">✕</button>
                </div>
                <BibliographyEntryForm
                    :entry="editingEntry"
                    :project-id="scope === 'global' ? null : projectId"
                    @save="handleSave"
                    @cancel="closeForm"
                />
            </div>
        </template>

        <WorkspaceDialog v-if="showImportBibTeX" label="Import BibTeX" :busy="importingBib" @close="closeBib">
            <h3 class="workflow-header text-xl font-semibold px-6 py-4 border-b border-border">Import BibTeX</h3>
            <div class="workflow-fields space-y-5 px-6 py-5">
                <input aria-label="Import BibTeX file" type="file" accept=".bib" :disabled="importingBib"
                    @change="handleBibTeXFileSelect" class="w-full text-sm p-3 border border-border rounded-md" />
                <p class="text-sm text-text-secondary">Destination · {{ projectId ? 'Project bibliography' : 'Global bibliography' }}</p>
                <p v-if="bibError" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ bibError }}</p>
                <template v-if="bibPreview.length">
                    <h4 class="text-lg font-semibold">Review references · {{ bibSelection.length }} of {{ bibPreview.length }}</h4>
                    <table class="w-full text-sm text-left">
                        <thead><tr class="border-b border-border"><th class="p-2">Title</th><th>Type</th><th>Key</th><th>Status</th></tr></thead>
                        <tbody><tr v-for="(row,i) in bibPreview" :key="i" class="border-b border-border-light">
                            <td class="p-3"><label class="flex items-center gap-2"><input v-model="bibSelection" type="checkbox"
                                :disabled="importingBib" :value="i" />{{ row.title || row.key }}</label></td>
                            <td>{{ row.type }}</td><td class="break-all">{{ row.key }}</td>
                            <td :class="row.exists ? 'text-amber-600' : 'text-emerald-600'">{{ row.exists ? 'Key already in use' : 'New' }}</td>
                        </tr></tbody>
                    </table>
                </template>
            </div>
            <div class="workflow-footer flex gap-2 p-4">
                <button class="btn-secondary" :disabled="importingBib" @click="closeBib">Cancel</button>
                <button class="btn-primary" @click="handleImportBibTeX" :disabled="importingBib || !bibSelection.length">
                    {{ importingBib ? 'Importing…' : 'Import' }}
                </button>
            </div>
        </WorkspaceDialog>
        <ConfirmModal :is-open="pendingDelete!==null" title="Remove reference" :message="'Remove “'+(pendingDelete?.title||pendingDelete?.citeKey||'this reference')+'” from the bibliography? Its source file will be kept.'" confirm-text="Remove reference" confirm-variant="danger" cancel-text="Cancel" @confirm="removeReference" @cancel="pendingDelete=null"/>
    </div>
</template>

<script setup lang="ts">
import WorkspaceDialog from '../ui/WorkspaceDialog.vue';
import ConfirmModal from '../ui/ConfirmModal.vue';
import {useNotification} from '../../composables/useNotification';
import LinkedSource from '../resources/LinkedSource.vue';
import ListToolbar from '../ui/ListToolbar.vue';
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import BibliographyEntryForm from './BibliographyEntryForm.vue';
import { useBibliography } from '../../services/bibliography/useBibliography';
import { useBibliographyAssignment } from '../../services/bibliography/useBibliographyAssignment';
import { useResourceList } from '../../services/resources/useResourceList';
import { useResourceDirectory } from '../../services/resources/useResourceDirectory';
import { useProjectDirectory } from '../../services/projects/useProjectDirectory';
import type { BibliographyEntry, ZoteroCreator } from '../../types/Bibliography';

const route = useRoute();

const props = defineProps<{
    projectId?: number | null;
    fullScreen?: boolean;
}>();

const {
    entries,
    isLoading,
    loadAll,
    loadByProject,
    createEntry,
    updateEntry,
    deleteEntry,
    importFromResource,
    importBibTeX,
    exportBibTeX,
} = useBibliography();

const { loadResourcesByProject } = useResourceList();
const { fetchAllResources } = useResourceDirectory();
const { makeEntryGlobal, assignEntryToProject } = useBibliographyAssignment();
const { fetchProjects } = useProjectDirectory();

const scope = ref<'all' | 'project' | 'global'>('all');
const searchQuery = ref('');
const showForm = ref(false);
const editingEntry = ref<BibliographyEntry | null>(null);
const selectedEntry = ref<BibliographyEntry | null>(null);
const preview=ref(false);
watch(()=>selectedEntry.value?.id,()=>{preview.value=false});
const showImportBibTeX = ref(false);
const showResourceImport = ref(false);
const bibTeXFileContent = ref('');
interface BibliographySource {
    id: number;
    name?: string;
    title?: string;
    type?: string;
    url?: string;
    originalName?: string;
    publicationDate?: string;
    authors?: string[] | string;
    project?: { id: number; name: string } | null;
}
const projectResources = ref<BibliographySource[]>([]);
const resourceSearchQuery = ref('');
const resourceProjectFilter = ref<number | ''>('');
const importingResourceId = ref<number | null>(null);
const showAssignProject = ref(false);
const assignProjectId = ref<number | ''>('');
const availableProjects = ref<{ id: number; name: string }[]>();

const importedSourceIds = computed(() =>
    entries.value.filter((e) => e.sourceResource).map((e) => e.sourceResource!.id)
);

const importableResources = computed(() =>
    projectResources.value.filter((r) => !importedSourceIds.value.includes(r.id))
);

const resourceProjects = computed(() => {
    const seen = new Map<number, string>();
    for (const r of importableResources.value) {
        if (r.project) seen.set(r.project.id, r.project.name);
    }
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
});

const filteredImportableResources = computed(() => {
    let list = importableResources.value;
    if (resourceProjectFilter.value !== '') {
        list = list.filter((r) => r.project?.id === resourceProjectFilter.value);
    }
    if (resourceSearchQuery.value.trim()) {
        const q = resourceSearchQuery.value.toLowerCase();
        list = list.filter((r) => (r.title || r.name || '').toLowerCase().includes(q));
    }
    return list;
});

const filteredEntries = computed(() => {
    let list = entries.value;
    if (scope.value === 'project') list = list.filter((e) => !!e.project);
    if (scope.value === 'global') list = list.filter((e) => !e.project);
    if (searchQuery.value) {
        const q = searchQuery.value.toLowerCase();
        list = list.filter((e) =>
            e.title?.toLowerCase().includes(q) ||
            e.citeKey?.toLowerCase().includes(q) ||
            e.creators?.some((c) => `${c.lastName ?? ''} ${c.firstName ?? ''} ${c.name ?? ''}`.toLowerCase().includes(q))
        );
    }
    return list;
});

const creatorDisplayName = (c: ZoteroCreator): string => {
    if (c.name) return c.name;
    if (c.firstName) return `${c.lastName}, ${c.firstName}`;
    return c.lastName ?? '';
};

const formatCreators = (creators: ZoteroCreator[] | null): string => {
    const authors = (creators ?? []).filter((c) => c.creatorType === 'author');
    if (authors.length === 0) return '';
    if (authors.length === 1) return creatorDisplayName(authors[0]);
    if (authors.length === 2) return `${creatorDisplayName(authors[0])} & ${creatorDisplayName(authors[1])}`;
    return creatorDisplayName(authors[0]) + ' et al.';
};

const entryDetailFields = (e: BibliographyEntry): [string, string | null, boolean?][] => {
    const creatorsStr = (e.creators ?? []).map((c) => `${creatorDisplayName(c)} (${c.creatorType})`).join('; ') || null;
    return [
        ['Type', e.entryType],
        ['BibTeX key', e.citeKey],
        ['Creators', creatorsStr],
        ['Year', e.year],
        ['Abstract', e.abstract, true],
        ['Journal', e.journal],
        ['Abbreviation', e.journalAbbreviation],
        ['Book / conference', e.booktitle],
        ['Conference', e.conferenceName],
        ['Volume', e.volume],
        ['Number', e.number],
        ['Pages', e.pages],
        ['Publisher', e.publisher],
        ['Place', e.place],
        ['Edition', e.edition],
        ['Series', e.series],
        ['ISSN', e.issn],
        ['ISBN', e.isbn],
        ['DOI', e.doi, true],
        ['URL', e.url, true],
        ['Accessed', e.accessDate],
        ['University', e.university],
        ['Institution', e.institution],
        ['Thesis type', e.thesisType],
        ['Language', e.language],
        ['Note', e.note],
    ];
};

const loadEntries = async () => {
    if (props.projectId) {
        await loadByProject(props.projectId);
    } else {
        await loadAll();
    }
};

const loadResources = async () => {
    try {
        if (props.projectId) {
            projectResources.value = (await loadResourcesByProject(String(props.projectId))) || [];
        } else {
            projectResources.value = (await fetchAllResources()) || [];
        }
    } catch {
        projectResources.value = [];
    }
};

onMounted(async () => {
    await loadEntries();
    loadResources();
    loadProjects();

    // Auto-select entry from query param ?entry=ID
    const entryId = route.query.entry;
    if (entryId) {
        const match = entries.value.find(e => String(e.id) === String(entryId));
        if (match) {
            selectedEntry.value = match;
        }
    }
});

watch(() => props.projectId, () => {
    loadEntries();
    loadResources();
});

const selectEntry = (entry: BibliographyEntry) => {
    selectedEntry.value = entry;
    showForm.value = false;
    showResourceImport.value = false;
    showAssignProject.value = false;
    assignProjectId.value = '';
};


const openCreateForm = () => {
    editingEntry.value = null;
    selectedEntry.value = null;
    showResourceImport.value = false;
    showForm.value = true;
};

const toggleResourceImport = () => {
    showResourceImport.value = !showResourceImport.value;
    if (showResourceImport.value) {
        showForm.value = false;
        selectedEntry.value = null;
    }
};

const openEditForm = (entry: BibliographyEntry) => {
    editingEntry.value = entry;
    showForm.value = true;
    showResourceImport.value = false;
};

const closeForm = () => {
    showForm.value = false;
    editingEntry.value = null;
};

const handleSave = async (data: Partial<BibliographyEntry>) => {
    if (editingEntry.value) {
        const updated = await updateEntry(editingEntry.value.id, data);
        selectedEntry.value = updated;
    } else {
        const created = await createEntry(data);
        selectedEntry.value = created;
    }
    closeForm();
    await loadEntries();
};

const pendingDelete=ref<BibliographyEntry|null>(null);
const notice=useNotification();
function handleDelete(id:number){
    pendingDelete.value=entries.value.find(e=>e.id===id)??null;
}
async function removeReference(){
    const id=pendingDelete.value?.id;
    pendingDelete.value=null;
    if(!id)return;
    try{await deleteEntry(id);}catch{notice.error('Could not remove reference');return;}
    selectedEntry.value = null;
    await loadEntries();
};

const handleMakeGlobal = async (id: number) => {
    await makeEntryGlobal(id);
    await loadEntries();
    selectedEntry.value = entries.value.find((e) => e.id === id) ?? null;
};

const handleAssignToProject = async (id: number) => {
    if (!assignProjectId.value) return;
    await assignEntryToProject(id, assignProjectId.value);
    showAssignProject.value = false;
    assignProjectId.value = '';
    await loadEntries();
    selectedEntry.value = entries.value.find((e) => e.id === id) ?? null;
};

const loadProjects = async () => {
    try {
        const projects = await fetchProjects();
        availableProjects.value = projects.map(p => ({ id: p.id, name: p.name }));
    } catch {
        availableProjects.value = [];
    }
};

const handleImportResource = async (resourceId: number) => {
    if (importingResourceId.value !== null || !importableResources.value.some(resource => resource.id === resourceId)) return;
    importingResourceId.value = resourceId;
    try {
        const created = await importFromResource(resourceId, props.projectId ?? undefined);
        await loadEntries();
        await loadResources();
        if (props.fullScreen) {
            selectedEntry.value = created;
            showResourceImport.value = false;
        }
    } finally {
        importingResourceId.value = null;
    }
};

let selectedBibTeXFile: File | undefined;

const bibError = ref('');
const importingBib = ref(false);
const bibSelection = ref<number[]>([]);
const bibPreview = computed(() => {
    const keys = new Set(entries.value.map(entry => entry.citeKey));
    const rows = [];
    // Match the server's supported brace-delimited records. Keep each original
    // entry for import, including all fields omitted from the preview.
    for (const match of bibTeXFileContent.value.matchAll(/@(\w+)\s*\{([^,]+),([^@]*)\}/gs)) {
        const [, type, key, fields] = match;
        if (/^(comment|string|preamble)$/i.test(type)) continue;
        const title = fields.match(/\btitle\s*=\s*[{" ]+([^}"]+)/i)?.[1];
        const id = key.trim();
        rows.push({ title, key: id, type, raw: match[0], exists: keys.has(id) });
        keys.add(id);
    }
    return rows;
});
function closeBib() {
    showImportBibTeX.value = false;
    selectedBibTeXFile = undefined;
    bibTeXFileContent.value = '';
    bibSelection.value = [];
    bibError.value = '';
}
const handleBibTeXFileSelect = async (event: Event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    selectedBibTeXFile = file;
    bibTeXFileContent.value = '';
    bibSelection.value = [];
    bibError.value = '';
    if (!file) return;
    try {
        const content = await file.text();
        if (file !== selectedBibTeXFile) return;
        bibTeXFileContent.value = content;
        bibSelection.value = bibPreview.value.flatMap((row, i) => row.exists ? [] : [i]);
        if (!bibPreview.value.length) bibError.value = 'No supported BibTeX entries were found.';
    } catch {
        if (file === selectedBibTeXFile) bibError.value = 'Unable to read this file.';
    }
};

const handleImportBibTeX = async () => {
    if (importingBib.value || !bibSelection.value.length) return;
    const selected = new Set(bibSelection.value);
    const content = selected.size === bibPreview.value.length ? bibTeXFileContent.value
        : bibPreview.value.filter((_, i) => selected.has(i)).map(item => item.raw).join('\n\n');
    importingBib.value = true;
    try {
        await importBibTeX(content, props.projectId ?? undefined);
        closeBib();
        await loadEntries();
    } catch {
        bibError.value = 'Import failed. Review the selected entries and try again.';
    } finally {
        importingBib.value = false;
    }
};

const checked=ref<number[]>([]),exporting=ref(false);
watch([scope,searchQuery,()=>props.projectId],()=>{checked.value=[];});
const exportIds=computed(()=>{
    if(!checked.value.length && scope.value==='all' && !searchQuery.value)return undefined;
    return filteredEntries.value.filter(e=>!checked.value.length||checked.value.includes(e.id)).map(e=>e.id);
});
const handleExportBibTeX = async () => {
    const ids=exportIds.value;
    if(exporting.value||ids?.length===0)return;
    exporting.value=true;
    try{
    const project=props.projectId??undefined;
    const chunks:string[]=[];
    if(ids){
        for(let i=0;i<ids.length;i+=150)chunks.push(await exportBibTeX(project,ids.slice(i,i+150)));
    }else chunks.push(await exportBibTeX(project));
    const content=chunks.join('\n\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bibliography.bib';
    a.click();
    URL.revokeObjectURL(url);
    }catch{notice.error('Export failed. Your selection is still available.');}
    finally{exporting.value=false;}
};
</script>
