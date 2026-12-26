<template>
  <div class="h-full flex flex-col overflow-hidden px-6 py-4">
    <!-- Top bar: breadcrumb + canvas name -->
    <div class="flex-shrink-0 pb-3">
      <Breadcrumb v-if="!pane" :items="breadcrumbItems" />
      <div class="flex items-center gap-3 mt-1">
        <input aria-label="Canvas name" :id="pane ? undefined : 'canvasName'" v-model="canvasData.name" type="text" required placeholder="Canvas name..."
          class="flex-1 min-w-0 px-4 py-2 bg-transparent border-0 border-b border-border text-lg font-semibold text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors tracking-tight"
          @blur="handleNameChange" />
        <Button v-if="!isNewCanvas" variant="secondary" size="small" @click="removeCanvasConfirm">
          <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round"
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Remove
        </Button>
      </div>
    </div>

    <!-- Toolbar + Canvas + AI Panel -->
    <div class="flex-1 min-h-0 flex">
      <div class="flex-1 min-h-0 flex flex-col">
        <CanvasToolbar :is-saving="isSaving" :saved-successfully="savedSuccessfully"
          :pending-tool="pendingTool?.type || null"
          @select-tool="onSelectTool" @clear-tool="pendingTool = null"
          @pick-doc="openDocPicker" @pick-resource="openResourcePicker"
          @pick-image="openImageModal" @pick-infographic="openInfographicModal"
          @frame="canvasEditorRef?.selectFrame()" @export="handleExport" />
        <div class="flex-1 min-h-0 rounded-lg border border-border overflow-hidden">
          <CanvasEditor v-if="isNewCanvas || canvasData.id" ref="canvasEditorRef" :canvas-data="canvasData.canvasData" :project-id="currentProjectId"
            :pending-tool="pendingTool"
            @canvas-change="handleCanvasChange" @edit-image="handleEditImage"
            @node-placed="pendingTool = null" />
        </div>
      </div>
    </div>

    <!-- Confirm Remove Modal -->
    <ConfirmModal :is-open="showRemoveModal" title="Remove Canvas"
      message="Are you sure you want to remove this canvas?" confirm-text="Remove" cancel-text="Cancel"
      confirm-variant="danger" @confirm="handleRemoveConfirm" @cancel="showRemoveModal = false" />

    <!-- Chart Picker Modal -->
    <DatasetChartConfigModal v-model="showChartPicker" @insert="handleChartInsert" />

    <!-- Timeline Picker Modal -->
    <TimelinePickerModal v-model="showTimelinePicker" @insert="handleTimelineInsert" />

    <!-- Entity Picker Modal -->
    <EntityPickerModal v-model="showEntityPicker" @insert="handleEntityInsert" />

    <!-- Document Picker Modal -->
    <Modal class="tool-overlay reference-picker" v-model="showDocPicker" :title="pickerSelectedItem ? pickerSelectedItem.name : 'Select Document'"
      :wide="!!pickerSelectedItem">
      <!-- Step 1: List -->
      <div v-if="!pickerSelectedItem" class="flex flex-col gap-1 max-h-64 overflow-y-auto">
        <div v-if="projectDocs.length === 0" class="py-4 text-center text-sm text-text-muted">
          No documents in this project
        </div>
        <button v-for="doc in projectDocs" :key="doc.id" @click="loadDocContent(doc)"
          class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-surface-hover transition-colors text-left cursor-pointer w-full">
          <svg aria-hidden="true" class="h-4 w-4 shrink-0 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75">
            <path stroke-linecap="round" stroke-linejoin="round"
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span class="text-sm text-text-primary truncate">{{ doc.name }}</span>
        </button>
      </div>
      <!-- Step 2: Content viewer with TOC sidebar -->
      <div v-else class="flex flex-col gap-2 h-full min-h-0">
        <div class="flex items-center gap-2 shrink-0">
          <button aria-label="Clear selection" @click="pickerSelectedItem = null" class="p-1 rounded text-text-muted hover:text-text-secondary hover:bg-surface-hover cursor-pointer transition-colors">
            <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div class="flex-1 relative">
            <input aria-label="Search documents" v-model="pickerSearch" type="text" placeholder="Search in content..."
              class="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-surface-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
              @keydown.enter.prevent="navigateSearchResult" />
            <span v-if="pickerSearch.trim() && pickerSearchCount > 0"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-text-muted">
              {{ Math.min(pickerSearchIndex, pickerSearchCount) }}/{{ pickerSearchCount }}
            </span>
          </div>
        </div>
        <p class="text-[10px] text-text-muted shrink-0">Select a fragment of text, or click "Add" for the whole document.</p>
        <div class="flex gap-4 flex-1 min-h-0">
          <!-- Content -->
          <div ref="fragmentContentRef" @mouseup="captureExcerpt" @keyup="captureExcerpt"
            class="flex-1 min-w-0 overflow-y-auto border border-border rounded-lg p-5 text-sm text-text-primary picker-content select-text cursor-text"
            v-html="pickerHighlightedContent"></div>
          <!-- TOC sidebar -->
          <div v-if="pickerHeadings.length > 0" class="w-32 shrink-0 overflow-y-auto border-l border-border pl-4">
            <p class="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-3">Contents</p>
            <div class="flex flex-col gap-1">
              <button v-for="(h, i) in pickerHeadings" :key="i" @click="scrollToHeading(h)"
                class="text-left text-xs px-2 py-1.5 rounded text-text-secondary hover:text-accent hover:bg-accent-subtle transition-colors cursor-pointer"
                :class="{ 'pl-4': h.tag === 'h2', 'pl-6': h.tag === 'h3', 'pl-8': h.tag === 'h4' }"
                :title="h.text">
                <span class="line-clamp-2">{{ h.text }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <template v-if="pickerSelectedItem" #footer>
        <Button variant="secondary" size="small" @click="showDocPicker = false; pickerSelectedItem = null">Cancel</Button>
        <Button size="small" @click="confirmFragment('docRef')">Insert file</Button>
        <Button size="small" :disabled="!excerpt" @click="confirmFragment('docRef', true)">Insert excerpt</Button>
      </template>
    </Modal>

    <!-- Resource Picker Modal -->
    <Modal class="tool-overlay reference-picker" v-model="showResourcePicker" :title="pickerSelectedItem ? pickerSelectedItem.name : 'Select Resource'"
      :wide="!!pickerSelectedItem">
      <!-- Step 1: List -->
      <div v-if="!pickerSelectedItem" class="flex flex-col gap-1 max-h-64 overflow-y-auto">
        <div v-if="projectResources.length === 0" class="py-4 text-center text-sm text-text-muted">
          No resources in this project
        </div>
        <button v-for="res in projectResources" :key="res.id" @click="loadResourceContent(res)"
          class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-surface-hover transition-colors text-left cursor-pointer w-full">
          <svg aria-hidden="true" class="h-4 w-4 shrink-0 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75">
            <path stroke-linecap="round" stroke-linejoin="round"
              d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          <div class="min-w-0 flex-1">
            <p class="text-sm text-text-primary truncate">{{ res.title || res.name }}</p>
            <p v-if="res.mimeType" class="text-xs text-text-muted">{{ res.mimeType }}</p>
          </div>
        </button>
      </div>
      <!-- Step 2: Content viewer with TOC sidebar -->
      <div v-else class="flex flex-col gap-2 h-full min-h-0">
        <div class="flex items-center gap-2 shrink-0">
          <button aria-label="Clear selection" @click="pickerSelectedItem = null" class="p-1 rounded text-text-muted hover:text-text-secondary hover:bg-surface-hover cursor-pointer transition-colors">
            <svg aria-hidden="true" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div class="flex-1 relative">
            <input aria-label="Search resources" v-model="pickerSearch" type="text" placeholder="Search in content..."
              class="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-surface-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
              @keydown.enter.prevent="navigateSearchResult" />
            <span v-if="pickerSearch.trim() && pickerSearchCount > 0"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-text-muted">
              {{ Math.min(pickerSearchIndex, pickerSearchCount) }}/{{ pickerSearchCount }}
            </span>
          </div>
        </div>
        <p class="text-[10px] text-text-muted shrink-0">Select a fragment of text, or click "Add" for the whole document.</p>
        <div class="flex gap-4 flex-1 min-h-0">
          <!-- Content -->
          <div ref="fragmentContentRef" @mouseup="captureExcerpt" @keyup="captureExcerpt"
            class="flex-1 min-w-0 overflow-y-auto border border-border rounded-lg p-5 text-sm text-text-primary picker-content select-text cursor-text"
            v-html="pickerHighlightedContent"></div>
          <!-- TOC sidebar -->
          <div v-if="pickerHeadings.length > 0" class="w-32 shrink-0 overflow-y-auto border-l border-border pl-4">
            <p class="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-3">Contents</p>
            <div class="flex flex-col gap-1">
              <button v-for="(h, i) in pickerHeadings" :key="i" @click="scrollToHeading(h)"
                class="text-left text-xs px-2 py-1.5 rounded text-text-secondary hover:text-accent hover:bg-accent-subtle transition-colors cursor-pointer"
                :class="{ 'pl-4': h.tag === 'h2', 'pl-6': h.tag === 'h3', 'pl-8': h.tag === 'h4' }"
                :title="h.text">
                <span class="line-clamp-2">{{ h.text }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <template v-if="pickerSelectedItem" #footer>
        <Button variant="secondary" size="small" @click="showResourcePicker = false; pickerSelectedItem = null">Cancel</Button>
        <Button size="small" @click="confirmFragment('resourceRef')">Insert file</Button>
        <Button size="small" :disabled="!excerpt" @click="confirmFragment('resourceRef', true)">Insert excerpt</Button>
      </template>
    </Modal>

    <!-- Image Modal -->
    <Modal v-model="showImageModal" title="Add Image">
      <div class="flex flex-col gap-3">
        <!-- Tabs -->
        <div class="flex gap-1 border-b border-border">
          <button v-for="tab in imageTabs" :key="tab.id" @click="imageTab = tab.id"
            class="px-3 py-2 text-xs font-medium transition-colors cursor-pointer"
            :class="imageTab === tab.id
              ? 'text-accent border-b-2 border-accent'
              : 'text-text-muted hover:text-text-secondary'">
            {{ tab.label }}
          </button>
        </div>

        <!-- URL tab -->
        <div v-if="imageTab === 'url'">
          <input aria-label="Image URL" v-model="imageUrl" type="text" placeholder="https://example.com/image.png"
            class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent transition-colors"
            @keydown.enter="confirmImage" />
        </div>

        <!-- File tab -->
        <div v-if="imageTab === 'file'">
          <label
            class="flex flex-col items-center justify-center w-full py-6 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-accent hover:bg-accent-subtle/30 transition-colors">
            <svg aria-hidden="true" class="h-8 w-8 text-text-muted mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            <span class="text-sm text-text-muted">Click to select an image</span>
            <input type="file" accept="image/*" class="hidden" @change="handleFileSelect" />
          </label>
        </div>

        <!-- Project resources tab -->
        <div v-if="imageTab === 'project'" class="max-h-48 overflow-y-auto flex flex-col gap-1">
          <div v-if="imageResources.length === 0" class="py-4 text-center text-sm text-text-muted">
            No images in this project
          </div>
          <button v-for="res in imageResources" :key="res.id" @click="selectImageResource(res)"
            class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-surface-hover transition-colors text-left cursor-pointer w-full">
            <img :src="getResourceViewUrl(res.id)" alt="" class="w-10 h-10 object-cover rounded border border-border" />
            <span class="text-sm text-text-primary truncate">{{ res.title || res.name }}</span>
          </button>
        </div>

        <!-- Preview -->
        <div v-if="imageUrl" class="rounded-lg border border-border overflow-hidden bg-surface-base">
          <img :src="imageUrl" alt="Preview" class="max-h-40 mx-auto object-contain"
            @error="imagePreviewError = true" @load="imagePreviewError = false" />
          <p v-if="imagePreviewError" class="text-xs text-red-500 text-center py-2">Could not load image</p>
        </div>
      </div>
      <template #footer>
        <Button variant="secondary" size="small" @click="showImageModal = false">Cancel</Button>
        <Button size="small" @click="confirmImage" :disabled="!imageUrl.trim()">Add</Button>
      </template>
    </Modal>
    <!-- Infographic Config Modal -->
    <Modal v-model="showInfographicModal" :title="infographicModalTitle" :wide="true">
      <div class="flex flex-col gap-4">

        <!-- StatCard config -->
        <template v-if="infographicType === 'statCard'">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label :for="`${formId}-stat-metric`" class="text-xs font-medium text-text-secondary mb-1 block">Data Source</label>
              <select :id="`${formId}-stat-metric`" v-model="infographicConfig.statMetric"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent">
                <option value="resourceCount">Resource Count</option>
                <option value="docCount">Document Count</option>
                <option v-if="featureStore.isEnabled('relationships')" value="entityCount">Entity Count</option>
                <option v-if="featureStore.isEnabled('bibliography')" value="bibliographyCount">Bibliography Count</option>
                <option value="noteCount">Note Count</option>
                <option v-if="featureStore.isEnabled('datasets')" value="datasetCount">Dataset Count</option>
                <option value="custom">Custom Value</option>
              </select>
            </div>
            <div>
              <label :for="`${formId}-label`" class="text-xs font-medium text-text-secondary mb-1 block">Label</label>
              <input :id="`${formId}-label`" v-model="infographicConfig.label" type="text" placeholder="e.g. Resources"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
            </div>
          </div>
          <div v-if="infographicConfig.statMetric === 'custom'" class="grid grid-cols-2 gap-3">
            <div>
              <label :for="`${formId}-custom-value`" class="text-xs font-medium text-text-secondary mb-1 block">Value</label>
              <input :id="`${formId}-custom-value`" v-model="infographicConfig.customValue" type="text" placeholder="42"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
            </div>
            <div>
              <label :for="`${formId}-icon`" class="text-xs font-medium text-text-secondary mb-1 block">Icon (emoji)</label>
              <input :id="`${formId}-icon`" v-model="infographicConfig.icon" type="text" placeholder="📄"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
            </div>
          </div>
        </template>

        <!-- Chart config -->
        <template v-if="infographicType === 'chart'">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label :for="`${formId}-chart-source`" class="text-xs font-medium text-text-secondary mb-1 block">Data Source</label>
              <select :id="`${formId}-chart-source`" v-model="infographicConfig.chartSource"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent">
                <option v-if="featureStore.isEnabled('bibliography')" value="bibliographyByYear">Bibliography by Year</option>
                <option v-if="featureStore.isEnabled('bibliography')" value="bibliographyByType">Bibliography by Type</option>
                <option value="topKeywords">Top Keywords</option>
                <option v-if="featureStore.isEnabled('relationships')" value="topEntities">Top Entities</option>
                <option v-if="featureStore.isEnabled('bibliography')" value="topAuthors">Top Authors</option>
              </select>
            </div>
            <div>
              <label :for="`${formId}-chart-type`" class="text-xs font-medium text-text-secondary mb-1 block">Chart Type</label>
              <select :id="`${formId}-chart-type`" v-model="infographicConfig.chartType"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent">
                <option value="bar">Bar</option>
                <option value="line">Line</option>
                <option value="pie">Pie</option>
                <option value="doughnut">Doughnut</option>
              </select>
            </div>
          </div>
          <div>
            <label :for="`${formId}-title`" class="text-xs font-medium text-text-secondary mb-1 block">Title</label>
            <input :id="`${formId}-title`" v-model="infographicConfig.title" type="text" placeholder="Chart title"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
          </div>
        </template>

        <!-- List config -->
        <template v-if="infographicType === 'list'">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label :for="`${formId}-list-source`" class="text-xs font-medium text-text-secondary mb-1 block">Data Source</label>
              <select :id="`${formId}-list-source`" v-model="infographicConfig.listSource"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent">
                <option value="topKeywords">Top Keywords</option>
                <option v-if="featureStore.isEnabled('relationships')" value="topEntities">Top Entities</option>
                <option v-if="featureStore.isEnabled('bibliography')" value="topAuthors">Top Authors</option>
              </select>
            </div>
            <div>
              <label :for="`${formId}-max-items`" class="text-xs font-medium text-text-secondary mb-1 block">Max Items</label>
              <input :id="`${formId}-max-items`" v-model.number="infographicConfig.maxItems" type="number" min="3" max="20"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
            </div>
          </div>
          <div class="flex items-center gap-2">
            <input v-model="infographicConfig.showBars" type="checkbox" id="showBars" class="accent-accent" />
            <label for="showBars" class="text-xs text-text-secondary">Show progress bars</label>
          </div>
          <div>
            <label :for="`${formId}-title-2`" class="text-xs font-medium text-text-secondary mb-1 block">Title</label>
            <input :id="`${formId}-title-2`" v-model="infographicConfig.title" type="text" placeholder="List title"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
          </div>
        </template>

        <!-- WordCloud config -->
        <template v-if="infographicType === 'wordCloud'">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label :for="`${formId}-word-source`" class="text-xs font-medium text-text-secondary mb-1 block">Data Source</label>
              <select :id="`${formId}-word-source`" v-model="infographicConfig.wordSource"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent">
                <option value="topKeywords">Keywords</option>
                <option value="topEntities">Entities</option>
              </select>
            </div>
            <div>
              <label :for="`${formId}-color-scheme`" class="text-xs font-medium text-text-secondary mb-1 block">Color Scheme</label>
              <select :id="`${formId}-color-scheme`" v-model="infographicConfig.colorScheme"
                class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent">
                <option value="default">Default</option>
                <option value="warm">Warm</option>
                <option value="cool">Cool</option>
                <option value="mono">Mono</option>
              </select>
            </div>
          </div>
        </template>

        <!-- Timeline config -->
        <template v-if="infographicType === 'timeline'">
          <div>
            <label :for="`${formId}-timeline-source`" class="text-xs font-medium text-text-secondary mb-1 block">Data Source</label>
            <select :id="`${formId}-timeline-source`" v-model="infographicConfig.timelineSource"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent">
              <option value="timelineEvents">Project Timelines</option>
              <option value="bibliographyByYear">Bibliography by Year</option>
            </select>
          </div>
          <div>
            <label :for="`${formId}-title-3`" class="text-xs font-medium text-text-secondary mb-1 block">Title</label>
            <input :id="`${formId}-title-3`" v-model="infographicConfig.title" type="text" placeholder="Timeline title"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
          </div>
        </template>

        <!-- EntityGraph config -->
        <template v-if="infographicType === 'entityGraph'">
          <div>
            <label :for="`${formId}-title-4`" class="text-xs font-medium text-text-secondary mb-1 block">Title</label>
            <input :id="`${formId}-title-4`" v-model="infographicConfig.title" type="text" placeholder="Entity Graph"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
          </div>
          <p class="text-xs text-text-muted">
            Shows a co-occurrence graph of entities found across your project's resources.
          </p>
        </template>

        <!-- RelationshipGraph config -->
        <template v-if="infographicType === 'relationshipGraph'">
          <div>
            <label :for="`${formId}-title-5`" class="text-xs font-medium text-text-secondary mb-1 block">Title</label>
            <input :id="`${formId}-title-5`" v-model="infographicConfig.title" type="text" placeholder="Relationship Graph"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
          </div>
          <p class="text-xs text-text-muted">
            Shows entity relationships extracted from your project's resources. Data loads from the graph when the node is created.
          </p>
        </template>

        <!-- QuoteCard config -->
        <template v-if="infographicType === 'quoteCard'">
          <div>
            <label :for="`${formId}-quote-source`" class="text-xs font-medium text-text-secondary mb-1 block">Source</label>
            <select :id="`${formId}-quote-source`" v-model="infographicConfig.quoteSource"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent">
              <option value="keyPoints">Key Point from Resources</option>
              <option value="custom">Custom Text</option>
            </select>
          </div>
          <div v-if="infographicConfig.quoteSource === 'keyPoints' && projectStats?.keyPoints?.length">
            <div class="text-xs font-medium text-text-secondary mb-1 block">Select Key Point</div>
            <div class="max-h-40 overflow-y-auto space-y-1">
              <button v-for="(kp, i) in projectStats.keyPoints" :key="i"
                @click="infographicConfig.selectedKeyPoint = i"
                class="w-full text-left px-2.5 py-2 rounded-md text-xs transition-colors cursor-pointer"
                :class="infographicConfig.selectedKeyPoint === i ? 'bg-accent-subtle text-accent' : 'hover:bg-surface-hover text-text-primary'">
                <span class="line-clamp-2">{{ kp.text }}</span>
                <span class="text-[10px] text-text-muted block mt-0.5">— {{ kp.source }}</span>
              </button>
            </div>
          </div>
          <div v-if="infographicConfig.quoteSource === 'custom'">
            <label :for="`${formId}-custom-text`" class="text-xs font-medium text-text-secondary mb-1 block">Quote Text</label>
            <textarea :id="`${formId}-custom-text`" v-model="infographicConfig.customText" rows="3"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent resize-none"
              placeholder="Enter your quote..." />
            <label :for="`${formId}-custom-source`" class="text-xs font-medium text-text-secondary mb-1 block mt-2">Attribution</label>
            <input :id="`${formId}-custom-source`" v-model="infographicConfig.customSource" type="text" placeholder="Source name"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface-base text-sm text-text-primary focus:outline-none focus:border-accent" />
          </div>
        </template>

        <!-- Loading / stats status -->
        <div v-if="loadingStats" class="flex items-center gap-2 text-xs text-text-muted">
          <svg aria-hidden="true" class="animate-spin h-3 w-3" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
          </svg>
          Loading project data...
        </div>
      </div>
      <template #footer>
        <Button variant="secondary" size="small" @click="showInfographicModal = false">Cancel</Button>
        <Button size="small" @click="confirmInfographic" :disabled="loadingStats">Add</Button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { usePane } from '../composables/useWorkbench';
import { useId, ref, onMounted, computed, watch, type CSSProperties } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useCanvas } from '../services/canvas/useCanvas';
import { useThread } from '../services/threads/useThread';
import { useDocument } from '../services/documents/useDocument';
import { useDocumentProjectList } from '../services/documents/useDocumentProjectList';
import { useResourceList } from '../services/resources/useResourceList';
import { useResource } from '../services/resources/useResource';
import { useProjectStore } from '../store/projectStore';
import { useFeatureStore } from '../store/featureStore';
import CanvasEditor from '../components/canvas/CanvasEditor.vue';
import CanvasToolbar from '../components/canvas/CanvasToolbar.vue';
import Breadcrumb from '../components/ui/Breadcrumb.vue';
import Button from '../components/ui/Button.vue';
import ConfirmModal from '../components/ui/ConfirmModal.vue';
import Modal from '../components/ui/Modal/Modal.vue';
import type { CanvasData, CanvasNodeData, CanvasRecord } from '../types/canvas';
import DatasetChartConfigModal from '../components/editor/DatasetChartConfigModal.vue';
import TimelinePickerModal from '../components/canvas/TimelinePickerModal.vue';
import EntityPickerModal from '../components/canvas/EntityPickerModal.vue';
import { useAutoSave } from '../composables/useAutoSave';
import apiClient from '../services/api';
import { getApiBaseUrl } from '../services/apiBase';

const formId = useId();

const pane=usePane();
const route = useRoute();
const router = useRouter();
const projectStore = useProjectStore();
const featureStore = useFeatureStore();
const { loadCanvas, saveCanvas, createCanvas, removeCanvas } = useCanvas();
const { loadThread } = useThread();
const { loadDocument } = useDocument();
const { loadDocumentsByProject } = useDocumentProjectList();
const { loadResourcesByProject } = useResourceList();
const { loadResource } = useResource();

const canvasEditorRef = ref(null);
const canvasData = ref<Partial<CanvasRecord> & { name: string; canvasData: CanvasData | null; threadId?: number | null; projectId?: number | null }>({
  name: '',
  canvasData: { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } },
});
const currentProjectId = computed(() => canvasData.value.project?.id || canvasData.value.projectId || projectStore.currentProject?.id);
const thread = ref(null);
const isSaving = ref(false);
const savedSuccessfully = ref(false);
const showRemoveModal = ref(false);
const pendingTool = ref<{ type: string; data: CanvasNodeData } | null>(null);

