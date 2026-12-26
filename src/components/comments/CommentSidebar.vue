<template>
  <div
    ref="sidebar"
    class="comment-sidebar bg-surface-elevated rounded-2xl border border-border h-full flex flex-col"
  >
    <div v-if="comments.length" class="flex gap-1 p-2 border-b border-border" aria-label="Comment status">
      <button
        v-for="name in ['Open', 'Resolved', 'All']"
        :key="name"
        class="text-xs px-2 py-1 rounded-md hover:bg-surface-hover"
        :aria-pressed="filter === name"
        :class="filter === name ? 'bg-surface-hover text-accent font-medium' : 'text-text-muted'"
        @click="filter = name"
      >
        {{ name }}
      </button>
    </div>
    <p v-if="failure" class="text-xs text-red-500 px-3 py-1" role="alert">{{ failure }}</p>
    <div v-if="isLoading" class="flex items-center justify-center py-8">
      <LoadingSpinner size="sm" />
    </div>

    <div v-else-if="error" class="flex items-center justify-center py-8 px-4">
      <div class="text-center">
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          class="h-8 w-8 text-red-400 mx-auto mb-2"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="1.5"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <p class="text-sm text-red-500 font-medium">Error loading comments</p>
        <button class="btn-secondary mt-2" @click="loadComments(entityId, entityType)">Retry</button>
      </div>
    </div>

    <div v-else-if="comments.length === 0" class="flex items-center justify-center py-10 px-4">
      <div class="text-center">
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          class="h-8 w-8 text-text-muted mx-auto mb-2"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="1.5"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
          />
        </svg>
        <p class="text-sm text-text-muted">No comments yet</p>
      </div>
    </div>

    <div v-else class="flex-1 overflow-y-auto">
      <p v-if="!sortedComments.length" class="text-center text-text-muted text-sm py-5">
        No {{ filter.toLowerCase() }} comments
      </p>
      <div
        v-for="comment in sortedComments"
        :key="comment.id"
        :id="`comment-${comment.id}`"
        class="relative group border-b border-border-light last:border-b-0 px-4 py-3 transition-colors hover:bg-surface-hover cursor-pointer"
        :class="{
          'bg-amber-50 dark:bg-amber-900/30': highlightedCommentId === comment.id,
          'ml-5 border-l border-border': comment.parentId,
        }"
      >
        <p
          v-if="comment.quote"
          class="line-clamp-2 text-xs text-text-muted border-l-2 border-accent pl-2 mb-2"
        >
          <strong v-if="comment.sourcePage">p. {{ comment.sourcePage }} · </strong
          ><strong v-else-if="comment.sourceTime != null">{{ formatTime(comment.sourceTime) }} · </strong
          >{{ comment.quote }}
        </p>
        <div class="flex justify-between items-start gap-2 mb-1.5">
          <button
            type="button"
            class="after:absolute after:inset-0 after:content-[''] flex-1 text-left text-text-primary text-sm leading-relaxed whitespace-pre-wrap break-words"
            @click="handleCommentClick(comment)"
          >
            {{ comment.content }}
          </button>
          <div
            class="flex items-center gap-0.5 relative z-10 flex-shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
          >
            <button
              @click.stop="editComment(comment)"
              class="p-1 text-text-muted hover:text-accent rounded transition-colors cursor-pointer"
              title="Edit"
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                class="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>
            </button>
            <button
              @click.stop="deleteComment(comment)"
              class="p-1 text-text-muted hover:text-red-500 rounded transition-colors cursor-pointer"
              title="Delete"
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                class="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          </div>
        </div>
        <div class="flex items-center gap-1.5 text-[11px] text-text-muted">
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            class="h-3 w-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span class="truncate">{{ formatDate(comment.createdAt) }}</span>
          <div v-if="!comment.parentId" class="relative z-10 ml-auto flex gap-2 text-xs">
            <button v-if="!comment.resolvedAt" class="hover:text-accent" @click="replyId = comment.id">
              Reply
            </button>
            <button :disabled="busy" class="hover:text-accent" @click="submit(comment, false)">
              {{ comment.resolvedAt ? 'Reopen' : 'Resolve' }}
            </button>
          </div>
        </div>
        <form
          v-if="replyId === comment.id && !comment.resolvedAt"
          class="relative z-10 pt-2"
          @submit.prevent="submit(comment, true)"
        >
          <textarea
            v-model="drafts[comment.id]"
            aria-label="Reply"
            class="w-full border border-border rounded-md bg-surface p-2 text-sm"
            rows="2"
            placeholder="Write a reply…"
            @keydown.esc="replyId = null"
          />
          <div class="flex justify-end gap-3 text-xs">
            <button type="button" @click="replyId = null">Cancel</button
            ><button class="text-accent" :disabled="busy || !drafts[comment.id]?.trim()">Send reply</button>
          </div>
        </form>
      </div>
    </div>

    <CommentEditModal
      v-model:show="showEditModal"
      :comment="currentEditComment"
      @save="handleEditSave"
      @cancel="handleEditCancel"
    />

    <!-- Confirm Modal -->
    <ConfirmModal
      :is-open="showDeleteCommentModal"
      title="Delete Comment"
      :message="`Are you sure you want to delete this comment${comments.some((c) => c.parentId === commentToDelete?.id) ? ' and its replies' : ''}: &quot;${commentToDelete?.content.substring(0, 30)}${commentToDelete?.content.length > 30 ? '...' : ''}&quot;?`"
      confirm-text="Delete"
      cancel-text="Cancel"
      confirm-variant="danger"
      @confirm="handleDeleteCommentConfirm"
      @cancel="handleDeleteCommentCancel"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, watch, ref } from 'vue';
