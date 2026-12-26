<template>
    <div ref="datasetHost" class="dataset-view h-full flex flex-col">
        <!-- Loading -->
        <div v-if="loading" class="flex-1 flex items-center justify-center">
            <div class="animate-spin rounded-full h-8 w-8 border-2 border-accent border-t-transparent"></div>
        </div>

        <template v-else-if="dataset">
            <!-- Header bar -->
            <div class="shrink-0 px-3 py-2 border-b border-border bg-surface-elevated flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-3 min-w-0">
                    <button v-if="!pane" aria-label="Back to datasets" @click="router.push('/datasets')"
                        class="p-1 rounded text-text-muted hover:text-text-secondary hover:bg-surface-hover transition-colors cursor-pointer shrink-0">
                        <svg aria-hidden="true" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                        </svg>
                    </button>
                    <h1 class="text-lg font-semibold text-text-primary tracking-tight truncate">{{ dataset.name }}</h1>
                    <span v-if="dataset.project"
                        class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-accent-subtle text-accent shrink-0">
                        {{ dataset.project.name }}
                    </span>
                    <span v-if="dataset.description"
                        class="text-xs text-text-muted truncate hidden lg:inline">{{ dataset.description }}</span>
                </div>
                <div class="flex flex-wrap items-center gap-2 min-w-0">
                    <DatasetBeside v-if="pane" :current="dataset" @open="pane.beside('/datasets/' + $event)" />
                    <button @click="showRecordForm = true"
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-dark text-white text-xs font-medium rounded-lg transition-colors cursor-pointer">
                        <svg class="h-3.5 w-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
                        </svg>
                        New Record
                    </button>
                    <button v-if="dataset.dataSources?.length"
                        @click="handleSync"
                        :disabled="syncing"
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 border border-border text-text-secondary text-xs font-medium rounded-lg hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                        <svg aria-hidden="true" class="h-3.5 w-3.5" :class="{ 'animate-spin': syncing }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round"
                                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {{ syncing ? 'Syncing...' : 'Sync' }}
                    </button>
                    <button @click="showImportModal = true"
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 border border-border text-text-secondary text-xs font-medium rounded-lg hover:bg-surface-hover transition-colors cursor-pointer">
                        <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round"
                                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        Import CSV
                    </button>
                    <div class="relative">
                        <button @click="exportMenuOpen = !exportMenuOpen"
                            class="inline-flex items-center gap-1.5 px-3 py-1.5 border border-border text-text-secondary text-xs font-medium rounded-lg hover:bg-surface-hover transition-colors cursor-pointer">
                            <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round"
                                    d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Export
                            <svg aria-hidden="true" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>
                        <div v-if="exportMenuOpen"
                            class="absolute right-0 mt-1 w-60 rounded-lg border border-border bg-surface-elevated shadow-lg z-30">
                            <button @click="handleExportCsv(false)"
                                class="block w-full text-left px-3 py-2 text-xs text-text-primary hover:bg-surface-hover cursor-pointer">
                                Values only
                            </button>
                            <button v-if="dataset.sourceMode !== 'manual'" @click="handleExportCsv(true)"
                                class="block w-full text-left px-3 py-2 text-xs text-text-primary hover:bg-surface-hover cursor-pointer">
                                With sources (anchors)
                            </button>
                        </div>
                    </div>
                    <button @click="activeTab = activeTab === 'schema' ? 'data' : 'schema'"
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 border border-border text-text-secondary text-xs font-medium rounded-lg hover:bg-surface-hover transition-colors cursor-pointer">
                        <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round"
                                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        {{ activeTab === 'schema' ? 'Data' : 'Schema' }}
                    </button>
                </div>
            </div>

            <!-- Tabs strip -->
            <div class="shrink-0 px-4 py-1.5 border-b border-border bg-surface flex flex-wrap items-center gap-1">
                <button v-for="tab in tabs" :key="tab.key"
                    @click="activeTab = tab.key"
                    class="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer"
                    :class="activeTab === tab.key
                        ? 'bg-accent text-white'
                        : 'text-text-secondary hover:bg-surface-hover'">
                    <component :is="tab.icon" class="h-3.5 w-3.5" />
                    {{ tab.label }}
                </button>

                <IconButton v-if="activeTab==='data' || activeTab==='charts'" icon="split"
                    :label="comparing?'Show one view':'Show table and analysis together'"
                    :active="comparing" @click="toggleComparison" />

                <button v-if="activeTab==='charts' && chartResult && analysisResult && !chartResult.error && !analysisResult.error"
                    type="button" class="btn-secondary" :aria-pressed="pairResults" @click="pairResults=!pairResults">
                    {{ pairResults ? 'Single result' : 'Chart + analysis' }}
                </button>

                <button v-if="activeTab==='charts'" class="btn-secondary" :aria-pressed="optionsOpen" @click="optionsOpen=!optionsOpen">{{ optionsOpen ? 'Hide controls' : 'Show controls' }}</button>
                <span v-if="restoreWarning" role="status" class="text-xs">{{ restoreWarning }}</span>
                <!-- Inline actions (selection + edits) - right aligned -->
                <div class="ml-auto flex items-center gap-2" :class="{'selection-strip':peers.length&&showTable}">
                    <!-- Selection actions -->
                    <template v-if="showTable && recordTableRef?.selectedIds?.size > 0">
                        <span class="text-xs font-medium text-accent">{{ recordTableRef.selectedIds.size }} selected</span>
                        <button @click="recordTableRef.selectedIds.clear()"
                            class="text-xs text-text-secondary hover:text-text-primary transition-colors cursor-pointer">
                            Deselect
                        </button>
                        <button @click="confirmBulkDelete([...recordTableRef.selectedIds])"
                            class="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 transition-colors cursor-pointer">
                            <svg aria-hidden="true" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            Delete
                        </button>
                    </template>
                    <!-- Edit actions -->
                    <template v-if="recordTableRef?.hasChanges">
                        <span v-if="!(recordTableRef?.selectedIds?.size > 0)" class="w-px h-4"></span>
                        <span class="text-xs font-medium text-amber-600">{{ recordTableRef.editingCells.size }} change{{ recordTableRef.editingCells.size > 1 ? 's' : '' }}</span>
                        <button @click="recordTableRef.cancelEdits()"
                            class="px-2 py-0.5 text-xs font-medium text-text-secondary border border-border rounded-md hover:bg-surface-hover transition-colors cursor-pointer">
                            Cancel
                        </button>
                        <button @click="recordTableRef.applyEdits()"
                            class="px-2 py-0.5 text-xs font-medium bg-accent text-white rounded-md hover:bg-accent-dark transition-colors cursor-pointer">
                            Save
                        </button>
                    </template>
                </div>
            </div>

            <!-- Content area -->
            <div class="flex-1 overflow-auto" :class="{'dataset-comparison': comparing, stacked: stacked}" :style="{'--table-share': tableShare+'%'}">
                <!-- Schema editor -->
                <div v-if="activeTab === 'schema'" class="h-full flex gap-6 p-4 overflow-hidden">
                    <!-- Left: dataset info -->
                    <div class="w-64 shrink-0 space-y-4">
                        <div>
                            <label :for="`${formId}-editable-name`" class="block text-xs font-medium text-text-secondary mb-1">Dataset name</label>
                            <input :id="`${formId}-editable-name`" v-model="editableName" type="text"
                                class="block w-full rounded-lg bg-surface border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent" />
                        </div>
                        <div>
                            <label :for="`${formId}-editable-description`" class="block text-xs font-medium text-text-secondary mb-1">Description</label>
                            <input :id="`${formId}-editable-description`" v-model="editableDescription" type="text" placeholder="Optional description"
                                class="block w-full rounded-lg bg-surface border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent" />
                        </div>
                        <Button v-if="schemaDirty" variant="secondary" :disabled="savingSchema" @click="resetSchema">Discard changes</Button>
                        <Button @click="saveSchema" variant="info" :disabled="savingSchema || analyzingSchema">
                            {{ analyzingSchema ? 'Analyzing...' : savingSchema ? 'Saving...' : 'Save' }}
                        </Button>
                    </div>
                    <!-- Right: fields -->
                    <div class="flex-1 min-w-0 overflow-y-auto">
                        <div class="block text-xs font-medium text-text-secondary mb-1.5">Fields</div>
                        <DatasetSchemaEditor v-model="editableSchema"
                            :source-mode="dataset.sourceMode"
                            :source-config="dataset.sourceConfig"
                            :project-id="dataset.project?.id ?? null" />
                    </div>
                </div>

                <!-- Sources tab -->
                <div v-if="activeTab === 'sources'" class="h-full overflow-y-auto">
                    <DatasetSourcesPanel v-if="dataset" :dataset="dataset" @save="reloadDataset" />
                </div>

                <!-- Data tab -->
                <div v-show="showTable" class="h-full min-w-0 min-h-0 flex flex-col overflow-auto">
                    <div class="shrink-0 px-4 py-2 border-b border-border-light bg-surface/50 flex items-center gap-3">
                        <DatasetFilterBar class="flex-1 min-w-0" :schema="dataset.schema" v-model:filters="filters"
                            v-model:search-term="searchTerm" @apply="applyFilters" @search="applyFilters" />
                        <ColumnPicker v-if="dataset.schema.length" v-model="hiddenColumns" :fields="dataset.schema" />
                        <button v-if="dataset.sourceMode !== 'manual'"
                            @click="handleExtractAll" :disabled="extractAllCooldown"
                            class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-dark text-white text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                            <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                            {{ extractAllLabel }}
                        </button>
                    </div>

                    <div v-if="dataset.sourceMode !== 'manual' && (pendingRowsCount || failedRows.length || retrying)"
                        class="shrink-0 flex gap-3 px-4 py-2 items-center flex-wrap border-b border-border text-xs" role="status">
                        <span class="font-medium">Extraction · current page</span>
                        <progress class="w-28 accent-accent" :max="records.length || 1" :value="completedRows"></progress>
                        <span>{{completedRows}} extracted</span><span>{{pendingRowsCount}} pending or in progress</span>
                        <span v-if="failedRows.length" class="text-red-600 dark:text-red-400">{{failedRows.length}} failed</span>
                        <button v-if="failedRows.length || retrying" class="btn-secondary ml-auto" :disabled="retrying" @click="retryFailed">{{retrying?'Retrying…':'Retry failed'}}</button>
                    </div>
                    <div v-if="peers.length" class="flex flex-wrap items-center gap-2 text-xs px-4 py-2 border-b border-border text-text-muted">
                        <label class="inline-flex items-center gap-2">Match by
                            <select v-model="matchKey" class="bg-surface text-text-primary border border-border rounded px-2 py-1 max-w-36">
                                <option value="">Off</option>
                                <option v-for="field in dataset.schema" :key="field.key" :value="field.key">{{field.name}}</option>
                            </select>
                        </label>
                        <template v-if="comparison">
                            <span>{{comparison.matched.size}} of {{records.length}} rows match on visible pages</span>
                            <span v-if="comparison.ambiguous.size" class="text-amber-600">{{comparison.ambiguous.size}} non-unique</span>
                            <span v-if="comparison.linked.size" class="text-accent">{{comparison.linked.size}} linked to selection</span>
                        </template>
                        <span v-else-if="matchKey">Choose a key in the other table</span>
                        <span v-else>Compare visible pages</span>
                    </div>
                    <div class="flex flex-1 min-h-0">
                      <div class="flex-1 overflow-auto">
                        <DatasetRecordTable @preview="cellSource=$event" :comparison="comparison" ref="recordTableRef" :schema="visibleColumns" :records="records" :total="totalRecords" :page="page"
                            :limit="limit" :sort-field="sortField" :sort-order="sortOrder"
                            :show-status-column="dataset.sourceMode !== 'manual'"
                            @page="changePage" @sort="toggleSort"
                            @bulk-delete="confirmBulkDelete" :save-row="handleInlineUpdate"
                            @re-extract-row="handleReExtractRow"
                            @review-cell="handleReviewCell" @re-extract-cell="handleReExtractCell" />
                      </div>
                      <LinkedSource v-if="cellSource" :id="cellSource.sourceResourceId" :page="cellSource.page ?? undefined"
                        :quote="cellSource.quote" @close="cellSource=undefined"/>
                    </div>
                </div>

                <PaneDivider v-if="comparing" label="Resize table and results" v-model="tableShare" :vertical="!stacked"/>
                <!-- Charts & Analysis tab -->
                <div v-if="activeTab === 'charts'" class="h-full min-h-0 min-w-0 overflow-auto p-2">
                    <div class="flex gap-4 h-full">
                        <!-- Left sidebar -->
                        <div v-show="optionsOpen" class="w-60 shrink-0 space-y-3 overflow-y-auto">
                            <!-- Charts section -->
                            <div class="bg-surface-elevated rounded-lg border border-border p-3 space-y-2">
                                <span class="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Charts</span>
                                <div class="grid grid-cols-2 gap-1.5">
                                    <button v-for="ct in chartModes" :key="ct.id" @click="selectChartMode(ct.id)"
                                        class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                                        :class="visualMode === ct.id ? 'bg-accent text-white' : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'">
                                        <svg class="h-3.5 w-3.5 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path v-for="(d, i) in ct.paths" :key="i" :d="d" />
                                        </svg>
                                        {{ ct.label }}
                                    </button>
                                </div>
                            </div>

                            <!-- Analysis section -->
                            <div class="bg-surface-elevated rounded-lg border border-border p-3 space-y-2">
                                <span class="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Analysis</span>
                                <div class="grid grid-cols-2 gap-1.5">
                                    <button v-for="op in analysisModes" :key="op.id" @click="visualMode = op.id"
                                        class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                                        :class="visualMode === op.id ? 'bg-accent text-white' : 'bg-surface border border-border text-text-secondary hover:bg-surface-hover'">
                                        <svg aria-hidden="true" class="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path v-for="(d, i) in op.paths" :key="i" :d="d" />
                                        </svg>
                                        {{ op.label }}
                                    </button>
                                </div>
                            </div>

                            <!-- Chart config (when a chart type is selected) -->
                            <DatasetChartBuilder v-if="isChartMode"
                                :schema="dataset.schema" :result="chartResult" :running="chartRunning"
                                :filters="activeChartFilters" :dataset-id="datasetId" :saved-charts="savedCharts"
                                :preselected-chart-type="preselectedChartType"
                                mode="sidebar" :restored-config="restoredChart" @open-view="loadSavedView"
                                @run="runChartWithFilters" @save="handleSaveChart" @delete-saved-chart="handleDeleteSavedChart" />

                            <!-- Analysis config (when an analysis type is selected) -->
                            <template v-else>
                                <DatasetStatsPanel v-if="statsOps.includes(visualMode)"
                                    :schema="dataset.schema" :result="analysisResult" :running="analysisRunning"
                                    :selected-operation="visualMode" mode="sidebar"
                                    @run="runScopedAnalysis" />
                                <DatasetCorrelationMatrix v-else-if="visualMode === 'correlation'"
                                    :schema="dataset.schema" :result="analysisResult" :running="analysisRunning"
                                    mode="sidebar"
                                    @run="runScopedAnalysis" />
                                <DatasetOutlierPanel v-else-if="visualMode === 'outliers'"
                                    :schema="dataset.schema" :result="analysisResult" :running="analysisRunning"
                                    mode="sidebar"
                                    @run="runScopedAnalysis" />
                                <DatasetPivotTable v-else-if="visualMode === 'pivot'"
                                    :schema="dataset.schema" :result="analysisResult" :running="analysisRunning"
                                    mode="sidebar"
                                    @run="runScopedAnalysis" />
                            </template>

                            <!-- Save current view button -->
                            <button v-if="activeResult && !activeResult.error" @click="showSaveViewDialog = true"
                                class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border border-border text-text-secondary text-xs font-medium rounded-lg hover:bg-surface-hover transition-colors cursor-pointer">
                                <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                                </svg>
                                Save View
                            </button>

                            <!-- Saved views for current mode -->
                            <div v-if="savedViewsForCurrentMode.length > 0"
                                class="bg-surface-elevated rounded-lg border border-border overflow-hidden">
                                <div class="px-3 py-2 border-b border-border-light bg-surface">
                                    <span class="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Saved</span>
                                </div>
                                <div class="divide-y divide-border-light max-h-32 overflow-y-auto">
                                    <div v-for="sv in savedViewsForCurrentMode" :key="sv.id"
                                        class="flex items-center justify-between px-3 py-2 hover:bg-surface-hover transition-colors group">
                                        <button @click="loadSavedView(sv)"
                                            class="flex-1 min-w-0 text-xs text-text-primary hover:text-accent transition-colors cursor-pointer text-left truncate">
                                            {{ sv.name }}
                                        </button>
                                        <button aria-label="Delete saved chart" @click="handleDeleteSavedChart(sv.id)"
                                            class="p-0.5 rounded text-text-muted hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer opacity-0 group-hover:opacity-100 shrink-0">
                                            <svg aria-hidden="true" class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Right panel: results -->
                        <div class="flex-1 min-w-0 grid" :style="{'--result-share': resultShare+'%'}" :class="{'paired-results':outputs.length>1, stacked:stackedResults}">
                        <template v-for="(output,i) in outputs" :key="output.mode">
                        <PaneDivider v-if="i" label="Resize chart and analysis" v-model="resultShare" :vertical="!stackedResults" />
                        <section :aria-label="output.label+' result'" class="min-w-0 min-h-0 flex flex-col">
                            <p v-if="output.result && !output.result.error" class="text-xs text-text-secondary py-1 px-2">
                                {{ scopeLabel(output.chart ? lastChartParams : lastAnalysisParams) }}
                            </p>
                            <!-- Empty state: no results yet -->
                            <div v-if="!output.result && !output.running"
                                class="flex-1 flex items-center justify-center bg-surface-elevated rounded-lg border border-border">
                                <div class="text-center">
                                    <svg class="mx-auto h-12 w-12 text-text-muted/30 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v16h16" />
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M8 16V9" />
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 16V4" />
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M16 16v-5" />
                                    </svg>
                                    <p class="text-sm text-text-muted">{{ output.label }}</p>
                                    <p class="text-xs text-text-muted/70 mt-1">Configure the parameters and click Run</p>
                                </div>
                            </div>

                            <!-- Loading -->
                            <div v-else-if="output.running && !output.result"
                                class="flex-1 flex items-center justify-center bg-surface-elevated rounded-lg border border-border">
                                <div class="flex flex-col items-center gap-3">
                                    <div class="animate-spin rounded-full h-8 w-8 border-2 border-accent border-t-transparent"></div>
                                    <span class="text-sm text-text-muted">Running {{ output.label }}...</span>
                                </div>
                            </div>

                            <!-- Results -->
                            <div v-else class="flex-1 min-h-0 overflow-hidden bg-surface-elevated rounded-lg border border-border p-4 flex flex-col">
                                <DatasetChartBuilder v-if="output.chart"
                                    :schema="dataset.schema" :result="chartResult" :running="chartRunning"
                                    :filters="activeChartFilters" :dataset-id="datasetId" :saved-charts="savedCharts"
                                    :preselected-chart-type="output.mode.slice(6)"
                                    mode="display"
                                    @run="runChartWithFilters" @save="handleSaveChart" @delete-saved-chart="handleDeleteSavedChart" />
                                <DatasetStatsPanel v-else-if="statsOps.includes(output.mode)"
                                    :schema="dataset.schema" :result="analysisResult" :running="analysisRunning"
                                    :selected-operation="output.mode" mode="display"
                                    @run="runScopedAnalysis" />
                                <DatasetCorrelationMatrix v-else-if="output.mode === 'correlation'"
                                    :schema="dataset.schema" :result="analysisResult" :running="analysisRunning"
                                    mode="display"
                                    @run="runScopedAnalysis" />
                                <DatasetOutlierPanel v-else-if="output.mode === 'outliers'"
                                    :schema="dataset.schema" :result="analysisResult" :running="analysisRunning"
                                    mode="display"
                                    @run="runScopedAnalysis" />
                                <DatasetPivotTable v-else-if="output.mode === 'pivot'"
                                    :schema="dataset.schema" :result="analysisResult" :running="analysisRunning"
                                    mode="display"
                                    @run="runScopedAnalysis" />
                            </div>
                        </section>
                        </template>
                        </div>
                    </div>
                </div>

                <!-- Saved views tab -->
                <div v-if="activeTab === 'saved'" class="h-full flex flex-col overflow-hidden">
                    <!-- Empty state -->
                    <div v-if="savedCharts.length === 0" class="flex-1 flex items-center justify-center">
                        <div class="text-center">
                            <svg aria-hidden="true" class="mx-auto h-12 w-12 text-text-muted/30 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                            </svg>
                            <p class="text-sm text-text-muted">No saved views yet</p>
                            <p class="text-xs text-text-muted/70 mt-1">Run a chart or analysis and click "Save View" to save it here</p>
                        </div>
                    </div>

                    <template v-else>
                        <!-- Search bar + type filter -->
                        <div class="shrink-0 px-4 py-2.5 border-b border-border-light bg-surface/50 flex items-center gap-3">
                            <!-- Search by name -->
                            <div class="relative flex-1">
                                <svg aria-hidden="true" class="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted pointer-events-none"
                                    fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input aria-label="Search saved views by name" v-model="savedSearch" type="text" placeholder="Search by name..."
                                    class="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent" />
                            </div>
                            <!-- Filter by type -->
                            <select aria-label="Filter saved views by type" v-model="savedTypeFilter"
                                class="rounded-lg bg-surface border border-border px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent">
                                <option value="">All types</option>
                                <optgroup label="Charts">
                                    <option v-for="ct in chartModes" :key="ct.id" :value="ct.id">{{ ct.label }}</option>
                                </optgroup>
                                <optgroup label="Analysis">
                                    <option v-for="op in analysisModes" :key="op.id" :value="op.id">{{ op.label }}</option>
                                </optgroup>
                            </select>
                        </div>

                        <!-- List -->
                        <div class="flex-1 min-h-0 overflow-y-auto">
                            <!-- No results -->
                            <div v-if="filteredSavedViews.length === 0" class="px-4 py-8 text-center text-sm text-text-muted">
                                No saved views match your search
                            </div>

                            <div v-else class="divide-y divide-border-light">
                                <div v-for="sv in filteredSavedViews" :key="sv.id"
                                    class="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-hover transition-colors group/item">
                                    <!-- Type icon -->
                                    <svg aria-hidden="true" class="h-4 w-4 text-accent shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path v-for="(d, pi) in (allModes.find(m => m.id === inferVisualMode(sv.config))?.paths || ['M4 4v16h16'])" :key="pi" :d="d" />
                                    </svg>
                                    <!-- Name + config summary + date -->
                                    <button @click="loadSavedView(sv)"
                                        class="flex-1 min-w-0 text-left cursor-pointer">
                                        <span class="text-sm font-medium text-text-primary truncate block">{{ sv.name }}</span>
                                        <span class="text-[10px] text-text-muted truncate block">{{ savedViewSummary(sv) }} · {{ new Date(sv.createdAt).toLocaleDateString() }}</span>
                                    </button>
                                    <!-- Type badge -->
                                    <span class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface border border-border-light text-text-muted">
                                        {{ savedViewLabel(sv) }}
                                    </span>
                                    <!-- Delete -->
                                    <button @click="handleDeleteSavedChart(sv.id)"
                                        class="shrink-0 p-1 rounded text-text-muted hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer opacity-0 group-hover/item:opacity-100"
                                        title="Delete">
                                        <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Footer count -->
                        <div class="shrink-0 px-4 py-2 border-t border-border bg-surface text-xs text-text-muted">
                            {{ filteredSavedViews.length }} of {{ savedCharts.length }} saved views
                        </div>
                    </template>
                </div>

            </div>
        </template>

        <!-- Record Form Modal -->
        <DatasetRecordForm v-if="dataset" :is-open="showRecordForm" :schema="dataset.schema"
            :record="null" @close="showRecordForm = false" @save="handleSaveRecord" />

        <!-- CSV Import Modal -->
        <CsvImportModal v-if="dataset" :is-open="showImportModal" :dataset-id="dataset.id" :schema="dataset.schema"
            @close="showImportModal = false" @upload-preview="handleCsvUpload" @confirm-import="handleCsvConfirm"
            @imported="handleImported" />

        <!-- Bulk Delete Confirm -->
        <ConfirmModal :is-open="showBulkDeleteModal" :title="`Delete ${bulkDeleteIds.length} Records`"
            :message="`Are you sure you want to delete ${bulkDeleteIds.length} selected records? This cannot be undone.`"
            confirm-text="Delete All" cancel-text="Cancel" confirm-variant="danger" @confirm="handleBulkDelete"
            @cancel="showBulkDeleteModal = false" />

        <!-- Re-extract cell confirm (when cell was manually edited) -->
        <ConfirmModal :is-open="showReExtractCellConfirm" title="Check for a new value?"
            message="Your manual edit will stay in place. Review the new value when the extraction finishes."
            confirm-text="Re-extract" cancel-text="Cancel"
            @confirm="confirmReExtractCell" @cancel="showReExtractCellConfirm = false; pendingCellReExtract = null" />

        <!-- Schema Change Warning Modal -->
        <Teleport to="body">
            <Transition name="modal">
                <div v-if="showSchemaWarning && schemaAnalysis"
                    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div class="bg-surface-elevated rounded-xl shadow-2xl shadow-black/10 border border-border max-w-lg w-full mx-4 overflow-hidden">
                        <div class="px-6 py-4 border-b border-border-light flex items-center gap-2">
                            <svg aria-hidden="true" class="h-5 w-5 text-amber-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                            </svg>
                            <h3 class="text-base font-semibold text-text-primary tracking-tight">Schema change impacts</h3>
                        </div>
                        <div class="px-6 py-5 space-y-4 max-h-[50vh] overflow-y-auto">
                            <!-- Removed fields -->
                            <div v-if="schemaAnalysis.removedFields.length > 0">
                                <h4 class="text-sm font-medium text-red-600 mb-2">Removed fields with existing data</h4>
                                <div class="space-y-1.5">
                                    <div v-for="field in schemaAnalysis.removedFields" :key="field.key"
                                        class="flex items-center justify-between px-3 py-2 rounded-lg bg-red-50 border border-red-100">
                                        <div>
                                            <span class="text-sm font-medium text-red-800">{{ field.name }}</span>
                                            <span class="text-xs text-red-600 ml-1">({{ field.key }})</span>
                                        </div>
                                        <span class="text-xs font-medium text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                                            {{ field.affectedRecords }} records affected
                                        </span>
                                    </div>
                                </div>
                                <p class="text-xs text-text-muted mt-1.5">Data in these fields will become inaccessible after the schema change.</p>
                            </div>

                            <!-- Type changes -->
                            <div v-if="schemaAnalysis.typeChanges.length > 0">
                                <h4 class="text-sm font-medium text-amber-600 mb-2">Type changes</h4>
                                <div class="space-y-1.5">
                                    <div v-for="change in schemaAnalysis.typeChanges" :key="change.key"
                                        class="px-3 py-2 rounded-lg bg-amber-50 border border-amber-100">
                                        <div class="flex items-center justify-between">
                                            <div class="flex items-center gap-2">
                                                <span class="text-sm font-medium text-amber-800">{{ change.name }}</span>
                                                <span class="text-xs text-amber-600">
                                                    {{ change.oldType }}
                                                    <svg aria-hidden="true" class="inline h-3 w-3 mx-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                                        <path stroke-linecap="round" stroke-linejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                                                    </svg>
                                                    {{ change.newType }}
                                                </span>
                                            </div>
                                            <span v-if="change.incompatibleRecords > 0"
                                                class="text-xs font-medium text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                                                {{ change.incompatibleRecords }} incompatible
                                            </span>
                                            <span v-else
                                                class="text-xs font-medium text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                                                All compatible
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <p class="text-xs text-text-muted mt-1.5">Incompatible values will not match the new type and may cause validation errors.</p>
                            </div>
                        </div>
                        <div class="px-6 py-4 border-t border-border-light flex justify-end gap-2.5">
                            <Button @click="cancelSchemaChange" variant="secondary">Cancel</Button>
                            <Button @click="applySchemaChange" variant="warning" :disabled="savingSchema">
                                {{ savingSchema ? 'Applying...' : 'Apply anyway' }}
                            </Button>
                        </div>
                    </div>
                </div>
            </Transition>
        </Teleport>

        <WorkspaceDialog v-if="scopeChoice" label="Choose filters" compact @close="scopeChoice = null">
            <h2 class="workflow-header font-semibold p-4 border-b border-border">Choose filters</h2>
            <div class="workflow-fields p-4 text-sm">
                <p class="font-medium mb-3">{{ scopeChoice.name }}</p>
                <p>Saved · {{ scopeLabel(savedParams(scopeChoice)) }}</p>
                <p>Data · {{ scopeLabel(tableScope) }}</p>
            </div>
            <div class="workflow-footer flex gap-2 p-4 justify-end">
                <button class="btn-secondary" @click="scopeChoice = null">Cancel</button>
                <button class="btn-secondary" @click="executeView(scopeChoice, true)">Use current filters</button>
                <button class="btn-primary" autofocus @click="executeView(scopeChoice, false)">Use saved filters</button>
            </div>
        </WorkspaceDialog>
        <!-- Save View Modal -->
        <Teleport to="body">
            <Transition name="modal">
                <div v-if="showSaveViewDialog"
                    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                    <div class="bg-surface-elevated rounded-xl shadow-2xl border border-border max-w-sm w-full mx-4 overflow-hidden">
                        <div class="px-5 py-3 border-b border-border-light">
                            <h3 class="text-sm font-semibold text-text-primary">Save View</h3>
                        </div>
                        <div class="px-5 py-4">
                            <p class="text-sm mb-1">{{ dataset?.name }} · {{ visualMode }}</p>
                            <p class="text-xs mb-3 text-text-secondary">{{ scopeLabel(isChartMode ? lastChartParams : lastAnalysisParams) }} · Recalculates with the latest records when opened.</p>
                            <label :for="`${formId}-save-view-name`" class="block text-xs font-medium text-text-secondary mb-1.5">Name</label>
                            <input :id="`${formId}-save-view-name`" v-model="saveViewName" type="text" placeholder="e.g. Price distribution, Sales correlation..."
                                class="block w-full rounded-lg bg-surface border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
                                @keyup.enter="handleSaveView" />
                        </div>
                        <div class="px-5 py-3 border-t border-border-light flex justify-end gap-2">
                            <button @click="showSaveViewDialog = false"
                                class="px-3 py-1.5 text-xs font-medium text-text-secondary border border-border rounded-lg hover:bg-surface-hover transition-colors cursor-pointer">
                                Cancel
                            </button>
                            <button @click="handleSaveView" :disabled="!saveViewName.trim()"
                                class="px-3 py-1.5 text-xs font-medium bg-accent text-white rounded-lg hover:bg-accent-dark transition-colors cursor-pointer disabled:opacity-50">
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            </Transition>
        </Teleport>
    </div>
