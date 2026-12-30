<template>
    <div v-bind="$attrs" class="h-full flex flex-col overflow-hidden px-3 py-2">
        <div v-if="!pane" class="flex-shrink-0">
            <Breadcrumb :items="breadcrumbItems" />
        </div>

        <div v-if="isLoading" class="flex justify-center items-center flex-1">
            <p class="text-text-muted">Loading resource details...</p>
        </div>

        <div v-else-if="error" class="flex justify-center items-center flex-1">
            <p class="text-red-500">Error: {{ error }}</p>
            <button type="button" class="btn-secondary" @click="loadResourceDetails">Retry</button>
        </div>

        <div v-else-if="isPendingConfirmation" class="extraction-review flex-1 min-h-0 bg-surface-elevated">
            <section class="review-grid" :style="{ '--review-share': reviewShare + '%' }" :class="{ 'review-media': isAudioFile || isVideoFile }">
                <div class="flex flex-col min-w-0 min-h-0 overflow-hidden">
                    <header class="review-heading border-b border-border">
                        <IconType :mimeType="resource.mimeType" />
                        <h1 class="truncate flex-1" :title="resource.name">{{ resource.name }}</h1>
                        <input v-if="!isAudioFile && !isVideoFile" type="range" min="32" max="68" step="2"
                            class="w-16 accent-accent" aria-label="Original preview size" v-model.number="reviewShare" />
                        <OfflineToggle v-if="resource.id" type="resource" :id="resource.id" />
                    </header>
                    <ResourcePlayer v-if="isAudioFile || isVideoFile" :resource-id="resourceId" :video="isVideoFile"
                        class="max-h-[22vh]" :src="`${apiBaseUrl}/resources/${resourceId}/view`" />
                    <div v-else class="flex-1 min-h-0 overflow-auto">
                        <h3 class="sr-only">Original Document</h3>
                        <iframe v-if="isPreviewableHtmlFile" class="w-full h-full" :srcdoc="rawHtmlContent"
                            sandbox="allow-same-origin" title="HTML Preview"></iframe>
                        <PdfReader v-else-if="isPdfFile" :key="resourceId" :resource-id="resourceId"
                            :name="resource.originalName || 'PDF Preview'" :src="`${apiBaseUrl}/resources/${resourceId}/view`" review />
                        <div v-else class="p-3 text-text-muted">Preview not available for this file type</div>
                    </div>
                </div>
                <div class="flex flex-col min-w-0 min-h-0 border-l border-border">
                    <header class="review-heading border-b border-border">
                        <h3 class="flex-1 truncate">Extracted Content (Editable)</h3>
                        <Button @click="saveReview" :disabled="isSaving || isConfirming" variant="secondary">
                            {{ isSaving ? 'Saving...' : savedSuccessfully ? '✓ Saved' : 'Save Changes' }}
                        </Button>
                    </header>
                    <div class="flex items-center justify-between flex-wrap gap-1 px-3 py-1 bg-yellow-50 dark:bg-yellow-900/20">
                        <span class="text-sm text-yellow-800 dark:text-yellow-200">
                            <span class="sr-only">Resource pending confirmation. </span>Review extraction
                        </span>
                        <Button @click="confirmResourceExtraction" :disabled="isSaving || isConfirming" variant="primary">
                            {{ isConfirming ? 'Confirming...' : 'Confirm Extraction' }}
                        </Button>
                    </div>
                    <div class="flex-1 min-h-0 overflow-hidden" :inert="isSaving || isConfirming">
                        <EditorContent ref="editorContentRef" :content="resource.content" :is-saving="isSaving"
                            :saved-successfully="savedSuccessfully" context="resource"
                            :reading-points-controller="isAudioFile || isVideoFile ? readingPointsController : undefined"
                            @content-change="editReview" />
                    </div>
                </div>
            </section>
        </div>

        <!-- Normal View: with sidebar -->
        <div v-else class="resource-layout relative grid grid-cols-1 gap-3 flex-1 overflow-hidden min-h-0"
            :style="comparison ? {'--pdf-share': reviewShare+'%'} : {}"
            :class="[splitViewActive ? 'lg:grid-cols-2' : showSidebar ? 'md:grid-cols-4' : 'md:grid-cols-1', { 'drag-over': isDragOver, 'pdf-comparison': comparison }]"
            @dragover="onDragOver" @dragenter="onDragEnter" @dragleave="onDragLeave" @drop="onDrop">
            <div class="flex flex-col overflow-hidden min-h-0"
                :class="[splitViewActive ? 'lg:col-span-1' : showSidebar ? 'md:col-span-3' : 'md:col-span-1', { 'split-view-active': splitViewActive }]">
                <div v-if="!compactPdf" class="bg-surface-elevated px-1 pb-1 flex-shrink-0">
                    <div class="flex items-center mb-1">
                        <IconType :mimeType="resource.mimeType" />
                        <div class="flex items-center flex-grow min-w-0">
                            <input aria-label="Resource name" v-if="isEditingName" v-model="editResourceName" @input="handleResourceNameChange"
                                @keyup.enter="saveResourceName" @keyup.escape="cancelNameEdit" @blur="handleBlur"
                                type="text"
                                class="text-2xl font-bold bg-transparent border border-border rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent mr-3 flex-grow text-text-primary"
                                placeholder="Resource name..." ref="nameInput" />
                            <h1 v-else @dblclick="startNameEdit"
                                class="truncate text-base font-semibold mr-2 cursor-pointer hover:bg-surface-hover px-2 py-1 rounded text-text-primary"
                                title="Double-click to edit">{{ resource.name }}</h1>
                        </div>
                        <button v-if="isMarkdown && !isEditMode && displayMode==='extracted'" class="btn-secondary" :aria-pressed="showMarkdown" @click="toggleMarkdown">Source / Reader</button>
                        <TableImport v-if="featureStore.isEnabled('datasets') && resource.content?.toLowerCase().includes('<table') && !isEditMode"
                            :resource-id="Number(resourceId)" :project-id="resource.project?.id" :name="resource.title || resource.name || 'Resource tables'" :html="resource.content"/>
                        <IconButton v-if="!compactPdf" icon="sidebar" label="Resource properties" :active="inspectorOpen" @click="inspectorOpen=!inspectorOpen"/>
                        <Button @click="confirmRemoveResource" variant="secondary" size="small" title="Remove Resource">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none"
                                viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                                <path stroke-linecap="round" stroke-linejoin="round"
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </Button>
                    </div>
                    <!-- Toolbar (not shown for images or during extraction) -->
                    <Toolbar v-if="!isImageFile && !isExtracting" :has-summary="!!resource.summary"
                        :has-key-points="resource.keyPoints && resource.keyPoints.length > 0"
                        :has-keywords="resource.keywords && resource.keywords.length > 0" :display-mode="displayMode"
                        @download="downloadResource" @startEdit="startEdit" @saveEdit="saveEdit"
                        @cancelEdit="cancelEdit" @changeDisplayMode="handleDisplayMode"
                        :hasExtractedContent="hasExtractedContent" :hasTranslatedContent="hasTranslatedContent"
                        :hasWorkspace="!!workspaceDocument" :hide-workspace="isWorkspaceShownInSplit"
                        :hide-original="isAudioFile && !resource.transcriptSegments?.length"
                        :is-edit-mode="isEditMode" @ask="showChat = true" :extractedContent="resource.content"
                        :translatedContent="resource.translatedContent" :sourceLanguage="resource.language || ''"
                        :defaultLanguage="defaultLanguage" @summarize="handleSummarizeExecution" @translate="handleTranslate"
                        @extractEntities="handleExtractEntities" @createWorkspace="handleCreateWorkspace"
                        @keyPoints="handleKeyPointsExecution" @send-selection-to-workspace="handleToolbarSendSelection"
                        @keywords="handleKeywordsExecution" :hasEntities="resource.entities && resource.entities.length > 0"
                        :hasRelationships="resource.status === 'ready' || resource.status === 'confirmed'"
                        :isConfirmed="!isPendingConfirmation" />
                    <!-- Show extraction message when extracting -->
                    <div v-else-if="isExtracting && !isImageFile"
                        class="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg dark:bg-blue-900/20 dark:border-blue-800">
                        <div class="flex items-center">
                            <svg aria-hidden="true" class="animate-spin h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" xmlns="http://www.w3.org/2000/svg"
                                fill="none" viewBox="0 0 24 24">
                                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor"
                                    stroke-width="4"></circle>
                                <path class="opacity-75" fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z">
                                </path>
                            </svg>
                            <span class="text-sm font-medium text-text-secondary">Extracting content... Only original view is
                                available.</span>
                        </div>
                    </div>
                </div>

                <div class="bg-surface-elevated flex-1 min-h-0 flex flex-col overflow-hidden"
                    :class="(displayMode === 'raw' || displayMode === 'workspace' || isAudioFile) ? 'p-0' : 'px-5 py-4'">
                    <div v-if="isEditMode && editType !== 'overview'" class="w-full flex-1 overflow-y-auto">
                        <EditorContent ref="editorContentRef" :content="editContent" :is-saving="false"
                            :saved-successfully="savedSuccessfully" context="resource"
                            :reading-points-controller="readingPointsController"
                            @content-change="handleEditContentChange" />
                    </div>
                    <div v-else-if="isEditMode && editType === 'overview'"
                        class="w-full flex-1 overflow-y-auto space-y-6">
                        <!-- Summary Editor -->
                        <div class="bg-surface-elevated p-4 rounded shadow">
                            <h3 class="font-semibold mb-3 text-lg text-text-primary">Summary</h3>
                            <div class="max-h-[300px] overflow-y-auto border border-border rounded">
                                <EditorContent ref="editorContentRef" :content="editSummary" :is-saving="false"
                                    :saved-successfully="false" context="summary"
                                    @content-change="(content) => editSummary = content" />
                            </div>
                        </div>

                        <!-- Key Points Editor -->
                        <div class="bg-surface-elevated p-4 rounded shadow">
                            <div class="flex items-center justify-between mb-3">
                                <h3 class="font-semibold text-lg text-text-primary">Key Points</h3>
                                <Button size="small" @click="addKeyPoint">
                                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 mr-1" fill="none"
                                        viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                            d="M12 4v16m8-8H4" />
                                    </svg>
                                    Add
                                </Button>
                            </div>
                            <div class="space-y-2">
                                <div v-for="(kp, idx) in editKeyPoints" :key="idx" class="flex items-center gap-2">
                                    <button @click="moveKeyPointUp(idx)" :disabled="idx === 0"
                                        class="p-1 hover:bg-surface-hover rounded disabled:opacity-30 disabled:cursor-not-allowed"
                                        aria-label="Move key point up">
                                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" aria-hidden="true"
                                            viewBox="0 0 24 24" stroke="currentColor">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                                d="M5 15l7-7 7 7" />
                                        </svg>
                                    </button>
                                    <button aria-label="Move key point down" @click="moveKeyPointDown(idx)" :disabled="idx === editKeyPoints.length - 1"
                                        class="p-1 hover:bg-surface-hover rounded disabled:opacity-30 disabled:cursor-not-allowed">
                                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none"
                                            viewBox="0 0 24 24" stroke="currentColor">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                                d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                    <input :aria-label="`Key point ${idx + 1}`" v-model="editKeyPoints[idx]" type="text"
                                        class="flex-1 px-3 py-2 border border-border rounded focus:outline-none focus:ring-2 focus:ring-accent bg-surface text-text-primary"
                                        placeholder="Enter key point..." />
                                    <button aria-label="Remove key point" @click="removeKeyPoint(idx)"
                                        class="p-2 text-red-600 hover:bg-red-50 rounded">
                                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none"
                                            viewBox="0 0 24 24" stroke="currentColor">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                                d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>
                                <p v-if="editKeyPoints.length === 0" class="text-text-muted text-sm italic">No key points.
                                    Click "Add" to create one.</p>
                            </div>
                        </div>

                        <!-- Keywords Editor -->
                        <div class="bg-surface-elevated p-4 rounded shadow">
                            <h3 class="font-semibold mb-3 text-lg text-text-primary">Keywords</h3>
                            <div
                                class="flex flex-wrap gap-2 items-center p-2 border border-border rounded min-h-[50px]">
                                <!-- Existing keywords as editable chips -->
                                <div v-for="(kw, idx) in editKeywords" :key="idx"
                                    class="flex items-center gap-1 bg-accent-subtle text-accent-dark px-2 py-1 rounded-full text-sm group">
                                    <input :aria-label="`Keyword ${idx + 1}`" v-model="editKeywords[idx]" type="text"
                                        class="keyword-input bg-transparent border-none outline-none w-auto min-w-[60px] max-w-[200px] focus:bg-accent-subtle rounded px-1"
                                        :style="{ width: (editKeywords[idx].length * 8 + 20) + 'px' }"
                                        placeholder="keyword..." @keydown.enter="addKeyword"
                                        @keydown.backspace="handleKeywordBackspace(idx, $event)" />
                                    <button aria-label="Remove keyword" @click="removeKeyword(idx)"
                                        class="text-accent hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" fill="none"
                                            viewBox="0 0 24 24" stroke="currentColor">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                                d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>

                                <!-- Add new keyword button -->
                                <button @click="addKeyword"
                                    class="flex items-center gap-1 text-text-muted hover:text-accent px-2 py-1 rounded-full text-sm border border-dashed border-border hover:border-accent">
                                    <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" aria-hidden="true"
                                        viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                            d="M12 4v16m8-8H4" />
                                    </svg>
                                    Add
                                </button>
                            </div>
                            <p v-if="editKeywords.length === 0" class="text-text-muted text-sm italic mt-2">
                                No keywords. Click "Add" to create one.
                            </p>
                        </div>
                    </div>
                    <div v-else-if="displayMode === 'relationships'" class="flex-1 min-h-0">
                        <ResourceRelationships :resource-name="resource.name" :resource-id="Number(resourceId)" :project-id="resource.project?.id" />
                    </div>
                    <ResourceDocumentEditor v-else-if="displayMode === 'workspace' && workspaceDocument"
                        ref="workspaceEditor" v-model="workspaceDocument" variant="workspace"
                        @open-split="activateWorkspaceSplitView" />
                    <TimedTranscript ref="transcript" @corrected="onCorrected" v-else-if="displayMode==='raw' && (isAudioFile||isVideoFile) && resource.transcriptSegments?.length"
                        :key="resourceId" :resource-id="resourceId" :video="isVideoFile" :name="resource.originalName||resource.name||'Recording'"
                        :segments="resource.transcriptSegments" :target="sourceTime" @added="commentAdded" :src="`${apiBaseUrl}/resources/${resourceId}/view`"/>
                    <div v-else class="flex-1 min-h-0" :class="displayMode === 'raw' && !isAudioFile ? 'h-full' : 'overflow-y-auto'">
                        <!-- Audio: player on top + content below -->
                        <div v-if="isAudioFile" class="flex flex-col h-full">
                            <div class="flex-shrink-0 px-5 pt-4">
                                <ResourcePlayer :resource-id="resourceId"
                                    :src="`${apiBaseUrl}/resources/${resourceId}/view`" />
                            </div>
                            <div class="flex-1 overflow-y-auto px-5 py-4">
                                <HtmlContent v-if="displayMode === 'translated'" ref="translatedContent"
                                    :content="resource.translatedContent" :resource-id="String(resource.id)"
                                    :display-mode="displayMode" :reading-points-controller="readingPointsController"
                                    @send-selection-to-workspace="handleToolbarSendSelection"
                                    @send-selection-to-doc="handleSendToDoc" />
                                <ResourceOverview v-else-if="displayMode === 'overview'"
                                    :summary="resource.summary" :keyPoints="resource.keyPoints"
                                    :keywords="resource.keywords" />
                                <HtmlContent v-else-if="resource.id" ref="extractedContent"
                                    :content="resource.content" :resource-id="String(resource.id)"
                                    :display-mode="'extracted'" :has-workspace="!!workspaceDocument"
                                    :reading-points-controller="readingPointsController"
                                    @send-selection-to-workspace="handleToolbarSendSelection"
                                    @send-selection-to-doc="handleSendToDoc"
                                    @summarize-selection="handleSummarizeSelection" />
                            </div>
                        </div>
                        <!-- Other types: existing behavior -->
                        <div v-else-if="isMarkdown && showMarkdown && displayMode==='extracted'" class="grid grid-cols-1 lg:grid-cols-2 h-full min-h-0 divide-x divide-border overflow-auto">
                            <pre class="whitespace-pre-wrap break-words overflow-auto bg-surface p-6 text-sm leading-7" aria-label="Markdown source">{{markdownText}}</pre>
                            <HtmlContent ref="extractedContent" :content="resource.content" :resource-id="String(resource.id)" :display-mode="displayMode"
                                :has-workspace="!!workspaceDocument" :reading-points-controller="readingPointsController"
                                @send-selection-to-workspace="handleToolbarSendSelection" @send-selection-to-doc="handleSendToDoc" @summarize-selection="handleSummarizeSelection"/>
                        </div>
                        <HtmlContent v-else-if="!isImageFile && displayMode === 'extracted' && resource.id"
                            ref="extractedContent" :content="resource.content" :resource-id="String(resource.id)"
                            :display-mode="displayMode" :has-workspace="!!workspaceDocument"
                            :reading-points-controller="readingPointsController"
                            @send-selection-to-workspace="handleToolbarSendSelection"
                            @send-selection-to-doc="handleSendToDoc"
                            @summarize-selection="handleSummarizeSelection" />
                        <HtmlContent v-else-if="displayMode === 'translated'" ref="translatedContent"
                            :content="resource.translatedContent" :resource-id="String(resource.id)"
                            :display-mode="displayMode" :reading-points-controller="readingPointsController"
                            @send-selection-to-workspace="handleToolbarSendSelection"
                            @send-selection-to-doc="handleSendToDoc" />
                        <ResourceOverview v-else-if="displayMode === 'overview'"
                            :summary="resource.summary" :keyPoints="resource.keyPoints"
                            :keywords="resource.keywords" />
                        <ResourceMediaPreview v-else-if="displayMode === 'raw' || isImageFile"
                            :resourceId="resourceId" :mimeType="resource.mimeType"
                            :originalName="resource.originalName" :content="rawHtmlContent"
                            :page="sourcePage" :quote="sourceQuote" @added="commentAdded" :baseUrl="apiBaseUrl" :isHtml="isPreviewableHtmlFile && displayMode === 'raw'"
                            :isPdf="isPdfFile && displayMode === 'raw'" :isImage="isImageFile"
                            :isVideo="isVideoFile && displayMode === 'raw'"
                            :isAudio="false">
                            <template v-if="compactPdf" #actions>
                                <IconButton icon="sidebar" label="Resource properties" :active="inspectorOpen" @click="inspectorOpen=!inspectorOpen"/>
                                <Dropdown label="File options" menu-class-name="!w-56 !z-40 max-h-[65vh] overflow-y-auto">
                                    <template #trigger="{open}"><IconButton icon="more" label="File options" :active="open" aria-haspopup="menu" :aria-expanded="open"/></template>
                                    <DropdownItem v-if="hasExtractedContent" @click="handleDisplayMode('extracted')">Extracted text</DropdownItem>
                                    <DropdownItem v-if="workspaceDocument" @click="handleDisplayMode('workspace')">Open workspace</DropdownItem>
                                    <DropdownItem v-else @click="handleCreateWorkspace">Create workspace</DropdownItem>
                                    <DropdownItem v-if="resource.summary || resource.keyPoints?.length || resource.keywords?.length" @click="handleDisplayMode('overview')">Overview</DropdownItem>
                                    <DropdownItem v-if="featureStore.isEnabled('relationships')" @click="handleDisplayMode('relationships')">Relationships</DropdownItem>
                                    <hr class="border-border my-1"/>
                                    <DropdownItem @click="showChat = true">Ask Assistant</DropdownItem>
                                    <DropdownItem v-if="!resource.summary" @click="handleSummarizeExecution">Generate summary</DropdownItem>
                                    <DropdownItem v-if="!resource.keyPoints?.length" @click="handleKeyPointsExecution">Extract key points</DropdownItem>
                                    <DropdownItem v-if="!resource.keywords?.length" @click="handleKeywordsExecution">Generate keywords</DropdownItem>
                                    <DropdownItem v-if="!resource.entities?.length && featureStore.isEnabled('relationships')" @click="handleExtractEntities">Extract entities</DropdownItem>
                                    <DropdownItem v-if="hasTranslatedContent" @click="handleDisplayMode('translated')">Translation</DropdownItem>
                                    <DropdownItem v-else @click="handleTranslate">Translate…</DropdownItem>
                                    <hr class="border-border my-1"/>
                                    <DropdownItem @click="downloadResource">Download original</DropdownItem>
                                    <DropdownItem @click="confirmRemoveResource">Remove Resource</DropdownItem>
                                </Dropdown>
                            </template>
                        </ResourceMediaPreview>
                    </div>
                </div>
            </div>

            <section v-if="comparison" class="flex flex-col min-h-0 min-w-0 overflow-auto bg-surface-elevated">
                <header class="review-heading border-b border-border flex-wrap">
                    <select aria-label="Compare original with" v-model="comparison" class="workspace-filter">
                        <option v-if="hasTranslatedContent" value="translated">Translation</option>
                        <option v-if="hasExtractedContent" value="extracted">Extracted text</option>
                        <option v-if="resource.summary || resource.keyPoints?.length || resource.keywords?.length" value="overview">Overview</option>
                    </select>
                    <input type="range" class="w-16 accent-accent" min="32" max="68" aria-label="Original preview size" v-model.number="reviewShare" />
                    <IconButton class="ml-auto" icon="close" label="Close comparison" @click="comparison=null" />
                </header>
                <ResourceOverview v-if="comparison==='overview'" :links="sourceLinks" @locate="showSource" :summary="resource.summary" :keyPoints="resource.keyPoints" :keywords="resource.keywords"/>
                <div v-else class="flex-1 min-h-0 overflow-auto" @click="choosePassage">
                    <div v-if="isPdfFile" class="sticky top-0 z-10 bg-surface-elevated px-3 py-2 text-xs border-b border-border text-text-muted" role="status">
                        <button v-if="passage" class="text-accent" @click.stop="showSource(passage)">Show on page {{ passage.sourcePage }}</button>
                        <span v-else-if="unmatched">No unique page match. Original position retained.</span>
                        <span v-else-if="sourceLinks.size">Select a passage to locate it in the original.</span>
                        <span v-else>No verified page links.</span>
                    </div>
                    <HtmlContent :key="comparison" :content="comparison==='translated'?resource.translatedContent:resource.content"
                        :resource-id="String(resource.id)" :display-mode="comparison" :reading-points-controller="readingPointsController"
                        @send-selection-to-doc="handleSendToDoc" @send-selection-to-workspace="handleToolbarSendSelection"/>
                </div>
            </section>
            <ResourceDocumentEditor v-if="splitViewActive && splitDocument" ref="splitEditor"
                v-model="splitDocument" variant="split" class="split-document-panel" @close="closeSplitView" />

            <!-- Split View Resource Area -->
            <div v-if="splitViewActive && splitResource"
                class="lg:col-span-1 flex flex-col overflow-hidden min-h-0">
                <div class="bg-surface-elevated rounded-2xl border border-border flex-shrink-0">
                    <div class="flex items-center justify-between px-4 py-3 border-b border-border-light">
                        <div class="flex items-center gap-2 min-w-0 flex-1">
                            <IconType :mimeType="splitResource.mimeType" />
                            <span class="text-sm font-semibold text-text-primary truncate">{{ splitResource.name }}</span>
                        </div>
                        <div class="flex items-center gap-1 shrink-0 ml-2">
                            <router-link :to="`/resource/${splitResource.id}`"
                                class="p-1.5 rounded-lg text-text-muted hover:text-accent hover:bg-accent-subtle transition-colors"
                                title="Open resource">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                                    stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round"
                                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                            </router-link>
                            <button aria-label="Close split view" @click="closeSplitView"
                                class="p-1.5 rounded-lg text-text-muted hover:text-text-secondary hover:bg-surface-hover transition-colors cursor-pointer">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24"
                                    stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                <div class="overflow-y-auto flex-1 min-h-0 mt-3 bg-surface-elevated rounded-2xl border border-border p-4">
                    <div v-if="splitResource.content" class="prose max-w-none text-sm" v-html="splitResource.content"></div>
                    <div v-else class="flex items-center justify-center py-12 text-sm text-text-muted">
                        No extracted content available
                    </div>
                </div>
            </div>

            <div v-if="!splitViewActive && showSidebar" class="pane-inspector md:col-span-1 flex flex-col overflow-hidden min-h-0">
                <div class="flex items-center justify-between shrink-0 mb-2 px-1">
                    <Dropdown label="Inspector" menu-class-name="!left-0 !right-auto !z-40">
                        <template #trigger="{open}">
                            <div class="inline-flex items-center gap-2">
                                <span class="text-sm text-text-secondary">{{ inspectorLabels[viewSideBar] }}</span>
                                <button type="button" class="btn-secondary" :aria-expanded="open" aria-haspopup="menu">
                                    Choose resource panel <span aria-hidden="true">⌄</span>
                                </button>
                            </div>
                        </template>
                        <DropdownItem v-for="id in inspectorOptions" :key="id" @click="selectInspector(id)">
                            <span class="flex justify-between gap-2"><span>{{inspectorLabels[id]}}</span>
                            <span v-if="viewSideBar===id" class="text-accent">✓</span><span v-else-if="id==='entities' && hasPendingEntities">!</span></span>
                        </DropdownItem>
                    </Dropdown>
                    <IconButton icon="close" label="Close properties" @click="inspectorOpen=false" />
                </div>

                <div class="overflow-y-auto flex-1 min-h-0">
                    <Properties v-if="viewSideBar === 'properties'" :resource="resource"
                        @resource:updated="applyPropertyUpdate" />
                    <CommentSidebar ref="commentPanel" @source="showSource" v-else-if="viewSideBar === 'comments'" :resource-id="String(resource.id)"
                        @comment-clicked="findAndHighlightResourceComment"
                        @comment-deleted="removeResourceCommentMark" />
                    <div v-else-if="viewSideBar === 'index'" class="bg-surface-elevated rounded-2xl border border-border flex flex-col">
                        <div class="px-4 py-3 border-b border-border-light flex items-center justify-between">
                            <span class="text-sm font-semibold text-text-primary">Table of Contents</span>
                            <button @click="refreshTocFromChild" title="Refresh"
                                class="p-1 rounded text-text-muted hover:text-text-secondary hover:bg-surface-hover transition-colors cursor-pointer">
                                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24"
                                    stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round"
                                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                            </button>
                        </div>
                        <div v-if="tocEntries.length === 0" class="px-4 py-6 text-sm text-text-muted text-center">No headings found.</div>
                        <ul v-else class="py-2">
                            <li v-for="entry in tocEntries" :key="entry.key">
                                <a v-if="entry.kind === 'heading'" href="#"
                                    @click.prevent="scrollToHeadingFromSidebar(entry.heading!.id)"
                                    :style="{ paddingLeft: (entry.level - 1) * 12 + 16 + 'px' }"
                                    class="block py-1 text-sm text-accent hover:text-accent-dark hover:bg-surface-hover rounded transition-colors">{{ entry.label }}</a>
                                <button v-else type="button" @click="goToReadingPoint(entry.point!)"
                                    :style="{ paddingLeft: (entry.kind === 'reading' ? 0 : 12) + 16 + 'px' }"
                                    class="w-full text-left flex items-center gap-1.5 py-1 text-sm hover:bg-surface-hover rounded transition-colors cursor-pointer"
                                    :class="entry.kind === 'reading' ? 'text-text-primary' : 'text-text-secondary'">
                                    <span class="w-2 h-2 rounded-full flex-shrink-0"
                                        :class="entry.kind === 'reading' ? 'bg-[#8ab4f8]' : 'bg-[#49be8f]'"></span>
                                    <span class="truncate">{{ entry.label }}</span>
                                </button>
                            </li>
                        </ul>
                    </div>
                    <div v-else-if="viewSideBar === 'entities'">
                        <PendingEntitiesValidator v-if="hasPendingEntities" :resource-id="resourceId"
                            :display-mode="displayModeForEntities" :resource-language="resource.language"
                            :target-language="defaultLanguage" @entities:confirmed="handleEntitiesConfirmed"
                            @entity:highlight="handleEntityHighlight" />
                        <EntitiesList v-else :resource-id="resourceId" :entities="resource.entities || []"
                            :display-mode="displayModeForEntities" :resource-language="resource.language"
                            :target-language="defaultLanguage" @entity:removed="handleEntityRemoved"
                            @entity:merged="handleEntityMerged" @entity:highlight="handleEntityHighlight" />
                    </div>
                    <div v-else-if="viewSideBar === 'dates'" class="space-y-3">
                        <ButtonGroup>
                            <Button variant="secondary" size="small" :active="datesView === 'list'"
                                @click="datesView = 'list'">List</Button>
                            <Button v-if="featureStore.isEnabled('timelines')" variant="secondary" size="small" :active="datesView === 'timeline'"
                                @click="datesView = 'timeline'">Timeline</Button>
                            <Button variant="secondary" size="small" @click="refreshDates">Refresh</Button>
                        </ButtonGroup>
                        <div v-if="promotedDate" role="status" class="rounded-md p-3 bg-accent-subtle text-sm">
                            <p>Added “{{ promotedDate.title }}” to the timeline</p>
                            <router-link :to="'/timeline/' + promotedDate.id" class="text-accent underline">Open timeline</router-link>
                        </div>
                        <DatesList v-if="datesView === 'list'" :dates="resourceDates" :loading="datesLoading"
                            :resource-publication-date="resource.publicationDate"
                            @select="handleDateSelect" @remove="handleDateRemove"
                            @set-anchor="handleDatesAnchor" />
                        <DatesTimeline v-else :dates="resourceDates" :can-promote="!!resource?.project?.id && featureStore.isEnabled('timelines')"
                            @select="handleDateSelect" @promote="handleDatePromote" />
                    </div>
                </div>
            </div>
        </div>

        <!-- CreateDocumentModal removed: document creation from resource disabled -->

        <FloatingSearchBox :active-contents="activeContents" v-model="showSearch" />

        <ChatSidebar :show="showChat" :messages="chatMessages" :project-id="resource?.project?.id || projectStore.currentProject?.id" @close="showChat = false" @send="handleSendMessage" />

        <SendToDocModal :is-open="showSendToDocModal" :selected-text="sendToDocText"
            :project-id="resource?.project?.id || projectStore.currentProject?.id"
            @close="showSendToDocModal = false" @send-to-existing="handleSendToExistingDoc"
            @create-new-doc="handleCreateNewDocFromSelection" />

        <PromoteDateToTimelineModal v-model="showPromoteModal"
            :project-id="resource?.project?.id || null"
            :resource-id="Number(resourceId)"
            :date="promoteDate"
            @promoted="handlePromoted" />

        <Modal :model-value="!!pendingLeave" title="Save extraction changes?" :close-on-backdrop="!isSaving"
            @update:model-value="resolveLeave(false)" @closed="restoreReviewFocus">
            <p class="break-words">You have unsaved changes in {{ resource.name }}.</p>
            <p v-if="leaveFailed" role="alert">Could not save your edits. Stay here or retry.</p>
            <template #footer>
                <Button variant="secondary" :disabled="isSaving" @click="resolveLeave(false)">Stay</Button>
                <Button variant="danger" :disabled="isSaving" @click="discardReview">Discard edits</Button>
                <Button :disabled="isSaving" @click="saveAndLeave">Save and leave</Button>
            </template>
        </Modal>
        <!-- Confirm Modals -->
        <ConfirmModal :is-open="showRemoveResourceModal" title="Remove Resource"
            message="Are you sure you want to remove this resource? This action cannot be undone." confirm-text="Remove"
            cancel-text="Cancel" confirm-variant="danger" @confirm="handleRemoveResourceConfirm"
            @cancel="handleRemoveResourceCancel" />
    </div>