// Infographic state
const showInfographicModal = ref(false);
const infographicType = ref('');
const loadingStats = ref(false);
type ProjectCount = 'resourceCount' | 'docCount' | 'entityCount' | 'bibliographyCount' | 'noteCount' | 'datasetCount';
type ProjectRanking = 'topKeywords' | 'topEntities' | 'topAuthors';
type RankedItem = { name?: string; word?: string; count: number };
type ProjectStats = Partial<Record<ProjectCount, number> & Record<ProjectRanking, RankedItem[]>> & {
  keyPoints?: { text: string; source: string }[];
};

const projectStats = ref<ProjectStats | null>(null);
interface InfographicConfig {
  statMetric?: ProjectCount | 'custom';
  label?: string;
  customValue?: string;
  icon?: string;
  chartSource?: string;
  chartType?: string;
  title?: string;
  listSource?: ProjectRanking;
  maxItems?: number;
  showBars?: boolean;
  wordSource?: ProjectRanking;
  colorScheme?: string;
  timelineSource?: string;
  quoteSource?: string;
  selectedKeyPoint?: number;
  customText?: string;
  customSource?: string;
}

const infographicConfig = ref<InfographicConfig>({});

const infographicModalTitle = computed(() => {
  const titles: Record<string, string> = {
    statCard: 'Add Stat Card',
    chart: 'Add Chart',
    list: 'Add List',
    wordCloud: 'Add Word Cloud',
    timeline: 'Add Timeline',
    entityGraph: 'Add Entity Graph',
    relationshipGraph: 'Add Relationship Graph',
    quoteCard: 'Add Quote Card',
  };
  return titles[infographicType.value] || 'Add Infographic';
});