</template>

<script setup lang="ts">
import PaneDivider from '../components/ui/PaneDivider.vue';
import { useId, ref, computed, nextTick, onMounted, onBeforeUnmount, h } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
    useDatasets,
    type Dataset,
    type DatasetRecord,
    type DatasetField,
    type DatasetChart,
    type CsvPreview,
    type ImportResult,
    type SchemaAnalysis,
    type StatsResult,
    type DatasetChartConfig,
} from '../services/datasets/useDatasets';
import { connectSocket } from '../services/notifications/notification';
import { subscribeExecutionPublication } from '../services/notifications/executionPublication';
import { useNotification } from '../composables/useNotification';
import Button from '../components/ui/Button.vue';
import WorkspaceDialog from '../components/ui/WorkspaceDialog.vue';
import { missingFields, scopeLabel, scopeOf } from '../services/datasets/analysisScope';
import ConfirmModal from '../components/ui/ConfirmModal.vue';
import DatasetBeside from '../components/datasets/DatasetBeside.vue';
import ColumnPicker from '../components/datasets/ColumnPicker.vue';
import type { CellAnchor } from '../services/datasets/useDatasets';
import LinkedSource from '../components/resources/LinkedSource.vue';
import DatasetRecordTable from '../components/datasets/DatasetRecordTable.vue';
import DatasetRecordForm from '../components/datasets/DatasetRecordForm.vue';
import DatasetSchemaEditor from '../components/datasets/DatasetSchemaEditor.vue';
import DatasetFilterBar from '../components/datasets/DatasetFilterBar.vue';
import DatasetChartBuilder from '../components/datasets/DatasetChartBuilder.vue';
import DatasetStatsPanel from '../components/datasets/DatasetStatsPanel.vue';
import DatasetCorrelationMatrix from '../components/datasets/DatasetCorrelationMatrix.vue';
import DatasetOutlierPanel from '../components/datasets/DatasetOutlierPanel.vue';
import DatasetPivotTable from '../components/datasets/DatasetPivotTable.vue';
import CsvImportModal from '../components/datasets/CsvImportModal.vue';
import DatasetSourcesPanel from '../components/datasets/DatasetSourcesPanel.vue';
import { useDataSources } from '../services/data-sources/useDataSources';