</template>

<script setup lang="ts">
import type { ReadingPoint } from '../services/readingPoints/useReadingPoints';
import { ref, onMounted, computed, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useResource, type Resource } from '../services/resources/useResource';
import { useResourceIcon } from '../composables/useResourceIcon';
import { useDocument, type DocumentRecord } from '../services/documents/useDocument';
import Modal from '../components/ui/Modal/Modal.vue';
import { sessionKey } from '../composables/useWorkbench';
import Breadcrumb from '../components/ui/Breadcrumb.vue';
import OfflineToggle from '../components/OfflineToggle.vue';
import EditorContent from '../components/editor/EditorContent.vue';
import { useProjectStore } from '../store/projectStore';
import { useFeatureStore } from '../store/featureStore';
import { useNotification } from '../composables/useNotification';
import apiClient from '../services/api';
import { useResourceEditor } from '../composables/useResourceEditor';
import { useResourceSplitDrop } from '../composables/useResourceSplitDrop';
import { useResourceToc } from '../composables/useResourceToc';
import { useResourceWorkspace } from '../composables/useResourceWorkspace';
import { useResourceDocs } from '../services/documents/useResourceDocs';
import { useResourcePendingEntities } from '../services/entities/useResourcePendingEntities';
import { useResourceDetails, type ResourceListEntity } from '../services/resources/useResourceDetails';
import Properties from '../components/resources/Properties.vue';
import Toolbar from '../components/resources/Toolbar.vue';
import IconType from '../components/resources/IconType.vue';
import FloatingSearchBox from '../components/ui/FloatingSearchBox.vue';
import { useGlobalKeyboard } from '../composables/useGlobalKeyboard';
import HtmlContent from '../components/contents/HtmlContent.vue';
import { blockSelector, normalizePassage, passageLinks, type PassageLink } from '../components/resources/passageLinks';
import ResourceOverview from '../components/resources/ResourceOverview.vue';
import ResourceRelationships from '../components/resources/ResourceRelationships.vue';
import ResourcePlayer from '../components/resources/ResourcePlayer.vue';
import TableImport from '../components/resources/TableImport.vue';
import PdfReader from '../components/resources/PdfReader.vue';
import TimedTranscript from '../components/resources/TimedTranscript.vue';
import ResourceMediaPreview from '../components/resources/ResourceMediaPreview.vue';
import ResourceDocumentEditor from '../components/resources/ResourceDocumentEditor.vue';
import CommentSidebar from '../components/comments/CommentSidebar.vue';
import { useReadingPointsController } from '../components/readingPoints/useReadingPointsController';
import { useTocWithReadingPoints } from '../components/readingPoints/useTocWithReadingPoints';
import ChatSidebar from '../components/ui/ChatSidebar.vue';
import EntitiesList from '../components/entities/EntitiesList.vue';
import PendingEntitiesValidator from '../components/entities/PendingEntitiesValidator.vue';
import DatesList from '../components/resources/DatesList.vue';
import DatesTimeline from '../components/resources/DatesTimeline.vue';
import PromoteDateToTimelineModal from '../components/resources/PromoteDateToTimelineModal.vue';
import { useResourceDates } from '../services/resources/useResourceDates';
import { useModelExecutions, type ExecutionCreated } from '../services/model/useModelExecutions';
import { useElectronApi } from '../composables/useElectronApi';
import type { ResourceDate } from '../types/ResourceDate';
import Button from '../components/ui/Button.vue';
import Dropdown from '../components/ui/Dropdown.vue';
import DropdownItem from '../components/ui/DropdownItem.vue';
import ButtonGroup from '../components/ui/ButtonGroup.vue';
import ConfirmModal from '../components/ui/ConfirmModal.vue';
import SendToDocModal from '../components/contents/SendToDocModal.vue';
import {
    toResourceContentMode,
    type ResourceDisplayMode,
} from '../types/ResourceDisplayMode';
import { extractMhtmlHtml } from '../utils/mhtml';

