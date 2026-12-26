<template>
  <div class="h-screen bg-surface-elevated">
    <header class="flex items-center px-6 h-14 gap-3 border-b border-border font-semibold">
      <img src="../../src/assets/app-icon.svg" width="30" height="30" alt=""> Documents
    </header>
    <main>
      <PageHeader :title="states ? 'Interface states' : 'Desktop UI'" divider/>
      <section v-if="states">
        <article><h2>Loading</h2><LoadingSpinner size="lg"/><p class="text-center text-text-muted">Loading projects…</p></article>
        <article><h2>No results</h2><EmptyState icon="search" title="No projects match your search" description="Try a different name or clear the filters."/></article>
        <article><h2>Error</h2><div class="flex items-center justify-between bg-surface border border-border rounded-lg p-4" role="alert">
          <div><strong>Could not load projects</strong><p class="text-text-muted">Check your connection.</p></div>
          <Button variant="secondary">Retry</Button>
        </div></article>
        <article><h2>Confirmation</h2><div class="border border-border rounded-lg p-5 space-y-3">
          <h3 class="text-base font-semibold">Discard changes?</h3>
          <p>Unsaved edits will be lost.</p>
          <div class="flex gap-2 justify-end"><Button variant="secondary">Keep editing</Button><Button variant="danger">Discard</Button></div>
        </div></article>
      </section>
      <section v-else>
        <article><h2>Typography</h2>
          <h3 class="page-title">Project overview</h3><div class="text-lg font-semibold">Recent files</div>
          <p class="text-base">Read the original document.</p><p class="text-sm text-text-muted">Updated 12 Jun</p>
        </article>
        <article><h2>Color</h2>
          <div class="flex gap-5">
            <div v-for="(token,label) in palette" :key="label" class="text-sm font-medium">
              <div class="swatch" :style="{background:token}"/>{{label}}
            </div>
          </div>
        </article>
        <article><h2>Actions</h2>
          <div class="flex gap-3 mb-5"><Button>Save</Button><Button variant="secondary">Cancel</Button><Button variant="danger">Delete</Button></div>
          <input type="search" placeholder="Find a project" class="input-field" aria-label="Find a project">
          <label class="flex gap-2 mt-4"><input type="checkbox" checked> Include subfolders</label>
        </article>
        <article><h2>Feedback</h2>
          <div class="flex items-center gap-3"><Badge variant="accent">Saved</Badge><LoadingSpinner size="sm"/>Syncing</div>
          <div class="flex gap-3 items-center my-6"><Badge variant="warning">Offline</Badge> Changes are saved on this device.</div>
          <div class="flex gap-3 items-center"><span class="text-red-500">Upload failed</span><Button variant="secondary">Retry</Button></div>
        </article>
      </section>
    </main>
  </div>
</template>
<script setup lang="ts">
import PageHeader from '../../src/components/ui/PageHeader.vue';
import Badge from '../../src/components/ui/Badge.vue';
import EmptyState from '../../src/components/ui/EmptyState.vue';
import Button from '../../src/components/ui/Button.vue';
import LoadingSpinner from '../../src/components/ui/LoadingSpinner.vue';
const states=location.search.includes('states');
const palette={Canvas:'var(--color-surface-elevated)',Surface:'var(--color-surface)',Ink:'var(--color-text-primary)',Action:'var(--color-accent)',Selected:'var(--color-accent-subtle)',Danger:'var(--color-red-500)'};
</script>
<style scoped>
main{padding:3rem 7vw;}
section{display:grid;grid-template-columns:1fr 1fr;column-gap:5vw;row-gap:2rem}
article{min-width:0;padding:1.75rem 0;border-top:1px solid var(--color-border);min-height:16rem;font-size:1rem}
h2{font-size:1.35rem;font-weight:600;margin-bottom:1.6rem}
.swatch{width:4.5rem;height:4.5rem;border:1px solid var(--color-border);border-radius:.5rem;margin-bottom:.6rem}
</style>