const formId = useId();

const chartModes = [
    { id: 'chart-bar', label: 'Bar', paths: ['M4 4v16h16', 'M8 16V9', 'M12 16V4', 'M16 16v-5'] },
    { id: 'chart-line', label: 'Line', paths: ['M4 4v16h16', 'M7 12l4-5 3 3 5-6'] },
    { id: 'chart-pie', label: 'Pie', paths: ['M21.21 15.89A10 10 0 118 2.83', 'M22 12A10 10 0 0012 2v10z'] },
    { id: 'chart-scatter', label: 'Scatter', paths: ['M4 4v16h16', 'M7 14h.01', 'M10 10h.01', 'M14 8h.01', 'M17 11h.01', 'M11 15h.01', 'M15 13h.01'] },
];

const analysisModes = [
    { id: 'summary', label: 'Summary', paths: ['M4 6h16', 'M4 10h16', 'M4 14h10', 'M4 18h6'] },
    { id: 'distribution', label: 'Distribution', paths: ['M4 20h16', 'M6 16v4', 'M9 12v8', 'M12 8v12', 'M15 12v8', 'M18 16v4'] },
    { id: 'time-series', label: 'Time Series', paths: ['M4 4v16h16', 'M4 16l4-4 3 2 4-6 5 4'] },
    { id: 'correlation', label: 'Correlation', paths: ['M4 4h16v16H4z', 'M4 12h16', 'M12 4v16', 'M8 8h.01', 'M16 8h.01', 'M8 16h.01', 'M16 16h.01'] },
    { id: 'outliers', label: 'Outliers', paths: ['M12 9v2m0 4h.01', 'M5.07 19h13.86a2 2 0 001.73-3L13.73 4a2 2 0 00-3.46 0L3.34 16a2 2 0 001.73 3z'] },
    { id: 'pivot', label: 'Pivot Table', paths: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M3 14h7v7H3z', 'M14 14h7v7h-7z'] },
];

const allModes = [...chartModes, ...analysisModes] as { id: string; label: string; paths: string[] }[];
const statsOps = ['summary', 'distribution', 'time-series'];
const isChartMode = computed(() => visualMode.value.startsWith('chart-'));

const TabIcon = (paths: string[]) => ({
    render: () => h('svg', { class: 'h-3.5 w-3.5', fill: 'none', viewBox: '0 0 24 24', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
        paths.map(d => h('path', { d })))
});

const tabs = [
    { key: 'data', label: 'Data', icon: TabIcon(['M3 10h18M3 14h18M3 6h18M3 18h18']) },
    { key: 'sources', label: 'Sources', icon: TabIcon(['M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2', 'M9 5a2 2 0 012-2h2a2 2 0 012 2v0a2 2 0 01-2 2h-2a2 2 0 01-2-2v0z']) },
    { key: 'charts', label: 'Charts & Analysis', icon: TabIcon(['M4 4v16h16', 'M8 16V9', 'M12 16V4', 'M16 16v-5']) },
    { key: 'saved', label: 'Saved', icon: TabIcon(['M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z']) },
];

import IconButton from '../components/ui/IconButton.vue';
import {provideChatSource} from '../composables/useChatSources';
import { useDatasetComparison } from '../composables/useDatasetComparison';
import { sessionKey } from '../composables/useWorkbench';
import { usePane } from '../composables/useWorkbench';
import { watch } from 'vue';
const pane=usePane();
const route = useRoute();
const router = useRouter();
const notification = useNotification();
const {
    getDataset, updateDataset,
    getRecords, createRecord, updateRecord,
    uploadCsvPreview, confirmCsvImport,
    analyzeSchemaChange,
    requestStats, getStatsResult,
    exportDatasetCsv, bulkDeleteRecords,
    getSavedCharts, saveChart, deleteSavedChart,
    extractAll: extractAllApi,
    reExtractRow: reExtractRowApi,
    reExtractCell: reExtractCellApi,
    reviewCell,
} = useDatasets();
const { triggerSync } = useDataSources();

// State
const dataset = ref<Dataset | null>(null);
watch(dataset,value=>{if(value)pane?.describe({name:value.name,projectId:value.project?.id});});
const records = ref<DatasetRecord[]>([]);
const totalRecords = ref(0);
const loading = ref(true);
const activeTab = ref('data');
const compare=ref(false);
const tableShare = ref(45), resultShare = ref(50), optionsOpen = ref(true);
const hostWidth = ref(1920);
const restoreWarning = ref('');
const stacked = computed(() => hostWidth.value <= 1080);
const stackedResults = computed(() => comparing.value || hostWidth.value <= 1150);
let sizeObserver: ResizeObserver | undefined;
const comparing=computed(()=>activeTab.value==='charts' && compare.value);
const showTable=computed(()=>activeTab.value==='data' || comparing.value);
function toggleComparison(){
    compare.value=!comparing.value;
    if (compare.value && pairResults.value) optionsOpen.value=false;
    activeTab.value='charts';
}
const visualMode = ref('summary');
const preselectedChartType = ref('bar');
const syncing = ref(false);

const selectChartMode = (modeId: string) => {
    visualMode.value = modeId;
    preselectedChartType.value = modeId.replace('chart-', '');
};
const pairResults = ref(false);
const outputs = computed(() => {
    const current = visualMode.value;
    const modeLabel = (mode:string) => allModes.find(m=>m.id===mode)?.label || mode;
    const panel = (chart:boolean, mode:string, last:string) => ({
        mode, chart, label:modeLabel(mode),
        result: mode === last ? (chart ? chartResult.value : analysisResult.value) : null,
        running: mode === last && (chart ? chartRunning.value : analysisRunning.value),
    });
    const main = panel(isChartMode.value,current,isChartMode.value?chartMode.value:analysisMode.value);
    const other = isChartMode.value ? analysisMode.value : chartMode.value;
    return pairResults.value && other ? [main,panel(!isChartMode.value,other,other)] : [main];
});
const activeResult = computed(() => outputs.value[0].result);

// Pagination & sorting
const page = ref(1);
const limit = ref(50);
const sortField = ref('');
const sortOrder = ref<'asc' | 'desc'>('desc');

// Filters
const filters = ref<{ field: string; operator: string; value: string }[]>([]);
const searchTerm = ref('');

// Schema editing
const editableSchema = ref<DatasetField[]>([]);
const editableName = ref('');
const editableDescription = ref('');
const savingSchema = ref(false);
const schemaAnalysis = ref<SchemaAnalysis | null>(null);
const analyzingSchema = ref(false);
const showSchemaWarning = ref(false);

// Record table ref
const cellSource = ref<CellAnchor>();
const recordTableRef = ref<InstanceType<typeof DatasetRecordTable> | null>(null);

// Record form
const showRecordForm = ref(false);

// CSV import
const showImportModal = ref(false);


// Bulk delete
const showBulkDeleteModal = ref(false);
const bulkDeleteIds = ref<number[]>([]);

// Saved charts
const savedCharts = ref<DatasetChart[]>([]);
const savedSearch = ref('');
const savedTypeFilter = ref('');

const filteredSavedViews = computed(() => {
    let views = savedCharts.value;
    if (savedTypeFilter.value) {
        views = views.filter(sv => inferVisualMode(sv.config) === savedTypeFilter.value);
    }
    if (savedSearch.value.trim()) {
        const q = savedSearch.value.trim().toLowerCase();
        views = views.filter(sv => sv.name.toLowerCase().includes(q));
    }
    return views;
});

const schemaDirty=computed(()=>dataset.value && (
    editableName.value!==dataset.value.name ||
    editableDescription.value!==(dataset.value.description || '') ||
    JSON.stringify(editableSchema.value)!==JSON.stringify(dataset.value.schema)
));
function resetSchema(){
    if(!dataset.value)return;
    editableSchema.value=JSON.parse(JSON.stringify(dataset.value.schema));
    editableName.value=dataset.value.name;
    editableDescription.value=dataset.value.description||'';
}
pane?.beforeClose(async()=>{
    if(schemaDirty.value)activeTab.value='schema';
    else if(recordTableRef.value?.hasChanges)activeTab.value='data';
    return !savingSchema.value && !schemaDirty.value && !recordTableRef.value?.hasChanges;
});
const datasetId = Number(route.params.id);
const datasetHost=ref<HTMLElement>();
provideChatSource(()=>{
    if(!datasetHost.value?.clientWidth||!showTable.value||!dataset.value||!records.value.length)return null;
    const ids=recordTableRef.value?.selectedIds;
    const rows=ids?.size?records.value.filter(r=>ids.has(r.id)):records.value;
    return {path:'/datasets/'+datasetId,name:dataset.value.name+' · '+(ids?.size?'selection':'page '+page.value),content:JSON.stringify(rows.map(r=>r.data))};
});
const {peers,key:matchKey,comparison}=useDatasetComparison(()=>({
    id:datasetId,name:dataset.value?.name||'',fields:showTable.value?dataset.value?.schema||[]:[],
    records:records.value,selected:recordTableRef.value?.selectedIds??new Set<number>()
}));

// Keep query text only for the lifetime of the renderer session.
const viewKey = pane ? sessionKey()+'-dataset-'+datasetId : '';
const hiddenColumns = ref<string[]>([]);
const visibleColumns = computed(() => {
    const fields = dataset.value?.schema ?? [];
    const visible = fields.filter(f => !hiddenColumns.value.includes(f.key));
    return visible.length ? visible : fields;
});
watch(() => dataset.value?.schema, fields => {
    if (!fields) return;
    const valid = fields.filter(f => hiddenColumns.value.includes(f.key));
    if (valid.length === fields.length || valid.length !== hiddenColumns.value.length)
        hiddenColumns.value = valid.length === fields.length ? [] : valid.map(f => f.key);
});
let resumedSelection: number[] = [];
function schemaSignature() {
    return JSON.stringify(dataset.value?.schema.map(({ key, type }) => [key, type]));
}
function restoreView(){
    if(!pane || !route.query.resume) return;
    try {
        const state=JSON.parse(sessionStorage.getItem(viewKey)||'{}');
        if(Number.isSafeInteger(state.page)&&state.page>0)page.value=state.page;
        if(Array.isArray(state.hidden) && dataset.value){
            const hidden = dataset.value.schema.filter(f=>state.hidden.includes(f.key));
            if(hidden.length < dataset.value.schema.length) hiddenColumns.value=hidden.map(f=>f.key);
        }
        if (Array.isArray(state.selected) && state.schema === schemaSignature()) {
            resumedSelection = state.selected.filter(Number.isSafeInteger);
        }
        if(typeof state.search==='string')searchTerm.value=state.search;
        if(dataset.value?.schema.some(f=>f.key===state.key))matchKey.value=state.key;
        if(Array.isArray(state.filters)){
            filters.value=state.filters.filter((f:{field:string;operator:string;value:string})=>f && dataset.value?.schema.some(col=>col.key===f.field)
                && ['eq','contains','gt','gte','lt','lte'].includes(f.operator) && typeof f.value==='string');
        }
        const view=JSON.parse(localStorage.getItem(viewKey)||'null');
        if(!view) return;
        if(tabs.some(t=>t.key===view.tab)) activeTab.value=view.tab;
        compare.value=view.compare===true;
        pairResults.value=view.pair===true;
        optionsOpen.value=view.options!==false;
        if (view.tableShare>=30 && view.tableShare<=70) tableShare.value=Number(view.tableShare);
        if (view.resultShare>=30 && view.resultShare<=70) resultShare.value=Number(view.resultShare);
        if(dataset.value?.schema.some(f=>f.key===view.sort)){
            sortField.value=view.sort;
            sortOrder.value=view.order==='asc'?'asc':'desc';
        }
        if(allModes.some(m=>m.id===view.mode)){
            if(view.mode.startsWith('chart-'))selectChartMode(view.mode);
            else visualMode.value=view.mode;
        }
    } catch { /* Optional preferences. */ }
}
watch([activeTab,compare,pairResults,tableShare,resultShare,optionsOpen,sortField,sortOrder,visualMode],()=>{
    if(!pane)return;
    try {
        localStorage.setItem(viewKey, JSON.stringify({tab:activeTab.value,compare:compare.value,pair:pairResults.value,tableShare:tableShare.value,resultShare:resultShare.value,options:optionsOpen.value,
            sort:sortField.value,order:sortOrder.value,mode:visualMode.value}));
    } catch { /* Optional preferences. */ }
});
function rememberQuery(){
    if(!pane)return;
    try{
        sessionStorage.setItem(viewKey,JSON.stringify({page:page.value,search:searchTerm.value,filters:filters.value,key:matchKey.value,hidden:hiddenColumns.value,
            schema:schemaSignature(),selected:[...(recordTableRef.value?.selectedIds ?? [])]}));
    }catch{ /* Storage can be disabled. */ }
}
watch([matchKey,hiddenColumns],rememberQuery);
let recordRequest=0;
const loadRecords = async () => {
    const request=++recordRequest;
    if (!dataset.value) return;
    const params: Record<string, unknown> = {
        page: page.value,
        limit: limit.value,
    };

    if (sortField.value) {
        params.sort = sortField.value;
        params.order = sortOrder.value;
    }

    if (searchTerm.value) {
        params.search = searchTerm.value;
    }

    for (const f of filters.value) {
        if (f.field && f.value) {
            params[`filter[${f.field}_${f.operator}]`] = f.value;
        }
    }

    const result = await getRecords(datasetId, params);
    if(request!==recordRequest)return;
    const pages=Math.max(1,Math.ceil(result.total/limit.value));
    if(page.value>pages){page.value=pages;await loadRecords();return;}
    rememberQuery();
    records.value = result.records;
    totalRecords.value = result.total;
};

// Extraction state
const extractAllCooldown = ref(false);
const pendingCellReExtract = ref<{ recordId: number; fieldKey: string } | null>(null);
const showReExtractCellConfirm = ref(false);

const retrying = ref(false);
const failedRows = computed(() => records.value.filter(r => r.extractionStatus === 'failed' && r.sourceResourceId));
const completedRows = computed(() => records.value.filter(r => r.extractionStatus === 'extracted').length);
async function retryFailed() {
    if (!dataset.value || retrying.value) return;
    const id=dataset.value.id;
    retrying.value=true;
    const batch=failedRows.value.map(row=>row.id);
    let errors=0;
    try {
        for (const recordId of batch) {
            if(dataset.value?.id!==id) return;
            try { await reExtractRowApi(id,recordId); } catch { errors++; }
        }
        if(errors) notification.error(errors+' rows could not be queued');
        else notification.success('Failed rows queued for extraction');
        await loadRecords();
    } finally { retrying.value=false; }
}
const pendingRowsCount = computed(() => records.value.filter((r) => r.extractionStatus === 'pending' || r.extractionStatus === 'in_progress').length);

const extractAllLabel = computed(() => {
    if (!dataset.value) return 'Extract';
    if (dataset.value.sourceMode === 'manual') return 'Extract';
    if (pendingRowsCount.value > 0) return `Extract pending (${pendingRowsCount.value})`;
    return 'Extract all';
});

const handleExtractAll = async () => {
    if (!dataset.value || extractAllCooldown.value) return;
    extractAllCooldown.value = true;
    try {
        const { rowsQueued } = await extractAllApi(dataset.value.id);
        notification.success(`Extraction started: ${rowsQueued} row${rowsQueued === 1 ? '' : 's'} queued`);
        await loadRecords();
    } catch {
        notification.error('Failed to start extraction');
    } finally {
        setTimeout(() => { extractAllCooldown.value = false; }, 3000);
    }
};

const handleReExtractRow = async (recordId: number) => {
    if (!dataset.value) return;
    try {
        await reExtractRowApi(dataset.value.id, recordId);
        notification.success('Row queued for re-extraction');
        await loadRecords();
    } catch {
        notification.error('Failed to re-extract row');
    }
};

const handleReviewCell = async (recordId: number, fieldKey: string, proposalId: string, accept: boolean) => {
    if (!dataset.value) return;
    try {
        await reviewCell(dataset.value.id, recordId, fieldKey, proposalId, accept);
        notification.success(accept ? 'New value applied' : 'Manual edit kept');
    } catch {
        notification.error('Could not apply this decision. Check the latest value and try again.');
    }
    await loadRecords();
};

const handleReExtractCell = async (recordId: number, fieldKey: string, force = false) => {
    if (!dataset.value) return;
    try {
        const res = await reExtractCellApi(dataset.value.id, recordId, fieldKey, force);
        if ('requiresConfirmation' in res && res.requiresConfirmation) {
            pendingCellReExtract.value = { recordId, fieldKey };
            showReExtractCellConfirm.value = true;
            return;
        }
        notification.success('Cell queued for re-extraction');
    } catch {
        notification.error('Failed to re-extract cell');
    }
};

const confirmReExtractCell = async () => {
    showReExtractCellConfirm.value = false;
    const pending = pendingCellReExtract.value;
    pendingCellReExtract.value = null;
    if (!pending) return;
    await handleReExtractCell(pending.recordId, pending.fieldKey, true);
};

// Socket listener for live updates
let stopDatasetPublications: (() => void) | null = null;

const installSocketHandler = () => {
    connectSocket();
    stopDatasetPublications?.();
    stopDatasetPublications = subscribeExecutionPublication('notification', (data: { type?: string; datasetId?: number }) => {
        if (!data || data.type !== 'dataset.extract-row') return;
        if (data.datasetId !== datasetId) return;
        // Refresh the affected row from server to pick data + cellMetadata.
        loadRecords();
    });
};

const reloadDataset = async () => {
    try {
        dataset.value = await getDataset(datasetId);
        notification.success('Sources updated');
    } catch {
        notification.error('Failed to reload dataset');
    }
};

const handleSync = async () => {
    const ds = dataset.value?.dataSources?.[0];
    if (!ds) return;
    syncing.value = true;
    try {
        await triggerSync(ds.id);
        notification.success('Sync started');
        dataset.value = await getDataset(datasetId);
        await loadRecords();
    } catch {
        notification.error('Failed to trigger sync');
    } finally {
        syncing.value = false;
    }
};

const changePage = (newPage: number) => {
    page.value = newPage;
    loadRecords();
};

const toggleSort = (field: string) => {
    if (sortField.value === field) {
        sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
    } else {
        sortField.value = field;
        sortOrder.value = 'asc';
    }
    loadRecords();
};

const applyFilters = () => {
    page.value = 1;
    loadRecords();
};

// Schema
const saveSchema = async () => {
    if (!dataset.value) return;

    analyzingSchema.value = true;
    try {
        const analysis = await analyzeSchemaChange(dataset.value.id, editableSchema.value);
        schemaAnalysis.value = analysis;

        if (!analysis.safe) {
            showSchemaWarning.value = true;
            return;
        }

        await applySchemaChange();
    } catch {
        notification.error('Failed to analyze schema changes');
    } finally {
        analyzingSchema.value = false;
    }
};

const applySchemaChange = async () => {
    if (!dataset.value) return;
    showSchemaWarning.value = false;
    savingSchema.value = true;
    try {
        dataset.value = await updateDataset(dataset.value.id, {
            name: editableName.value.trim() || dataset.value.name,
            description: editableDescription.value.trim() || undefined,
            schema: editableSchema.value,
        });
        resetSchema();
        schemaAnalysis.value = null;
        notification.success('Schema updated');
    } catch {
        notification.error('Failed to update schema');
    } finally {
        savingSchema.value = false;
    }
};

const cancelSchemaChange = () => {
    showSchemaWarning.value = false;
    schemaAnalysis.value = null;
};

// Record CRUD
const handleSaveRecord = async (data: Record<string, unknown>) => {
    try {
        await createRecord(datasetId, data);
        notification.success('Record created');
        showRecordForm.value = false;
        await loadRecords();
    } catch {
        notification.error('Failed to create record');
    }
};

// Inline update
const handleInlineUpdate = async (recordId: number, data: Record<string, unknown>) => {
    try {
        await updateRecord(datasetId, recordId, data);
        notification.success('Record updated');
        const row=records.value.find(r=>r.id===recordId);
        if(row)row.data={...data};
        return true;
    } catch {
        notification.error('Failed to update record');
        return false;
    }
};

// Bulk delete
const confirmBulkDelete = (ids: number[]) => {
    bulkDeleteIds.value = ids;
    showBulkDeleteModal.value = true;
};

const handleBulkDelete = async () => {
    showBulkDeleteModal.value = false;
    if (!bulkDeleteIds.value.length) return;
    try {
        const result = await bulkDeleteRecords(datasetId, bulkDeleteIds.value);
        notification.success(`${result.deleted} records deleted`);
        bulkDeleteIds.value = [];
        await loadRecords();
    } catch {
        notification.error('Failed to delete records');
    }
};

// Export CSV
const exportMenuOpen = ref(false);
const handleExportCsv = async (includeAnchors = false) => {
    exportMenuOpen.value = false;
    try {
        await exportDatasetCsv(datasetId, includeAnchors);
        notification.success(includeAnchors ? 'CSV exported with sources' : 'CSV exported');
    } catch {
        notification.error('Failed to export CSV');
    }
};

// CSV Import
const handleCsvUpload = async (file: File, callback: (preview: CsvPreview) => void) => {
    try {
        const preview = await uploadCsvPreview(datasetId, file);
        callback(preview);
    } catch {
        notification.error('Failed to parse CSV');
    }
};

const handleCsvConfirm = async (file: File, mappings: { csvColumn: string; fieldKey: string }[], callback: (result: ImportResult) => void) => {
    try {
        const result = await confirmCsvImport(datasetId, file, mappings);
        callback(result);
    } catch {
        notification.error('Failed to import CSV');
    }
};

const handleImported = () => {
    loadRecords();
};

// Generic asynchronous execution runner.
const createExecutionRunner = (errorMsg: string, kind: 'chart' | 'analysis') => {
    const key = viewKey + '-' + kind;
    async function resume() {
        if (!pane || !route.query.resume) return;
        const request = ++generation;
        try {
            const saved = JSON.parse(localStorage.getItem(key) || 'null');
            if (!saved || typeof saved.id !== 'string' || !/^[\w-]+$/.test(saved.id) || !allModes.some(m=>m.id===saved.mode)) return;
            const response = await getStatsResult(datasetId,saved.id);
            if(request!==generation)return;
            if(response.status!=='completed' || !response.result || saved.schema!==schemaSignature()) throw new Error('Result unavailable');
            mode.value=saved.mode;
            result.value=response.result;
            lastOperation.value=saved.operation;
            lastParams.value=JSON.parse(sessionStorage.getItem(key)||'{}');
        } catch {
            if(request===generation){
                restoreWarning.value='A previous result is unavailable or the schema changed. Review the fields and run again.';
                optionsOpen.value=true;
            }
        }
    }
    const result = ref<StatsResult | null>(null);
    const running = ref(false);
    const mode = ref('');
    let generation = 0;
    onBeforeUnmount(() => {
        generation++;
        if (timer) clearInterval(timer);
    });
    const lastOperation = ref('');
    const lastParams = ref<Record<string, unknown>>({});
    let timer: ReturnType<typeof setInterval> | null = null;

    const run = async (operation: string, params: Record<string, unknown>) => {
        const current = ++generation;
        restoreWarning.value='';
        mode.value = visualMode.value;
        if (pane) { try { localStorage.removeItem(key); } catch { /* Optional history. */ } }
        running.value = true;
        result.value = null;
        lastOperation.value = operation;
        lastParams.value = { ...params };
        if (timer) clearInterval(timer);
        try {
            const { executionId } = await requestStats(datasetId, operation, params);
            if (generation !== current) return;
            let busy = false;
            timer = setInterval(async () => {
                if (busy) return;
                busy = true;
                try {
                    const { status, result: r } = await getStatsResult(datasetId, executionId);
                    if (generation !== current) return;
                    if (status === 'completed') {
                        result.value = r;
                        if (pane && r && !r.error) {
                            try {
                                localStorage.setItem(key,JSON.stringify({id:executionId,operation,mode:mode.value,schema:schemaSignature()}));
                                sessionStorage.setItem(key,JSON.stringify(lastParams.value));
                            } catch { /* Results are fetched again from the service when available. */ }
                        }
                        running.value = false;
                        if (timer) clearInterval(timer);
                    } else if (status === 'failed' || status === 'cancelled') {
                        result.value = { error: errorMsg };
                        running.value = false;
                        if (timer) clearInterval(timer);
                    }
                } catch { /* keep polling */ }
                finally { busy = false; }
            }, 2000);
        } catch {
            if (generation !== current) return;
            notification.error(errorMsg);
            running.value = false;
        }
    };

    return { result, mode, running, run, resume, lastOperation, lastParams };
};

// Charts
const { resume: resumeChart, mode: chartMode, result: chartResult, running: chartRunning, run: runChart, lastParams: lastChartParams } = createExecutionRunner('Chart generation failed','chart');

const activeChartFilters = computed(() => {
    return filters.value
        .filter(f => f.field && f.value)
        .map(f => ({ field: f.field, operator: f.operator, value: f.value }));
});

const tableScope = computed(() => scopeOf({ filters: activeChartFilters.value, search: searchTerm.value }));
const runChartWithFilters = (operation: string, params: Record<string, unknown>) =>
    runChart(operation, { ...params, ...tableScope.value });
const runScopedAnalysis = (operation: string, params: Record<string, unknown>) =>
    runAnalysis(operation, { ...params, ...tableScope.value });

// Saved views (charts + analysis)
const showSaveViewDialog = ref(false);
const saveViewName = ref('');

const loadSavedCharts = async () => {
    try {
        savedCharts.value = await getSavedCharts(datasetId);
    } catch { /* ignore */ }
};

const handleSaveChart = async (name: string, config: DatasetChartConfig) => {
    Object.assign(config, tableScope.value);
    config.visualMode = visualMode.value;
    try {
        const chart = await saveChart(datasetId, name, config);
        savedCharts.value.unshift(chart);
        notification.success(`"${name}" saved`);
    } catch {
        notification.error('Failed to save');
    }
};

const handleSaveView = async () => {
    if (!saveViewName.value.trim() || !activeResult.value) return;
    const config: DatasetChartConfig = {};
    if (isChartMode.value) {
        Object.assign(config, lastChartParams.value);
    } else {
        config.operation = lastAnalysisOp.value || (isChartMode.value ? 'summary' : visualMode.value);
        config.params = { ...lastAnalysisParams.value };
    }
    // Set visualMode last so it's never overwritten
    config.visualMode = visualMode.value;
    try {
        const chart = await saveChart(datasetId, saveViewName.value.trim(), config);
        savedCharts.value.unshift(chart);
        notification.success(`"${saveViewName.value.trim()}" saved`);
        showSaveViewDialog.value = false;
        saveViewName.value = '';
    } catch {
        notification.error('Failed to save view');
    }
};

const scopeChoice = ref<DatasetChart | null>(null);
const restoredChart = ref<DatasetChartConfig>();
const savedParams = (sv: DatasetChart) =>
    inferVisualMode(sv.config).startsWith('chart-') ? sv.config : sv.config.params ?? {};

function executeView(sv: DatasetChart, useCurrent: boolean) {
    scopeChoice.value = null;
    const mode = inferVisualMode(sv.config);
    const params = { ...savedParams(sv) };
    if (useCurrent) {
        delete params.filters;
        delete params.search;
        Object.assign(params, tableScope.value);
    }
    const missing = missingFields(params, dataset.value?.schema ?? []);
    activeTab.value = 'charts';
    visualMode.value = mode;
    if (mode.startsWith('chart-')) {
        preselectedChartType.value = mode.replace('chart-', '');
        restoredChart.value = { ...sv.config };
    }
    if (missing.length) {
        restoreWarning.value = 'Missing fields: ' + missing.join(', ') + '. Review the configuration before running.';
        return;
    }
    if (mode.startsWith('chart-')) runChart('chart', params);
    else runAnalysis(sv.config.operation || mode, params);
}

function loadSavedView(sv: DatasetChart) {
    if (scopeLabel(savedParams(sv)) !== scopeLabel(tableScope.value)) scopeChoice.value = sv;
    else executeView(sv, false);
}

const inferVisualMode = (config: DatasetChartConfig): string => {
    if (config.visualMode) return config.visualMode;
    return 'chart-bar';
};

const savedViewsForCurrentMode = computed(() => {
    return savedCharts.value.filter(sv => inferVisualMode(sv.config) === visualMode.value);
});

const savedViewLabel = (sv: DatasetChart): string => {
    return allModes.find(m => m.id === inferVisualMode(sv.config))?.label || 'Chart';
};

function periodLabel(period?: string): string | undefined {
    if (!period) return undefined;
    const labels: Record<string, string> = { D: 'daily', W: 'weekly', ME: 'monthly', QE: 'quarterly', YE: 'yearly' };
    return labels[period] || period;
}

const savedViewSummary = (sv: DatasetChart): string => {
    const c = sv.config;
    const params = c.params || {};
    const fieldName = (key?: string) => {
        if (!key || !dataset.value) return key;
        return dataset.value.schema.find(f => f.key === key)?.name || key;
    };
    const mode = inferVisualMode(c);
    const chartFields = () => {
        const aggregation = c.aggregation && c.aggregation !== 'count' ? c.aggregation : undefined;
        return [fieldName(c.xField), fieldName(c.yField), aggregation ?? (c.yField ? undefined : 'count')];
    };
    const simpleModes: Record<string, () => (string | undefined)[]> = {
        summary: () => ['All fields overview'],
        distribution: () => [fieldName(params.field)],
        'time-series': () => [fieldName(params.dateField), fieldName(params.valueField), periodLabel(params.period)],
        correlation: () => [params.fields?.length ? `${params.fields.length} fields` : 'Numeric fields'],
        outliers: () => [fieldName(params.field), 'IQR + Z-score'],
        pivot: () => [fieldName(params.rowField), fieldName(params.colField), params.fn],
    };
    const values = mode.startsWith('chart-') ? chartFields() : simpleModes[mode]?.() ?? [];
    const parts = values.filter(Boolean);
    parts.push(scopeLabel(savedParams(sv)));
    return parts.length ? parts.join(' · ') : new Date(sv.createdAt).toLocaleDateString();
};

const handleDeleteSavedChart = async (chartId: number) => {
    try {
        await deleteSavedChart(chartId);
        savedCharts.value = savedCharts.value.filter(c => c.id !== chartId);
        notification.success('View deleted');
    } catch {
        notification.error('Failed to delete view');
    }
};

// Analysis (unified runner for all analysis operations)
const { resume: resumeAnalysis, mode: analysisMode, result: analysisResult, running: analysisRunning, run: runAnalysis, lastParams: lastAnalysisParams, lastOperation: lastAnalysisOp } = createExecutionRunner('Analysis failed','analysis');

onMounted(async () => {
    try {
        dataset.value = await getDataset(datasetId);
        if (datasetHost.value && typeof ResizeObserver !== 'undefined') {
            sizeObserver = new ResizeObserver(entries => { hostWidth.value=entries[0].contentRect.width; });
            sizeObserver.observe(datasetHost.value);
        }
        restoreView();
        resetSchema();
        await Promise.all([
            loadRecords(),
            loadSavedCharts(), resumeChart(), resumeAnalysis(),
        ]);
        installSocketHandler();
    } catch {
        notification.error('Failed to load dataset');
    } finally {
        loading.value = false;
    }
    await nextTick();
    const ids = recordTableRef.value?.selectedIds;
    if (ids && resumedSelection.length) {
        for (const row of records.value) {
            if (resumedSelection.includes(row.id)) ids.add(row.id);
        }
    }
});

onBeforeUnmount(() => {
    if (dataset.value && !loading.value) rememberQuery();
    sizeObserver?.disconnect();
    stopDatasetPublications?.();
});
</script>
<style scoped>
.dataset-view { container-type:inline-size }
@container (max-width: 760px) {
    .selection-strip {width:100%; min-height:20px; justify-content:end;}
}
.paired-results {grid-template-columns:minmax(0,var(--result-share)) 6px minmax(0,1fr)}
.paired-results.stacked {grid-template-columns:1fr;grid-template-rows:minmax(210px,var(--result-share)) 6px minmax(210px,1fr);overflow:auto}
.dataset-comparison {display:grid;grid-template-columns:minmax(0,var(--table-share)) 6px minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.dataset-comparison.stacked {grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(195px,var(--table-share)) 6px minmax(320px,1fr)}
</style>