const fetchProjectStats = async () => {
  const projectId = currentProjectId.value;
  if (!projectId || projectStats.value) return;
  loadingStats.value = true;
  try {
    const { data } = await apiClient.get<ProjectStats>(`/projects/${projectId}/stats`);
    projectStats.value = data;
  } catch (e) {
    console.error('Failed to load project stats:', e);
    projectStats.value = {};
  } finally {
    loadingStats.value = false;
  }
};

const openInfographicModal = async (type: string) => {
  if (type === 'chart') {
    showChartPicker.value = true;
    return;
  }
  if (type === 'timeline') {
    showTimelinePicker.value = true;
    return;
  }
  if (type === 'entityGraph') {
    showEntityPicker.value = true;
    return;
  }
  infographicType.value = type;
  infographicConfig.value = {
    statMetric: 'resourceCount',
    label: '',
    customValue: '',
    icon: '',
    chartSource: 'topKeywords',
    chartType: 'bar',
    title: '',
    listSource: 'topKeywords',
    maxItems: 10,
    showBars: true,
    wordSource: 'topKeywords',
    colorScheme: 'default',
    timelineSource: 'timelineEvents',
    quoteSource: 'keyPoints',
    selectedKeyPoint: 0,
    customText: '',
    customSource: '',
  };
  showInfographicModal.value = true;
  await fetchProjectStats();
};