defineOptions({
    inheritAttrs: false
});

const router = useRouter();


import IconButton from '../components/ui/IconButton.vue';
import { usePane } from '../composables/useWorkbench';
const transcript=ref<InstanceType<typeof TimedTranscript>>();
function onCorrected(index:number,segment:NonNullable<Resource['transcriptSegments']>[number]){
    if(resource.value.transcriptSegments)resource.value.transcriptSegments[index]=segment;
}
const pane=usePane();
const route = useRoute();
const resourceId = computed(() => route.params.id as string);
const { loadResource, updateResource, error, isLoading } = useResource();
const { loadDocument } = useDocument();
const { fetchTranslatedContent, fetchEntities, fetchRawFileText, confirmExtraction, deleteResource } = useResourceDetails();
const { createDocument, appendToDocument } = useResourceDocs();
const { fetchPendingEntities } = useResourcePendingEntities();
const resource = ref<Resource>({});

function applyPropertyUpdate(id: number, patch: Record<string, unknown>): void {
    if (resource.value.id === id) Object.assign(resource.value, patch);
}
const projectStore = useProjectStore();
const featureStore = useFeatureStore();
const notification = useNotification();
const { getLanguage } = useElectronApi();
const isMarkdown = computed(() => resource.value?.mimeType === 'text/markdown' || /\.md$/i.test(resource.value?.originalName || ''));
const showMarkdown=ref(false), markdownText=ref('');
watch(resourceId,()=>{showMarkdown.value=false; markdownText.value='';});
async function toggleMarkdown() {
    showMarkdown.value=!showMarkdown.value;
    const id=resourceId.value;
    if (!showMarkdown.value || markdownText.value) return;
    try {
        const text=await fetchRawFileText(id);
        if(id===resourceId.value) markdownText.value=text;
    } catch {
        if(id===resourceId.value) { showMarkdown.value=false; notification.error('Could not load Markdown source'); }
    }
}
const rawHtmlContent = ref<string>('');
const displayMode = ref<ResourceDisplayMode>('extracted');
const splitViewActive = ref(false);
const splitDocument = ref<DocumentRecord | null>(null);
const splitResource = ref<Resource | null>(null);
const apiBaseUrl = apiClient.defaults.baseURL;
const editorContentRef = ref<InstanceType<typeof EditorContent> | null>(null);
const splitEditor = ref();
const workspaceEditor = ref();
const viewSideBar = ref<'properties' | 'comments' | 'index' | 'entities' | 'dates'>('properties');
const inspectorLabels = { properties:'Properties', index:'Index', comments:'Comments', entities:'Entities', dates:'Dates' };
type InspectorId = keyof typeof inspectorLabels;
const inspectorOptions = computed(() => (Object.keys(inspectorLabels) as InspectorId[]).filter(id => {
    if (id === 'index') return hasExtractedContent.value;
    if (id === 'entities') return shouldShowEntitiesTab.value;
    if (id === 'comments' || id === 'dates') return !isImageFile.value;
    return true;
}));
function selectInspector(id:InspectorId) {
    viewSideBar.value = id;
    if (pane && isPdfFile.value) {
        try { sessionStorage.setItem(sessionKey() + '-inspector-' + resourceId.value, id); }
        catch { /* The preference is optional. */ }
    }
    if (id === 'index') refreshTocFromChild();
}
const datesView = ref<'list' | 'timeline'>('list');