import { sessionKey } from '../../composables/useWorkbench';
import api from '../../services/api';
import { formatTime } from '../../services/resources/mediaTime';
import LoadingSpinner from '../ui/LoadingSpinner.vue';
import { useCommentList } from '../../services/comments/useCommentList';
import { useCommentUpdate } from '../../services/comments/useCommentUpdate';
import { useCommentDelete } from '../../services/comments/useCommentDelete';
import CommentEditModal from './CommentEditModal.vue';
import ConfirmModal from '../ui/ConfirmModal.vue';

const props = defineProps({
  docId: {
    type: String,
    required: false,
  },
  resourceId: {
    type: String,
    required: false,
  },
});

const emit = defineEmits([
  'source',
  'comment-added',
  'comment-clicked',
  'comment-updated',
  'comment-deleted',
]);

const { comments, error, isLoading, loadComments } = useCommentList();
const { updateComment } = useCommentUpdate();
const { deleteComment: deleteCommentAPI } = useCommentDelete();

// Determine which ID to use
const entityId = computed(() => props.docId || props.resourceId);
const entityType = computed(() => (props.docId ? 'doc' : 'resource'));

// Confirm Modal state
const showDeleteCommentModal = ref(false);
const commentToDelete = ref(null);

const sidebar = ref(null);
const filter = ref('Open');
const failure = ref('');
const replyId = ref(null);
const drafts = ref({});
// A reply belongs to one account and one document or resource, even in split view.
const replyKey = computed(() => sessionKey() + '-replies-' + entityType.value + '-' + entityId.value);
function restoreReplies() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(replyKey.value) || '{}');
    drafts.value = saved.drafts || {};
    replyId.value = saved.replyId ?? null;
  } catch { /* Drafts are optional when storage is disabled. */ }
}
restoreReplies();
watch([drafts, replyId], () => {
  try {
    if (Object.values(drafts.value).some(Boolean)) {
      sessionStorage.setItem(replyKey.value, JSON.stringify({ drafts: drafts.value, replyId: replyId.value }));
    } else sessionStorage.removeItem(replyKey.value);
  } catch { /* Keep editing in memory. */ }
}, { deep: true });
const busy = ref(false);
const sortedComments = computed(() => {
  const ordered = [...comments.value].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const replies = new Map();
  for (const item of ordered) {
    if (!item.parentId) continue;
    if (!replies.has(item.parentId)) replies.set(item.parentId, []);
    replies.get(item.parentId).push(item);
  }
  return ordered
    .filter(
      (c) =>
        !c.parentId && (filter.value === 'All' || Boolean(c.resolvedAt) === (filter.value === 'Resolved')),
    )
    .flatMap((c) => [c, ...(replies.get(c.id) || [])]);
});
async function submit(comment, reply) {
  if (busy.value) return;
  busy.value = true;
  failure.value = '';
  try {
    const { data } = await api.post(
      '/comments/' + comment.id + (reply ? '/replies' : '/resolution'),
      reply ? { content: drafts.value[comment.id].trim() } : { resolved: !comment.resolvedAt },
    );
    if (!comments.value.includes(comment)) return;
    if (reply) {
      comments.value.push(data);
      delete drafts.value[comment.id];
      replyId.value = null;
      highlightComment(data.id);
    } else {
      comment.resolvedAt = data.resolvedAt;
    }
  } catch {
    failure.value = 'Could not save your change. Please retry.';
  } finally {
    busy.value = false;
  }
}