const buildNodeData = (type: string): CanvasNodeData => {
  const stats = projectStats.value || {};
  const cfg = infographicConfig.value;

  const buildStatCard = (): CanvasNodeData => {
    if (cfg.statMetric === 'custom') {
      return { value: cfg.customValue, label: cfg.label || 'Value', icon: cfg.icon };
    }
    const metricLabels: Record<string, string> = {
      resourceCount: 'Resources', docCount: 'Documents', entityCount: 'Entities',
      bibliographyCount: 'Bibliography', noteCount: 'Notes', datasetCount: 'Datasets',
    };
    return {
      value: Number(stats[cfg.statMetric]) || 0,
      label: cfg.label || metricLabels[cfg.statMetric] || cfg.statMetric,
    };
  };

  const buildList = (): CanvasNodeData => {
    const sourceData = stats[cfg.listSource] || [];
    const items = sourceData.slice(0, cfg.maxItems).map(d => ({
      label: d.word || d.name,
      value: d.count,
    }));
    return {
      title: cfg.title || cfg.listSource.replace('top', 'Top '),
      items,
      showBars: cfg.showBars,
      maxItems: cfg.maxItems,
    };
  };

  const buildWordCloud = (): CanvasNodeData => {
    const sourceData = stats[cfg.wordSource] || [];
    const words = sourceData.map(d => ({
      text: d.word || d.name,
      weight: d.count || 1,
    }));
    return {
      words,
      colorScheme: cfg.colorScheme,
      title: cfg.title,
    };
  };

  switch (type) {
    case 'statCard':
      return buildStatCard();
    case 'list':
      return buildList();
    case 'wordCloud':
      return buildWordCloud();
    default:
      return {};
  }
};