// Reading points (marcas de lectura y puntos de libro) del recurso.
const readingPointsController = useReadingPointsController(() => String(resourceId.value || ''), 'resource');
const { dates: resourceDates, loading: datesLoading, fetchDates: loadResourceDates, removeDate: removeResourceDate } = useResourceDates();

const refreshDates = async () => {
    const id = Number(resourceId.value);
    if (!Number.isNaN(id)) await loadResourceDates(id);
};

const handleDatesAnchor = async (dateStr: string) => {
    try {
        await updateResource(Number(resourceId.value), { publicationDate: dateStr });
        resource.value.publicationDate = dateStr;
        setTimeout(refreshDates, 1500);
    } catch (err) {
        console.error('Failed to set authoring date:', err);
    }
};

const handleDateRemove = async (id: number) => {
    try {
        await removeResourceDate(Number(resourceId.value), id);
    } catch (err) {
        console.error('Failed to remove date:', err);
    }
};

const handleDateSelect = (_d: ResourceDate) => { /* reserved for future scroll-to-context */ };

const showPromoteModal = ref(false);
const promoteDate = ref<ResourceDate | null>(null);

const handleDatePromote = (d: ResourceDate) => {
    if (!d.date) {
        notification.error?.('This date is unresolved and cannot be added to a timeline.');
        return;
    }
    const projectId = resource.value?.project?.id;
    if (!projectId) {
        notification.error?.('Assign this resource to a project before adding dates to a timeline.');
        return;
    }
    promoteDate.value = d;
    showPromoteModal.value = true;
};