const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleString();
};

const highlightedCommentId = ref(null);

const highlightComment = (commentId) => {
  if (!sortedComments.value.some((c) => String(c.id) === String(commentId))) filter.value = 'All';
  highlightedCommentId.value = commentId;

  setTimeout(() => {
    const commentEl = sidebar.value?.querySelector(`#comment-${commentId}`);
    if (commentEl) {
      commentEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    setTimeout(() => {
      highlightedCommentId.value = null;
    }, 3000);
  }, 100);
};

const handleCommentClick = (comment) => {
  const root = comment.parentId ? comments.value.find((c) => c.id === comment.parentId) : comment;
  if (!root) return;
  highlightComment(comment.id);
  if (root.sourcePage || root.sourceTime != null) emit('source', root);
  else emit('comment-clicked', root.id);
};

const showEditModal = ref(false);
const currentEditComment = ref(null);

const editComment = (comment) => {
  currentEditComment.value = comment;
  showEditModal.value = true;
};

const handleEditSave = async (newContent) => {
  if (currentEditComment.value && newContent.trim() !== currentEditComment.value.content) {
    try {
      const updatedComment = await updateComment(currentEditComment.value.id, newContent);
      const index = comments.value.findIndex((c) => c.id === currentEditComment.value.id);
      if (index !== -1) {
        comments.value[index].content = newContent;
      }

      emit('comment-updated', updatedComment);
    } catch (error) {
      failure.value='Could not update comment. Please retry.';
      console.error('Error updating comment:', error);
      return;
    }
  }

  showEditModal.value = false;
  currentEditComment.value = null;
};

const handleEditCancel = () => {
  showEditModal.value = false;
  currentEditComment.value = null;
};

const deleteComment = async (comment) => {
  commentToDelete.value = comment;
  showDeleteCommentModal.value = true;
};

const handleDeleteCommentConfirm = async () => {
  const comment = commentToDelete.value;
  showDeleteCommentModal.value = false;

  if (!comment) return;

  try {
    await deleteCommentAPI(comment.id);
    const index = comments.value.findIndex((c) => c.id === comment.id);
    if (index !== -1) {
      comments.value = comments.value.filter((c) => c.id !== comment.id && c.parentId !== comment.id);
    }

    emit('comment-deleted', comment.id);
  } catch (error) {
    failure.value='Could not remove comment. Please retry.';
    console.error('Error deleting comment:', error);
  } finally {
    commentToDelete.value = null;
  }
};

const handleDeleteCommentCancel = () => {
  showDeleteCommentModal.value = false;
  commentToDelete.value = null;
};

defineExpose({
  highlightComment,
  reload: () => loadComments(entityId.value, entityType.value),
});

onMounted(() => {
  if (entityId.value) {
    loadComments(entityId.value, entityType.value);
  }
});

watch(
  () => [props.docId, props.resourceId],
  () => {
    drafts.value = {};
    filter.value = 'Open';
    replyId.value = null;
    failure.value = '';
    restoreReplies();
    if (entityId.value) {
      loadComments(entityId.value, entityType.value);
    }
  },
);
</script>