const confirmInfographic = () => {
  const data = buildNodeData(infographicType.value);
  if (canvasEditorRef.value) {
    canvasEditorRef.value.addNode(infographicType.value, data);
  }
  showInfographicModal.value = false;
};

// Chart picker
const showChartPicker = ref(false);

const handleChartInsert = (config: { chartId: number; chartName: string; datasetId: number; datasetName: string }) => {
  if (canvasEditorRef.value) {
    canvasEditorRef.value.addNode('chart', {
      chartId: config.chartId,
      chartName: config.chartName,
      datasetId: config.datasetId,
      datasetName: config.datasetName,
    });
  }
};

// Entity picker
const showEntityPicker = ref(false);

const handleEntityInsert = (config: { entityId: number; entityName: string; entityType: string }) => {
  if (canvasEditorRef.value) {
    canvasEditorRef.value.addNode('entityGraph', {
      entityId: config.entityId,
      entityName: config.entityName,
      entityType: config.entityType,
      projectId: currentProjectId.value,
    });
  }
};

// Timeline picker
const showTimelinePicker = ref(false);

const handleTimelineInsert = (config: { timelineId: number; timelineName: string; filterMode: string; epochId?: string; dateFrom?: string; dateTo?: string }) => {
  if (canvasEditorRef.value) {
    canvasEditorRef.value.addNode('timeline', {
      timelineId: config.timelineId,
      timelineName: config.timelineName,
      filterMode: config.filterMode,
      epochId: config.epochId,
      dateFrom: config.dateFrom,
      dateTo: config.dateTo,
    });
  }
};