const promotedDate = ref<{ id: number; title: string } | null>(null);
const handlePromoted = (payload: { timelineId: number; event: { title: string; date: string } }) => {
    promotedDate.value = { id: payload.timelineId, title: payload.event.title };
    notification.success?.(`Added "${payload.event.title}" (${payload.event.date}) to timeline.`);
};

watch(viewSideBar, (val) => {
    if (val === 'dates') refreshDates();
});

const reviewShare = ref(48);
const reviewDirty = ref(false);
const isPendingConfirmation = computed(() => resource.value.status === 'extracted');
const {
    isEditMode,
    editContent,
    editType,
    isSaving,
    savedSuccessfully,
    editSummary,
    editKeyPoints,
    editKeywords,
    startEdit: startResourceEdit,
    handleEditContentChange,
    saveEdit,
    cancelEdit,
    addKeyPoint: addKeyPointItem,
    removeKeyPoint,
    moveKeyPointUp,
    moveKeyPointDown,
    addKeyword: addKeywordItem,
    removeKeyword,
} = useResourceEditor({
    resourceId,
    resource,
    isPendingConfirmation,
    updateResource,
    notification,
});

const isEditingName = ref(false);
const editResourceName = ref('');
const isNameSaving = ref(false);
const nameSavedSuccessfully = ref(false);
const nameSaveTimeout = ref<NodeJS.Timeout | null>(null);
const nameInput = ref<HTMLInputElement | null>(null);
const isCancelingNameEdit = ref(false);
const showChat = ref(false);
const extractedContent = ref<InstanceType<typeof HtmlContent> | null>(null);
const translatedContent = ref<InstanceType<typeof HtmlContent> | null>(null);
const defaultLanguage = ref<string>('en');
const isConfirming = ref(false);
const hasPendingEntities = ref(false);
const isWorkspaceShownInSplit = ref(false);
const {
    workspaceDocument,
    loadWorkspaceDocument,
    ensureWorkspace,
    appendHtmlFragment: appendWorkspaceHtmlFragment,
} = useResourceWorkspace(resourceId, resource);


const comparison=ref<'translated'|'overview'|'extracted'|null>(null);
const sourceLinks = computed(() => comparison.value && isPdfFile.value
    ? passageLinks(resource.value.content || '', resource.value.translatedContent || '')
    : new Map<string, PassageLink>());
const passage = ref<PassageLink>();
const unmatched = ref(false);
function choosePassage(event: MouseEvent) {
    if (!(event.target instanceof Element) || !isPdfFile.value) return;
    const block = event.target.closest(blockSelector);
    if (!block?.closest('.resource-detail')) return;
    passage.value = sourceLinks.value.get(normalizePassage(block.textContent || ''));
    unmatched.value = !passage.value;
}
watch([comparison, resourceId, sourceLinks], () => {
    passage.value = undefined;
    unmatched.value = false;
});
watch(comparison, value=>{
    try {
        if(pane) sessionStorage.setItem(sessionKey()+'-compare-'+resourceId.value,value||'');
    } catch { /* Optional preference */ }
});
const compactPdf=computed(()=>!!pane && isPdfFile.value && displayMode.value==='raw'&&!isExtracting.value);
const isExtracting = computed(() => {
    if (isVideoFile.value || isAudioFile.value) return false;
    return resource.value.status==='extracting' && !resource.value.content?.trim();
});
const shouldShowEntitiesTab = computed(() =>
    featureStore.isEnabled('relationships') && (
        resource.value.status === 'entities' ||
        hasPendingEntities.value ||
        (resource.value.entities && resource.value.entities.length > 0)
    )
);
const isWorkspaceSplitView = computed(() => splitViewActive.value && splitDocument.value?.id === workspaceDocument.value?.id);
const inspectorOpen=ref(!pane);
const commentPanel=ref<{reload:()=>Promise<unknown>}>();
function commentAdded(){
    void commentPanel.value?.reload();
    inspectorOpen.value=true;
    viewSideBar.value='comments';
}
const sourcePage=ref<number>(),sourceTime=ref<number>(),sourceQuote=ref('');
async function showSource(anchor:{sourcePage?:number;sourceTime?:number;quote?:string}){
    sourcePage.value=undefined;
    sourceTime.value=undefined;
    await nextTick();
    displayMode.value='raw';
    sourcePage.value=anchor.sourcePage??undefined;
    sourceTime.value=anchor.sourceTime??undefined;
    sourceQuote.value=anchor.quote||'';
}
watch(()=>[resourceId.value,route.query.page,route.query.time],()=>{
    const page=Number(route.query.page),time=Number(route.query.time);
    sourcePage.value=Number.isInteger(page)&&page>0?page:undefined;
    sourceTime.value=Number.isFinite(time)&&time>=0?time:undefined;
    sourceQuote.value='';
    if(sourcePage.value||sourceTime.value!==undefined)displayMode.value='raw';
},{immediate:true});
watch([inspectorOpen,splitViewActive,displayMode],([inspector,split,mode])=>{
    if(inspector || split || mode!=='raw') comparison.value=null;
});
const showSidebar = computed(() => !comparison.value && inspectorOpen.value && !isWorkspaceSplitView.value);
const displayModeForEntities = computed(() => toResourceContentMode(displayMode.value));

const findAndHighlightResourceComment = (commentId: string) => {
    const html = extractedContent.value || translatedContent.value;
    if (html && typeof html.highlightComment === 'function') {
        html.highlightComment(commentId);
        return;
    }
    const editorRef = editorContentRef.value;
    if (editorRef && typeof editorRef.findAndHighlightCommentMark === 'function') {
        editorRef.findAndHighlightCommentMark(commentId);
    }
};

const removeResourceCommentMark = async (commentId: string) => {
    const html = extractedContent.value || translatedContent.value;
    if (html && typeof html.removeCommentMark === 'function') {
        await html.removeCommentMark(commentId);
        return;
    }
    const editorRef = editorContentRef.value;
    if (editorRef && typeof editorRef.removeCommentMark === 'function') {
        editorRef.removeCommentMark(commentId);
    }
};

const {
    tocItems,
    refreshToc: refreshTocFromChild,
    scrollToHeading: scrollToHeadingFromSidebar,
} = useResourceToc(extractedContent);