// Picker state
const showDocPicker = ref(false);
const showResourcePicker = ref(false);
const showImageModal = ref(false);
const imageUrl = ref('');
const imagePreviewError = ref(false);
const imageTab = ref<'url' | 'file' | 'project'>('url');
interface PickerDocument { id: number; name: string }
interface PickerResource extends PickerDocument { title?: string; mimeType?: string; originalName?: string }

const imageResources = ref<PickerResource[]>([]);
const editingImageNodeId = ref<string | null>(null);

const projectDocs = ref<PickerDocument[]>([]);
const projectResources = ref<PickerResource[]>([]);
const pickerSelectedItem = ref<{ id: number; name: string; htmlContent: string; type: 'doc' | 'resource' } | null>(null);
const fragmentContentRef = ref<HTMLElement | null>(null);
const pickerSearch = ref('');
const pickerSearchIndex = ref(0);

const pickerSearchCount = computed(() => {
  if (!fragmentContentRef.value || !pickerSearch.value.trim()) return 0;
  return fragmentContentRef.value.querySelectorAll('mark').length;
});

const navigateSearchResult = () => {
  if (!fragmentContentRef.value || !pickerSearch.value.trim()) return;
  const marks = fragmentContentRef.value.querySelectorAll('mark');
  if (marks.length === 0) return;

  // Clear previous active
  marks.forEach((m) => m.classList.remove('ring-2', 'ring-accent'));

  pickerSearchIndex.value = pickerSearchIndex.value % marks.length;
  const target = marks[pickerSearchIndex.value];
  target.classList.add('ring-2', 'ring-accent');
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  pickerSearchIndex.value++;
};

watch(pickerSearch, () => {
  pickerSearchIndex.value = 0;
});

const pickerHeadings = computed(() => {
  if (!pickerSelectedItem.value) return [];
  const tmp = document.createElement('div');
  tmp.innerHTML = pickerSelectedItem.value.htmlContent;
  const headings: { text: string; tag: string }[] = [];
  tmp.querySelectorAll('h1, h2, h3, h4').forEach((el) => {
    const text = el.textContent?.trim();
    if (text) headings.push({ text, tag: el.tagName.toLowerCase() });
  });
  return headings;
});

const pickerHighlightedContent = computed(() => {
  if (!pickerSelectedItem.value) return '';
  const html = pickerSelectedItem.value.htmlContent;
  if (!html) return '<p>No readable text available. Insert the complete file instead.</p>';
  if (!pickerSearch.value.trim()) return html;
  const term = pickerSearch.value.trim().replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  const regex = new RegExp(`(${term})`, 'gi');
  return html.replace(/>([^<>]*)</g, (_match: string, text: string) => {
    return '>' + text.replace(regex, '<mark class="bg-amber-200/60 rounded px-0.5">$1</mark>') + '<';
  });
});

const scrollToHeading = (heading: { text: string }) => {
  if (!fragmentContentRef.value) return;
  const els = fragmentContentRef.value.querySelectorAll('h1, h2, h3, h4');
  for (const el of els) {
    if (el.textContent?.trim() === heading.text) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    }
  }
};

const imageTabs = [
  { id: 'url' as const, label: 'URL' },
  { id: 'file' as const, label: 'Local file' },
  { id: 'project' as const, label: 'Project' },
];

const apiBaseUrl = getApiBaseUrl();
const getResourceViewUrl = (id: number) => `${apiBaseUrl}/resources/${id}/view`;

const isNewCanvas = computed(() => route.params.id === 'new');

const breadcrumbItems = computed(() => {
  const items = [];
  items.push({
    name: projectStore.currentProject?.name,
    path: `/project/${currentProjectId.value}`,
  });
  if (thread.value) {
    items.push({
      name: thread.value.name,
      path: `/thread/${thread.value.id}`,
    });
  }
  items.push({
    name: isNewCanvas.value ? 'New Canvas' : canvasData.value.name || 'Canvas',
  });
  return items;
});