// El índice del recurso mezcla los encabezados extraídos con las marcas de
// lectura y puntos de libro, ordenados por su posición en el contenido.
const { entries: tocEntries } = useTocWithReadingPoints(
    tocItems,
    readingPointsController,
    computed(() => true),
);

const goToReadingPoint = (point: ReadingPoint) => {
    if (translatedContent.value?.openReadingPoint) {
        translatedContent.value.openReadingPoint(point);
    }
    if (extractedContent.value && extractedContent.value.openReadingPoint) {
        extractedContent.value.openReadingPoint(point);
    }
};


const { isPdfFile, isHtmlFile, isImageFile, isVideoFile, isAudioFile } = useResourceIcon(computed(() => resource.value.mimeType));
const isMhtmlFile = computed(() =>
    resource.value.mimeType === 'multipart/related' || /\.mht(?:ml)?$/i.test(resource.value.originalName ?? ''),
);
const isPreviewableHtmlFile = computed(() => isHtmlFile.value || isMhtmlFile.value);

// Confirm Modal state
const showRemoveResourceModal = ref(false);

const {
    isDragOver,
    onDrop,
    onDragOver,
    onDragEnter,
    onDragLeave,
} = useResourceSplitDrop({
    resourceId,
    splitDocument,
    splitResource,
    splitViewActive,
    loadDocument,
});

const breadcrumbItems = computed(() => {
    const items = [];

    if (resource.value?.project?.id) {
        items.push({
            name: resource.value.project.name || projectStore.currentProject?.name || 'Project',
            path: `/project/${resource.value.project.id}`
        });
    } else if (projectStore.currentProject?.id) {
        items.push({
            name: projectStore.currentProject.name,
            path: `/project/${projectStore.currentProject.id}`
        });
    } else {
        items.push({
            name: 'Pending Resources',
            path: '/'
        });
    }

    if (resource.value?.name) {
        items.push({
            name: resource.value.name
        });
    }

    return items;
});

const activeContents = computed(() => {
    const contents = [];
    if (isEditMode.value) {
        contents.push({
            type: 'edit',
            content: editorContentRef
        });
    } else {
        contents.push({
            type: 'html',
            content: extractedContent,
        });
    }

    if (splitDocument.value) {
        contents.push({
            type: 'edit',
            content: splitEditor,
        });
    }

    if (workspaceDocument.value && displayMode.value === 'workspace') {
        contents.push({
            type: 'edit',
            content: workspaceEditor,
        });
    }

    return contents;
});

async function flushEditors(){
    for(const editor of [workspaceEditor.value,splitEditor.value]){
        if(editor?.flush && !await editor.flush())return false;
    }
    return true;
}
const handleDisplayMode = async (mode: ResourceDisplayMode) => {
    if (transcript.value?.canClose() === false) {
        transcript.value?.focusDraft();
        return;
    }
    if(workspaceEditor.value && !await flushEditors())return;
    if(compactPdf.value && !splitViewActive.value && (mode==='translated'||mode==='overview'||mode==='extracted')) {
        inspectorOpen.value=false;
        comparison.value=mode;
        return;
    }
    comparison.value=null;
    displayMode.value = mode;
};

// When split view state changes, clear the workspace-split flag if split closed
watch(splitViewActive, (val) => {
    if (!val) {
        isWorkspaceShownInSplit.value = false;
    }
});

const hasExtractedContent = computed(() => {
    return resource.value.content && resource.value.content.trim().length > 0;
});

const hasTranslatedContent = computed(() => {
    return resource.value.translatedContent && resource.value.translatedContent.trim().length > 0;
});

const loadRawHtmlContent = async () => {
    if (!isPreviewableHtmlFile.value) return;

    try {
        const source = await fetchRawFileText(resourceId.value);
        rawHtmlContent.value = isMhtmlFile.value
            ? extractMhtmlHtml(source) ?? 'Unable to read the HTML document from this MHTML file.'
            : source;
    } catch (err) {
        console.error('Could not read resource HTML:', err);
        rawHtmlContent.value = 'Error loading raw HTML content';
    }
};

watch(displayMode, (newMode: ResourceDisplayMode) => {
    if (newMode === 'raw' && !rawHtmlContent.value && isPreviewableHtmlFile.value) {
        loadRawHtmlContent();
    }
});

const evidenceFromRoute = () => {
    const evidence = route.query.evidence;
    return typeof evidence === 'string' ? evidence : '';
};

const focusEvidenceFromRoute = async () => {
    const coordinates=[route.query.table,route.query.row,route.query.column].map(Number);
    if(coordinates.every(n=>Number.isSafeInteger(n)&&n>0)&&resource.value.content){
        displayMode.value='extracted';
        await nextTick();
        extractedContent.value?.focusCell?.(coordinates[0],coordinates[1],coordinates[2]);
        return;
    }
    const evidence = evidenceFromRoute();
    if (!evidence) return;
    if (resource.value.content?.trim().length) {
        displayMode.value = 'extracted';
    }
    await nextTick();
    extractedContent.value?.focusEvidence?.(evidence);
};

const applyResourceOverviewMode = (data: Awaited<ReturnType<typeof loadResource>>) => {
    if (data.summary?.trim().length) {
        displayMode.value = 'overview';
    }
};

const applyResourceContentDisplayMode = (data: Awaited<ReturnType<typeof loadResource>>) => {
    if (isPdfFile.value || isAudioFile.value || !data.content || data.content.trim().length === 0 ||
        (data.mimeType && data.mimeType.startsWith('video/'))) {
        displayMode.value = 'raw';
    }
};

const shouldLoadRawHtmlPreview = () =>
    isPreviewableHtmlFile.value && displayMode.value === 'raw';

const loadResourceDetails = async () => {
    try {
        const data = await loadResource(resourceId.value);
        resource.value = data;
        savedReview.value = data.content ?? '';
        reviewDirty.value = false;
        pane?.describe({name:data.title||data.name||'Resource',projectId:data.project?.id,threadId:data.thread?.id});
        pane?.beforeClose(async()=>transcript.value?.canClose()!==false && !isEditMode.value && !isEditingName.value && await flushEditors() && await canLeaveReview());

        applyResourceOverviewMode(data);

        // If pending confirmation (status = 'extracted'), always load raw HTML content for comparison
        if (data.status === 'extracted') {
            await loadRawHtmlContent();
        }

        // Fetch translated content from the new backend endpoint if available
        try {
            const translatedPayload = await fetchTranslatedContent(resourceId.value);
            resource.value.translatedContent = translatedPayload.translatedContent ?? resource.value.translatedContent ?? null;
        } catch (e) {
            // Ignore not found or other errors retrieving translated content — it's optional
            if (e?.response?.status && e.response.status !== 404) {
                console.warn('Failed to load translated content for resource', resourceId.value, e);
            }
            resource.value.translatedContent = resource.value.translatedContent ?? null;
        }
        // Load related entities from the new endpoint (row normalization lives in the service)
        try {
            resource.value.entities = await fetchEntities(resourceId.value);
        } catch (e) {
            resource.value.entities = resource.value.entities || [];
        }

        await checkPendingEntities();

        applyResourceContentDisplayMode(data);
        if (pane && isPdfFile.value) {
            try {
                const previous = sessionStorage.getItem(sessionKey() + '-inspector-' + resourceId.value);
                viewSideBar.value = inspectorOptions.value.find(id => id === previous) ?? 'properties';
            } catch { /* Keep the default panel. */ }
        }
        if(pane && route.query.resume && isPdfFile.value){
            try {
                const mode=sessionStorage.getItem(sessionKey()+'-compare-'+resourceId.value);
                if((mode==='translated'&&hasTranslatedContent.value)||(mode==='overview'&&data.summary)||(mode==='extracted'&&hasExtractedContent.value))comparison.value=mode;
            } catch { /* Optional preference */ }
        }

        if (shouldLoadRawHtmlPreview()) {
            await loadRawHtmlContent();
        }
        await focusEvidenceFromRoute();
    } catch (err) {
        console.error('Failed to load resource:', err);
    }
};