const resolveThreadId = () => {
  const storedThread = canvasData.value.thread;
  return route.query.threadId || (typeof storedThread === 'object' ? storedThread?.id : storedThread);
};

onMounted(async () => {
  const id = route.params.id;

  if (!isNewCanvas.value) {
    canvasData.value = await loadCanvas(String(id));
  }

  const threadId = resolveThreadId();
  let projectId = route.query.projectId || currentProjectId.value;

  try {
    if (threadId) {
      thread.value = await loadThread(String(threadId));
      if (thread.value && thread.value.project) {
        projectId = thread.value.project.id || thread.value.project;
      }
    }
  } catch (error) {
    console.error('Error loading hierarchy data for breadcrumbs:', error);
  }

  if(pane) {
    canvasData.value.projectId = Number(projectId) || undefined;
    pane.describe({name:canvasData.value.name || 'Canvas',threadId:Number(threadId)||undefined,projectId:currentProjectId.value});
  }
  if (isNewCanvas.value) {
    canvasData.value = {
      name: '',
      canvasData: { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } },
      threadId: threadId ? Number(threadId) : null,
      projectId: projectId ? Number(projectId) : null,
    };
  }
});

let pendingCanvasData: CanvasData;

const autoSave = useAutoSave(async () => {
  try {
    if (isNewCanvas.value) {
      const created = await createCanvas(canvasData.value);
      canvasData.value.id = created.id;
      router.replace(`/canvas/${created.id}`);
    } else {
      await saveCanvas(canvasData.value.id, { canvasData: pendingCanvasData });
    }
    savedSuccessfully.value = true;
  } finally {
    isSaving.value = false;
    setTimeout(() => {
      savedSuccessfully.value = false;
    }, 3000);
  }
}, 1000);

const handleCanvasChange = (data: CanvasData) => {
  canvasData.value.canvasData = data;
  if (!canvasData.value.name) return;

  isSaving.value = true;
  savedSuccessfully.value = false;

  pendingCanvasData = data;
  autoSave.trigger();
};

const titleSave = useAutoSave(async()=>{
  const name=canvasData.value.name;
  await saveCanvas(canvasData.value.id,{name});
  pane?.describe({name,threadId:Number(resolveThreadId())||undefined,projectId:currentProjectId.value});
});
pane?.beforeClose(async()=>await autoSave.flush() && await titleSave.flush());
const handleNameChange = () => {
  if (!canvasData.value.name) return;
  if (isNewCanvas.value) {
    // Trigger creation now that we have a name
    handleCanvasChange(canvasData.value.canvasData || { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } });
    return;
  }
  titleSave.trigger();
  void titleSave.flush();
};

const onSelectTool = (tool: string, data: CanvasNodeData) => {
  pendingTool.value = { type: tool, data };
};

const handleAddNode = (type: string, data: CanvasNodeData) => {
  if (canvasEditorRef.value) {
    canvasEditorRef.value.addNode(type, data);
  }
};

const handleExport = () => {
  canvasEditorRef.value?.exportAsImage();
};

// Document picker
const openDocPicker = async () => {
  pickerSelectedItem.value = null;
  const projectId = currentProjectId.value;
  if (projectId) {
    try {
      projectDocs.value = await loadDocumentsByProject(String(projectId));
    } catch {
      projectDocs.value = [];
    }
  }
  showDocPicker.value = true;
};

const loadDocContent = async (doc: PickerDocument) => {
  pickerSearch.value = '';
  try {
    const full = await loadDocument(String(doc.id));
    pickerSelectedItem.value = {
      id: doc.id,
      name: doc.name,
      htmlContent: full.content || '',
      type: 'doc',
    };
  } catch {
    pickerSelectedItem.value = {
      id: doc.id,
      name: doc.name,
      htmlContent: '',
      type: 'doc',
    };
  }
};

const loadResourceContent = async (res: PickerResource) => {
  pickerSearch.value = '';
  try {
    const full = await loadResource(String(res.id));
    pickerSelectedItem.value = {
      id: res.id,
      name: res.title || res.name,
      htmlContent: full.content || '',
      type: 'resource',
    };
  } catch {
    pickerSelectedItem.value = {
      id: res.id,
      name: res.title || res.name,
      htmlContent: '',
      type: 'resource',
    };
  }
};

const excerpt = ref('');
const excerptPage = ref<number>();
watch([pickerSelectedItem, pickerSearch], () => {
  excerpt.value = '';
  excerptPage.value = undefined;
});
function captureExcerpt() {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  if (!fragmentContentRef.value?.contains(range.commonAncestorContainer) || !pickerSelectedItem.value?.htmlContent) return;
  excerpt.value = selection.toString().trim();
  const element = range.startContainer.nodeType === Node.ELEMENT_NODE
    ? range.startContainer as Element : range.startContainer.parentElement;
  const page = Number(element?.closest('[data-page]')?.getAttribute('data-page'));
  excerptPage.value = Number.isSafeInteger(page) && page > 0 ? page : undefined;
}

const confirmFragment = (nodeType: 'docRef' | 'resourceRef', useExcerpt = false) => {
  if (!pickerSelectedItem.value || (useExcerpt && !excerpt.value)) return;
  const selected = useExcerpt ? excerpt.value : '';
  const title = selected || pickerSelectedItem.value.name;

  const data: CanvasNodeData = {
    title,
    ...(nodeType === 'docRef'
      ? { docId: pickerSelectedItem.value.id }
      : { resourceId: pickerSelectedItem.value.id }),
    sourceName: pickerSelectedItem.value.name,
    ...(selected ? { excerpt: selected, sourcePage: excerptPage.value } : {}),
  };

  let style: CSSProperties | undefined;
  if (selected) {
    const len = selected.length;
    const width = Math.max(160, Math.min(320, len * 3 + 50));
    const lines = Math.ceil(len / (width / 7));
    const height = Math.max(50, lines * 18 + 40);
    style = { width: `${width}px`, height: `${height}px` };
  }

  if (canvasEditorRef.value) {
    canvasEditorRef.value.addNode(nodeType, data, style);
  }
  showDocPicker.value = false;
  showResourcePicker.value = false;
  pickerSelectedItem.value = null;
};