const downloadResource = async () => {
    try {
        const link = document.createElement('a');
        link.href = `${apiBaseUrl}/resources/${resourceId.value}/download`;
        link.download = resource.value.originalName || `resource-${resourceId.value}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
    } catch (err) {
        console.error('Failed to download resource:', err);
    }
};

watch(resourceId, () => {
    // Reset displayMode to 'extracted' when navigating to a new resource
    displayMode.value = 'extracted';
    loadResourceDetails();
    // Reload workspace document for the new resource
    loadWorkspaceDocument();
    readingPointsController.load();
});

watch(() => [route.query.evidence,route.query.table,route.query.row,route.query.column], () => {
    focusEvidenceFromRoute();
});
// Watch for content becoming available and switch from raw to extracted view
watch(() => resource.value.content, (newContent, oldContent) => {
    // If we're in raw mode because there was no content, and content becomes available
    if (displayMode.value === 'raw' && newContent && newContent.trim().length > 0 && (!oldContent || oldContent.trim().length === 0)) {
        if (!isPdfFile.value && !isVideoFile.value && !isAudioFile.value) {
            displayMode.value = 'extracted';
        }
    }
});

// Watch for summary becoming available and switch to summary view
watch(() => resource.value.summary, (newSummary, oldSummary) => {
    // If summary becomes available after the resource was already loaded (oldSummary === null or ''),
    // switch to overview view. Don't switch on initial load (oldSummary === undefined).
    if (newSummary && newSummary.trim().length > 0 && oldSummary !== undefined && (!oldSummary || oldSummary.trim().length === 0)) {
        displayMode.value = 'overview';
    }
});

// Watch for resource status becoming 'entities' and switch to entities tab
watch(() => resource.value.status, (newStatus, oldStatus) => {
    // If status changes to 'entities', automatically open the entities sidebar
    if (newStatus === 'entities' && oldStatus !== 'entities') {
        viewSideBar.value = 'entities';
    }
});

const closeSplitView = async () => {
    if(splitEditor.value && !await flushEditors())return;
    splitViewActive.value = false;
    splitDocument.value = null;
    splitResource.value = null;
    // If we closed a split that was showing the workspace, clear the flag
    isWorkspaceShownInSplit.value = false;
};

const removeResource = async () => {
    try {
        if(!await flushEditors())return;
        await deleteResource(resourceId.value);
        notification.success('Resource removed successfully');
        if(pane)return pane.removed();

        if (resource.value?.project?.id) {
            router.push(`/project/${resource.value.project.id}`);
        } else if (projectStore.currentProject?.id) {
            router.push(`/project/${projectStore.currentProject.id}`);
        } else {
            router.push('/');
        }
    } catch (error) {
        console.error('Resource removal failed:', error);
        notification.error('Failed to remove resource');
    }
};

const confirmRemoveResource = () => {
    showRemoveResourceModal.value = true;
};

const handleRemoveResourceConfirm = () => {
    showRemoveResourceModal.value = false;
    removeResource();
};

const handleRemoveResourceCancel = () => {
    showRemoveResourceModal.value = false;
};

const startEdit = () => startResourceEdit(displayMode.value);
const addKeyPoint = () => addKeyPointItem();

const addKeyword = () => {
    addKeywordItem();
    // Focus on the newly added keyword input
    setTimeout(() => {
        const inputs = document.querySelectorAll('.keyword-input');
        if (inputs.length > 0) {
            (inputs[inputs.length - 1] as HTMLInputElement).focus();
        }
    }, 0);
};

// Kept inline instead of useListEditor.handleBackspace: the original checks the
// DOM input value (not the model) and moves focus to the previous chip.
const handleKeywordBackspace = (index: number, event: KeyboardEvent) => {
    const input = event.target as HTMLInputElement;
    // If the input is empty and backspace is pressed, remove the keyword
    if (input.value === '' && editKeywords.value.length > 0) {
        event.preventDefault();
        removeKeyword(index);
        // Focus on the previous keyword if it exists
        if (index > 0) {
            setTimeout(() => {
                const inputs = document.querySelectorAll('.keyword-input');
                if (inputs[index - 1]) {
                    (inputs[index - 1] as HTMLInputElement).focus();
                }
            }, 0);
        }
    }
};

const startNameEdit = () => {
    isEditingName.value = true;
    editResourceName.value = resource.value.name;
    nameSavedSuccessfully.value = false;

    setTimeout(() => {
        nameInput.value?.focus();
        nameInput.value?.select();
    }, 50);
};

const cancelNameEdit = () => {
    isCancelingNameEdit.value = true;
    isEditingName.value = false;
    editResourceName.value = '';
    nameSavedSuccessfully.value = false;

    if (nameSaveTimeout.value) {
        clearTimeout(nameSaveTimeout.value);
    }

    setTimeout(() => {
        isCancelingNameEdit.value = false;
    }, 100);
};

const handleBlur = () => {
    if (!isCancelingNameEdit.value) {
        saveResourceName();
    }
};

const handleResourceNameChange = () => {
    if (nameSaveTimeout.value) {
        clearTimeout(nameSaveTimeout.value);
    }

    nameSavedSuccessfully.value = false;
};

const saveResourceName = async () => {
    if (isCancelingNameEdit.value || !editResourceName.value.trim()) {
        if (!isCancelingNameEdit.value && !editResourceName.value.trim()) {
            notification.error('Resource name cannot be empty');
        }
        return;
    }

    if (editResourceName.value.trim() === resource.value.name) {
        isEditingName.value = false;
        return;
    }

    if (nameSaveTimeout.value) {
        clearTimeout(nameSaveTimeout.value);
    }

    isNameSaving.value = true;
    nameSavedSuccessfully.value = false;

    try {
        await updateResource(resourceId.value, {
            name: editResourceName.value.trim()
        });

        resource.value.name = editResourceName.value.trim();
        pane?.describe({name:resource.value.title||resource.value.name,projectId:resource.value.project?.id,threadId:resource.value.thread?.id});
        nameSavedSuccessfully.value = true;

        setTimeout(() => {
            nameSavedSuccessfully.value = false;
            isEditingName.value = false;
        }, 1500);

        notification.success('Resource name updated successfully');
    } catch (error) {
        console.error('Resource rename failed:', error);
        notification.error('Failed to update resource name');
        isEditingName.value = false;
    } finally {
        isNameSaving.value = false;
    }
};

onMounted(async () => {
    loadResourceDetails();
    loadWorkspaceDocument();
    defaultLanguage.value = await getLanguage();
});

const { showSearch } = useGlobalKeyboard();

const chatMessages = ref<{ role: 'user' | 'assistant'; text: string }[]>([]);

function handleSendMessage(msg: string) {
    if (msg.trim()) {
        chatMessages.value.push({ role: 'user', text: msg });
    }
}

const {
    summarizeResource,
    translateResource,
    extractKeyPoints,
    extractKeywords,
    extractEntities,
    summarizeSelection,
} = useModelExecutions();

const runModelExecution = async (
    label: string,
    createExecution: () => Promise<ExecutionCreated>,
    afterSuccess?: () => Promise<void>,
) => {
    try {
        const execution = await createExecution();
        notification.success(`${label} execution created successfully`);
        void refreshResourceAfterExecution(execution.executionId, resourceId.value);
        await afterSuccess?.();
    } catch (error) {
        console.error('Resource execution request failed:', error);
        notification.error(`Failed to create ${label.toLowerCase()} execution`);
    }
};

const refreshResourceAfterExecution = async (
    executionId: string,
    expectedResourceId: string,
) => {
    for (let attempt = 0; attempt < 300; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 1_000));

        try {
            const { data } = await apiClient.get(`/executions/${executionId}/progress`);
            const status = data?.runtime?.status;
            if (status === 'completed') {
                if (resourceId.value === expectedResourceId) {
                    await loadResourceDetails();
                }
                return;
            }
            if (status === 'failed' || status === 'cancelled') return;
        } catch {
            // A transient progress request failure must not prevent the next refresh attempt.
        }
    }
};

const handleSummarizeExecution = async () =>
    runModelExecution('Summarization', () => summarizeResource(Number(resourceId.value)));

const handleTranslate = async () =>
    runModelExecution('Translation', () => translateResource(Number(resourceId.value)));

const handleKeyPointsExecution = async () =>
    runModelExecution('Key points', () => extractKeyPoints(Number(resourceId.value)));

const handleKeywordsExecution = async () =>
    runModelExecution('Keywords', () => extractKeywords(Number(resourceId.value)), loadResourceDetails);

const handleExtractEntities = async () => {
    if (!resourceId.value) return;
    await runModelExecution('Entity extraction', () => extractEntities(Number(resourceId.value)), loadResourceDetails);
};

const handleEntityRemoved = (entityId: number) => {
    // Remove the entity from the local resource object
    if (resource.value.entities) {
        resource.value.entities = resource.value.entities.filter(entity => entity.id !== entityId);
    }
};

const handleEntityMerged = (sourceEntityId: number, targetEntity: ResourceListEntity) => {
    // Remove the source entity and update the target entity in the local resource object
    if (resource.value.entities) {
        const sourceIndex = resource.value.entities.findIndex(entity => entity.id === sourceEntityId);
        if (sourceIndex !== -1) {
            resource.value.entities.splice(sourceIndex, 1);
        }

        const targetIndex = resource.value.entities.findIndex(entity => entity.id === targetEntity.id);
        if (targetIndex !== -1) {
            resource.value.entities[targetIndex] = targetEntity;
        }
    }
};

const getHighlightEntityNames = (
    entity: ResourceListEntity,
    translations: NonNullable<ResourceListEntity['translations']>,
    aliases: NonNullable<ResourceListEntity['aliases']>
): string[] => {
    const allNames = new Set<string>();

    if (entity.name) allNames.add(entity.name);

    for (const lang of Object.keys(translations)) {
        if (translations[lang]) allNames.add(translations[lang]);
    }

    for (const alias of aliases) {
        if (alias.value) allNames.add(alias.value);
    }

    return [...allNames].filter(n => n?.trim());
};

const getExtractedHighlightPrimaryName = (
    entity: ResourceListEntity,
    translations: NonNullable<ResourceListEntity['translations']>,
    language: string
): string => {
    if (language !== 'en' && translations[language]) {
        return translations[language];
    }
    return entity.name;
};

const getTranslatedHighlightPrimaryName = async (
    entity: ResourceListEntity,
    translations: NonNullable<ResourceListEntity['translations']>
): Promise<string> => {
    try {
        const targetLang = await getLanguage();
        if (translations[targetLang]) {
            return translations[targetLang];
        }
    } catch { /* use default */ }
    return entity.name;
};

const handleEntityHighlight = async (entity: ResourceListEntity) => {
    const translations = entity.translations || {};
    const aliases = entity.aliases || [];
    const resLang = resource.value.language || 'en';
    const allNamesArray = getHighlightEntityNames(entity, translations, aliases);

    const primaryForExtracted = getExtractedHighlightPrimaryName(entity, translations, resLang);
    const extOthers = allNamesArray.filter(n => n !== primaryForExtracted);

    const primaryForTranslated = await getTranslatedHighlightPrimaryName(entity, translations);
    const transOthers = allNamesArray.filter(n => n !== primaryForTranslated);

    if (extractedContent.value?.highlightEntity) {
        extractedContent.value.highlightEntity(primaryForExtracted, extOthers);
    }

    if (translatedContent.value?.highlightEntity) {
        translatedContent.value.highlightEntity(primaryForTranslated, transOthers);
    }
};

const savedReview = ref('');
const pendingLeave = ref<((allow: boolean) => void) | null>(null);
const leaveFailed = ref(false);
function canLeaveReview(): Promise<boolean> {
    if (pendingLeave.value || isSaving.value || isConfirming.value) return Promise.resolve(false);
    if (!reviewDirty.value) return Promise.resolve(true);
    leaveFailed.value = false;
    return new Promise(resolve => { pendingLeave.value = resolve; });
}
function resolveLeave(allow: boolean) {
    if (isSaving.value) return;
    pendingLeave.value?.(allow);
    pendingLeave.value = null;
}
function restoreReviewFocus() {
    const editor = editorContentRef.value?.editor;
    if (reviewDirty.value && !pendingLeave.value && editor && !editor.isDestroyed) {
        editor.commands.focus(undefined, { scrollIntoView: false });
    }
}
function discardReview() {
    resource.value.content = savedReview.value;
    reviewDirty.value = false;
    resolveLeave(true);
}
async function saveAndLeave() {
    await saveReview();
    if (reviewDirty.value) leaveFailed.value = true;
    else resolveLeave(true);
}

function editReview(content: string) {
    if (content === resource.value.content) return;
    handleEditContentChange(content);
    reviewDirty.value = true;
    savedSuccessfully.value = false;
}

async function saveReview() {
    await saveEdit();
    if (savedSuccessfully.value) {
        savedReview.value = resource.value.content ?? '';
        reviewDirty.value = false;
    }
}

const confirmResourceExtraction = async () => {
    if (!isPendingConfirmation.value) {
        return;
    }

    isConfirming.value = true;

    try {
        if (reviewDirty.value) {
            await saveReview();
            if (reviewDirty.value) return;
        }
        await confirmExtraction(resourceId.value);
        notification.success('Resource confirmed successfully. Language detection execution created.');

        // Update local state
        resource.value.status = 'confirmed_extraction';

        // Exit edit mode if active
        if (isEditMode.value) {
            isEditMode.value = false;
        }

        // Reload resource details to get updated data
        await loadResourceDetails();
    } catch (error) {
        notification.error('Failed to confirm resource');
        console.error('Error confirming resource:', error);
    } finally {
        isConfirming.value = false;
    }
};

const checkPendingEntities = async () => {
    try {
        const data = await fetchPendingEntities(resourceId.value);
        hasPendingEntities.value = resource.value.status === 'entities' || (data?.length > 0);
    } catch (error) {
        console.warn('Failed to check pending entities:', error);
        hasPendingEntities.value = false;
    }
};

const handleEntitiesConfirmed = async () => {
    hasPendingEntities.value = false;
    await loadResourceDetails();
    notification.success('Entities confirmed successfully');
};

const handleCreateWorkspace = async () => {
    try {
        const { created } = await ensureWorkspace();
        if (created) {
            notification.success('Workspace created successfully');
        }

        displayMode.value = 'workspace';
    } catch (error) {
        console.error('Error creating workspace:', error);
        notification.error('Failed to create workspace');
    }
};

const activateWorkspaceSplitView = async () => {
    if(!await flushEditors())return;
    if (workspaceDocument.value) {
        splitDocument.value = workspaceDocument.value;
        // When opening the workspace in split, switch back to resource 'Content' view
        // and mark that workspace is shown in split so toolbar can hide the workspace tab
        displayMode.value = 'extracted';
        splitViewActive.value = true;
        isWorkspaceShownInSplit.value = true;
    }
};

const escapeHtml = (unsafe: string) => {
    return unsafe
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
};


// Send to document modal
const showSendToDocModal = ref(false);
const sendToDocText = ref('');

const handleSendToDoc = (text: string) => {
    sendToDocText.value = text;
    showSendToDocModal.value = true;
};

const handleSendToExistingDoc = async (docId: number) => {
    showSendToDocModal.value = false;
    try {
        const paragraph = `<p>${escapeHtml(sendToDocText.value)}</p>`;
        await appendToDocument(docId, paragraph);
        notification.success('Selection added to document');
    } catch (error) {
        console.error('Failed to send selection to document', error);
        notification.error('Failed to add selection to document');
    }
};

const handleCreateNewDocFromSelection = async () => {
    showSendToDocModal.value = false;
    try {
        const projectId = resource.value?.project?.id || projectStore.currentProject?.id;
        const paragraph = `<p>${escapeHtml(sendToDocText.value)}</p>`;
        const newDoc = await createDocument({
            name: `Selection from ${resource.value.name || 'Resource'}`,
            content: paragraph,
            projectId: projectId || undefined,
        });
        router.push(`/document/${newDoc.id}`);
    } catch (error) {
        console.error('Failed to create document from selection', error);
        notification.error('Failed to create document');
    }
};

// Handler invoked when Toolbar emits selection to send to workspace
const handleToolbarSendSelection = async (text: string) => {
    if (!workspaceDocument.value || !workspaceDocument.value.id || !text || !text.trim()) return;

    try {
        const paragraph = `<p>${escapeHtml(text.trim())}</p>`;
        const appended = await appendWorkspaceHtmlFragment(paragraph);
        if (!appended) return;

        notification.success('Selection added to workspace document');
    } catch (error) {
        console.error('Failed to append selection to workspace', error);
        notification.error('Failed to add selection to workspace');
    }
};

// Handle summarize action from selection against the workspace document.
const handleSummarizeSelection = async (text: string) => {
    if (!text?.trim()) return;

    try {
        const { document, created } = await ensureWorkspace();
        if (created) {
            notification.success('Workspace created to receive summary');
        }

        await summarizeSelection({
            text: text.trim(),
            sourceLanguage: resource.value.language || defaultLanguage.value,
            targetLanguage: await getLanguage(),
            targetDocId: document.id,
        });

        notification.success('Summarization execution created for selected text');
    } catch (error) {
        console.error('Failed to create summarize execution for selection', error);
        notification.error('Failed to create summarization execution');
    }
};

</script>

<style scoped>
.resource-layout.pdf-comparison {grid-template-columns: minmax(0,var(--pdf-share)) minmax(0,1fr); grid-template-rows:minmax(0,1fr);}

.extraction-review {
    container-type: inline-size;
    overflow: auto;
}
.review-grid {
    display: grid;
    grid-template-columns: var(--review-share) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    height: 100%;
    min-height: 340px;
}
.review-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 4px 12px;
    font-weight: 600;
}
.review-media {
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(300px, 1fr);
}
@container (max-width: 720px) {
    .review-grid:not(.review-media) {
        grid-template-columns: 1fr;
        grid-template-rows: minmax(220px, var(--review-share)) minmax(280px, 1fr);
    }
}

.resource-detail h1 {
    font-size: 1.5rem;
    font-weight: bold;
    margin-bottom: 1rem;
    margin-top: 0;
}

.resource-detail h2 {
    font-size: 1.25rem;
    font-weight: bold;
    margin-bottom: 0.5rem;
    margin-top: 0;
}

.resource-detail h3 {
    font-size: 1.125rem;
    font-weight: bold;
    margin-bottom: 0.5rem;
    margin-top: 0;
}

.resource-detail p {
    margin-bottom: 1rem;
}

.split-view-active {
    border-right: 2px solid var(--color-border);
}

.split-document-panel {
    border-left: 2px solid var(--color-accent);
    box-shadow: -4px 0 6px -1px rgba(0, 0, 0, 0.1);
}

@media (max-width: 1024px) {
    .split-view-active {
        border-right: none;
        border-bottom: 2px solid var(--color-border);
    }

    .split-document-panel {
        border-left: none;
        border-top: 2px solid var(--color-accent);
        box-shadow: 0 -4px 6px -1px rgba(0, 0, 0, 0.1);
    }
}

.drag-over {
    outline: 2px dashed #3b82f6;
    outline-offset: -2px;
    background-color: rgba(59, 130, 246, 0.1);
    border-radius: 8px;
    position: relative;
}

.drag-over::before {
    content: 'Drop documents here to open in split view';
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: #1d4ed8;
    color: white;
    padding: 12px 24px;
    border-radius: 8px;
    font-weight: 500;
    font-size: 14px;
    z-index: 10;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    pointer-events: none;
}

.ask-btn {
    margin-bottom: 1rem;
}

.chat-sidebar {
    min-width: 320px;
    max-width: 100vw;
    box-shadow: -2px 0 8px rgba(0, 0, 0, 0.04);
}
</style>

/* Selection menu styles */
.selection-menu {
position: fixed;
z-index: 10000;
background: white;
border: 1px solid rgba(0,0,0,0.08);
box-shadow: 0 6px 18px rgba(0,0,0,0.12);
border-radius: 6px;
padding: 6px 8px;
}
.selection-menu button {
background: transparent;
border: none;
padding: 6px 10px;
width: 100%;
text-align: left;
cursor: pointer;
}
.selection-menu button:hover {
background: rgba(0,0,0,0.04);
}