// Image modal
const openImageModal = async () => {
  editingImageNodeId.value = null;
  imageUrl.value = '';
  imagePreviewError.value = false;
  imageTab.value = 'url';
  // Load image resources from project
  const projectId = currentProjectId.value;
  if (projectId) {
    try {
      const all = await loadResourcesByProject(String(projectId));
      imageResources.value = all.filter((r: PickerResource) =>
        r.mimeType && r.mimeType.startsWith('image/')
      );
    } catch {
      imageResources.value = [];
    }
  }
  showImageModal.value = true;
};

const confirmImage = () => {
  if (!imageUrl.value.trim()) return;
  if (editingImageNodeId.value) {
    canvasEditorRef.value?.updateNodeData(editingImageNodeId.value, { src: imageUrl.value.trim() });
    editingImageNodeId.value = null;
  } else {
    handleAddNode('image', { src: imageUrl.value.trim(), alt: 'Image' });
  }
  imageUrl.value = '';
  showImageModal.value = false;
};

const handleEditImage = async (nodeId: string, currentSrc: string) => {
  editingImageNodeId.value = nodeId;
  imageUrl.value = currentSrc;
  imagePreviewError.value = false;
  imageTab.value = 'url';
  const projectId = currentProjectId.value;
  if (projectId) {
    try {
      const all = await loadResourcesByProject(String(projectId));
      imageResources.value = all.filter((r: PickerResource) =>
        r.mimeType && r.mimeType.startsWith('image/')
      );
    } catch {
      imageResources.value = [];
    }
  }
  showImageModal.value = true;
};

const handleFileSelect = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    imageUrl.value = reader.result as string;
  };
  reader.readAsDataURL(file);
};

const selectImageResource = (res: PickerResource) => {
  imageUrl.value = getResourceViewUrl(res.id);
};

// Resource picker
const openResourcePicker = async () => {
  pickerSelectedItem.value = null;
  const projectId = currentProjectId.value;
  if (projectId) {
    try {
      projectResources.value = await loadResourcesByProject(String(projectId));
    } catch {
      projectResources.value = [];
    }
  }
  showResourcePicker.value = true;
};


const removeCanvasConfirm = () => {
  showRemoveModal.value = true;
};

const handleRemoveConfirm = async () => {
  showRemoveModal.value = false;
  if (!canvasData.value.id) return;
  try {
    if(!await autoSave.flush() || !await titleSave.flush())return;
    await removeCanvas(canvasData.value.id);
    if(pane)return pane.removed();
    if (thread.value) {
      router.push(`/thread/${thread.value.id}`);
    } else {
      router.push(`/project/${currentProjectId.value}`);
    }
  } catch (error) {
    console.error('Failed to remove canvas:', error);
  }
};
</script>

<style>
.picker-content h1 {
  font-size: 1.5em;
  font-weight: 700;
  margin: 1em 0 0.5em;
  color: var(--color-text-primary);
  border-bottom: 1px solid var(--color-border-light);
  padding-bottom: 0.3em;
}
.picker-content h2 {
  font-size: 1.25em;
  font-weight: 600;
  margin: 0.8em 0 0.4em;
  color: var(--color-text-primary);
}
.picker-content h3 {
  font-size: 1.1em;
  font-weight: 600;
  margin: 0.7em 0 0.3em;
  color: var(--color-text-primary);
}
.picker-content h4 {
  font-size: 1em;
  font-weight: 600;
  margin: 0.6em 0 0.25em;
  color: var(--color-text-secondary);
}
.picker-content p {
  margin: 0.5em 0;
  line-height: 1.6;
}
.picker-content ul, .picker-content ol {
  margin: 0.5em 0;
  padding-left: 1.5em;
}
.picker-content ul { list-style-type: disc; }
.picker-content ol { list-style-type: decimal; }
.picker-content li {
  margin: 0.25em 0;
  line-height: 1.5;
}
.picker-content blockquote {
  border-left: 3px solid var(--color-accent, #6366f1);
  margin: 0.75em 0;
  padding: 0.5em 1em;
  color: var(--color-text-secondary);
  background: var(--color-surface-hover);
  border-radius: 0 0.375rem 0.375rem 0;
}
.picker-content pre {
  background: var(--color-surface-hover);
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  padding: 0.75em 1em;
  margin: 0.75em 0;
  overflow-x: auto;
  font-size: 0.85em;
}
.picker-content code {
  background: var(--color-surface-hover);
  border-radius: 0.25rem;
  padding: 0.15em 0.35em;
  font-size: 0.9em;
}
.picker-content pre code {
  background: none;
  padding: 0;
}
.picker-content table {
  width: 100%;
  border-collapse: collapse;
  margin: 0.75em 0;
  font-size: 0.9em;
}
.picker-content th, .picker-content td {
  border: 1px solid var(--color-border);
  padding: 0.4em 0.75em;
  text-align: left;
}
.picker-content th {
  background: var(--color-surface-hover);
  font-weight: 600;
}
.picker-content a {
  color: var(--color-accent, #6366f1);
  text-decoration: underline;
}
.picker-content img {
  max-width: 100%;
  border-radius: 0.375rem;
  margin: 0.5em 0;
}
.picker-content hr {
  border: none;
  border-top: 1px solid var(--color-border);
  margin: 1em 0;
}
.picker-content > *:first-child {
  margin-top: 0;
}
</style>
