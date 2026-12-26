<template>
  <div class="h-full overflow-y-auto bg-surface-elevated md:grid md:grid-cols-[clamp(220px,20vw,340px)_minmax(0,1fr)]">
    <aside class="p-5 bg-surface border-r border-border">
      <h1 class="page-title mb-5">Administration</h1>
      <SegmentedControl vertical v-model="activeTab" :options="[{value:'users',label:'Users'},{value:'groups',label:'Groups'}]" />
    </aside>
    <div class="p-6 min-w-0">
    <!-- ═══ USERS TAB ═══ -->
    <div v-if="activeTab === 'users' && !showCreateModal && !editingUser">
      <ListToolbar title="Users" heading="h1" :count="visibleUsers.length" placeholder="Search users or groups" v-model="userQuery">
        <Button @click="showCreateModal = true">Create User</Button>
      </ListToolbar>

      <div v-if="isLoading" class="text-text-muted text-sm">Loading users...</div>

      <p v-else-if="!visibleUsers.length" class="text-text-muted">No matching users</p>
      <div v-else class="border border-border rounded-lg overflow-auto">
        <table class="w-full">
          <thead class="bg-surface">
            <tr class="text-left text-xs font-medium text-text-muted uppercase tracking-wider">
              <th class="px-4 py-3">Username</th>
              <th class="px-4 py-3">Display Name</th>
              <th class="px-4 py-3">Group</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">Permissions</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="u in visibleUsers" :key="u.id" class="hover:bg-surface-hover transition-colors">
              <td class="px-4 py-3 text-sm text-text-primary font-medium">{{ u.username }}</td>
              <td class="px-4 py-3 text-sm text-text-secondary">{{ u.displayName || '-' }}</td>
              <td class="px-4 py-3 text-sm text-text-secondary">{{ getGroupName(u.groupId) }}</td>
              <td class="px-4 py-3">
                <span class="px-2 py-0.5 rounded-full text-xs font-medium"
                  :class="u.active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'">
                  {{ u.active ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td class="px-4 py-3 text-xs text-text-muted">
                {{ formatPermissions(u.permissions) }}
              </td>
              <td class="px-4 py-3 text-right">
                <button @click="editUser(u)" class="text-sm text-accent hover:underline cursor-pointer mr-3">Edit</button>
                <button v-if="u.active" @click="deactivateUser(u.id)" class="text-sm text-red-500 hover:underline cursor-pointer">Deactivate</button>
                <button v-else @click="activateUser(u.id)" class="text-sm text-green-600 hover:underline cursor-pointer">Activate</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ═══ GROUPS TAB ═══ -->
    <div v-if="activeTab === 'groups' && !showGroupModal && !editingGroup">
      <ListToolbar title="Permission Groups" heading="h1" :count="visibleGroups.length" placeholder="Search groups" v-model="groupQuery">
        <Button @click="showGroupModal = true">Create Group</Button>
      </ListToolbar>

      <div v-if="isLoadingGroups" class="text-text-muted text-sm">Loading groups...</div>

      <div v-else-if="groups.length === 0" class="text-text-muted text-sm">
        No groups created yet. Groups let you define a set of permissions and assign them to multiple users at once.
      </div>

      <p v-else-if="!visibleGroups.length" class="text-text-muted">No matching groups</p>
      <div v-else class="grid gap-4">
        <div v-for="g in visibleGroups" :key="g.id"
          class="border border-border rounded-lg p-4 hover:bg-surface-hover transition-colors">
          <div class="flex items-start justify-between mb-2">
            <div>
              <h3 class="text-sm font-medium text-text-primary">{{ g.name }}</h3>
              <p v-if="g.description" class="text-xs text-text-muted mt-0.5">{{ g.description }}</p>
            </div>
            <div class="flex gap-2">
              <button @click="editGroup(g)" class="text-sm text-accent hover:underline cursor-pointer">Edit</button>
              <button @click="removeGroup(g.id)" class="text-sm text-red-500 hover:underline cursor-pointer">Delete</button>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5 mt-2">
            <span v-for="perm in enabledPermissions(g.permissions)" :key="perm"
              class="px-2 py-0.5 rounded-full text-xs bg-accent/10 text-accent">
              {{ perm }}
            </span>
            <span v-if="enabledPermissions(g.permissions).length === 0" class="text-xs text-text-muted">No permissions</span>
          </div>
          <div class="text-xs text-text-muted mt-2">
            {{ countUsersInGroup(g.id) }} user{{ countUsersInGroup(g.id) !== 1 ? 's' : '' }}
          </div>
        </div>
      </div>
    </div>

    <!-- ═══ CREATE / EDIT USER MODAL ═══ -->
    <div v-if="showCreateModal || editingUser" class="max-w-4xl" @click.self="closeModal"
        @keydown.esc.stop="closeModal">
      <div class="w-full">
        <h2 class="text-lg font-semibold text-text-primary mb-4">
          {{ editingUser ? 'Edit User' : 'Create User' }}
        </h2>

        <form @submit.prevent="submitForm" class="flex flex-col gap-4">
          <div v-if="!editingUser">
            <FormField label="Username" v-model="form.username" required />
          </div>

          <FormField :label="editingUser ? 'New Password (leave empty to keep)' : 'Password'" v-model="form.password" type="password" :required="!editingUser" />

          <FormField label="Display Name" v-model="form.displayName" />

          <div>
            <label :for="`${formId}-group-id`" class="block text-sm font-medium text-text-secondary mb-2">Group</label>
            <select :id="`${formId}-group-id`" v-model="form.groupId"
              class="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text-primary text-sm focus:outline-none focus:ring-1 focus:ring-accent">
              <option :value="null">No group (manual permissions)</option>
              <option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</option>
            </select>
          </div>

          <div v-if="!form.groupId">
            <div class="block text-sm font-medium text-text-secondary mb-2">Permissions</div>
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <label v-for="perm in allPermissions" :key="perm" class="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
                <input type="checkbox" v-model="form.permissions[perm]" class="rounded border-border accent-accent" />
                {{ perm }}
              </label>
            </div>
          </div>

          <div v-if="form.groupId" class="text-xs text-text-muted bg-surface-elevated rounded-lg px-3 py-2">
            Permissions are managed by the group. Assigned: {{ formatPermissions(getGroupPermissions(form.groupId)) }}
          </div>

          <div v-if="formError" class="text-sm text-red-500 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
            {{ formError }}
          </div>

          <div class="flex gap-3 mt-4 border-t border-border pt-4">
            <button type="button" @click="closeModal"
              class="px-4 py-2 rounded-lg border border-border text-sm text-text-secondary hover:bg-surface-hover transition-colors cursor-pointer">
              Cancel
            </button>
            <button type="submit" :disabled="isSubmitting"
              class="px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-50 cursor-pointer">
              {{ isSubmitting ? 'Saving...' : (editingUser ? 'Save Changes' : 'Create User') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- ═══ CREATE / EDIT GROUP MODAL ═══ -->
    <div v-if="showGroupModal || editingGroup" class="max-w-4xl" @click.self="closeGroupModal"
        @keydown.esc.stop="closeGroupModal">
      <div class="w-full">
        <h2 class="text-lg font-semibold text-text-primary mb-4">
          {{ editingGroup ? 'Edit Group' : 'Create Group' }}
        </h2>

        <form @submit.prevent="submitGroupForm" class="flex flex-col gap-4">
          <FormField label="Name" v-model="groupForm.name" required />
          <FormField label="Description" v-model="groupForm.description" />

          <div>
            <div class="block text-sm font-medium text-text-secondary mb-2">Permissions</div>
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <label v-for="perm in allPermissions" :key="perm" class="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
                <input type="checkbox" v-model="groupForm.permissions[perm]" class="rounded border-border accent-accent" />
                {{ perm }}
              </label>
            </div>
          </div>

          <div v-if="editingGroup" class="text-xs text-text-muted bg-surface-elevated rounded-lg px-3 py-2">
            Updating permissions will apply to all {{ countUsersInGroup(editingGroup.id) }} user{{ countUsersInGroup(editingGroup.id) !== 1 ? 's' : '' }} in this group.
          </div>

          <div v-if="groupFormError" class="text-sm text-red-500 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
            {{ groupFormError }}
          </div>

          <div class="flex gap-3 mt-4 border-t border-border pt-4">
            <button type="button" @click="closeGroupModal"
              class="px-4 py-2 rounded-lg border border-border text-sm text-text-secondary hover:bg-surface-hover transition-colors cursor-pointer">
              Cancel
            </button>
            <button type="submit" :disabled="isGroupSubmitting"
              class="px-4 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent/90 transition-colors disabled:opacity-50 cursor-pointer">
              {{ isGroupSubmitting ? 'Saving...' : (editingGroup ? 'Save Changes' : 'Create Group') }}
            </button>
          </div>
        </form>
      </div>
    </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getResponseError } from '../utils/errorDetails';
import Button from '../components/ui/Button.vue';
import SegmentedControl from '../components/ui/SegmentedControl.vue';
import ListToolbar from '../components/ui/ListToolbar.vue';
import { computed, useId, ref, onMounted, reactive, watch } from 'vue';
import FormField from '../components/ui/FormField.vue';
import { useUsers, type User, type UserPayload } from '../services/users/useUsers';
import { usePermissionGroups, type PermissionGroup } from '../services/permission-groups/usePermissionGroups';

const formId = useId();

const { fetchUsers, createUser, updateUser, deleteUser } = useUsers();
const { fetchGroups, createGroup, updateGroup, deleteGroup } = usePermissionGroups();

const allPermissions = [
  // AI features
  'ask', 'summarize', 'translate', 'entity-extraction',
  'key-points', 'keywords',
  // Core data
  'projects', 'documents', 'upload', 'export', 'write', 'delete',
  // Features
  'canvas', 'datasets',
  'timelines', 'knowledge-base', 'bibliography', 'relationships',
  // Administration
  'user-management',
];

const activeTab = ref<'users' | 'groups'>('users');
watch(activeTab, () => {
  closeModal();
  closeGroupModal();
});

// ── Users state ──
const users = ref<User[]>([]);
const isLoading = ref(false);
const showCreateModal = ref(false);
const editingUser = ref<User | null>(null);
const isSubmitting = ref(false);
const formError = ref('');

const form = reactive({
  username: '',
  password: '',
  displayName: '',
  groupId: null as number | null,
  permissions: {} as Record<string, boolean>,
});

// ── Groups state ──
const groups = ref<PermissionGroup[]>([]);
const userQuery=ref('');
const groupQuery=ref('');
const visibleUsers=computed(()=>users.value.filter(user=>
  [user.username,user.displayName,getGroupName(user.groupId)].some(value=>
    value?.toLowerCase().includes(userQuery.value.trim().toLowerCase()))));
const visibleGroups=computed(()=>groups.value.filter(group=>
  [group.name,group.description].some(value=>
    value?.toLowerCase().includes(groupQuery.value.trim().toLowerCase()))));
const isLoadingGroups = ref(false);
const showGroupModal = ref(false);
const editingGroup = ref<PermissionGroup | null>(null);
const isGroupSubmitting = ref(false);
const groupFormError = ref('');

const groupForm = reactive({
  name: '',
  description: '',
  permissions: {} as Record<string, boolean>,
});

// ── Helpers ──

function getGroupName(groupId: number | null): string {
  if (!groupId) return '-';
  const g = groups.value.find((g) => g.id === groupId);
  return g ? g.name : '-';
}

function getGroupPermissions(groupId: number | null): Record<string, boolean> {
  if (!groupId) return {};
  const g = groups.value.find((g) => g.id === groupId);
  return g ? g.permissions : {};
}

function enabledPermissions(perms: Record<string, boolean>): string[] {
  return Object.entries(perms).filter(([, v]) => v).map(([k]) => k);
}

function countUsersInGroup(groupId: number): number {
  return users.value.filter((u) => u.groupId === groupId).length;
}

function formatPermissions(perms: Record<string, boolean>): string {
  const enabled = enabledPermissions(perms);
  if (enabled.length === 0) return 'None';
  if (enabled.length === allPermissions.length) return 'All';
  return enabled.join(', ');
}

// ── Users CRUD ──

function resetForm() {
  form.username = '';
  form.password = '';
  form.displayName = '';
  form.groupId = null;
  form.permissions = {};
  allPermissions.forEach((p) => (form.permissions[p] = false));
  formError.value = '';
}

function closeModal() {
  showCreateModal.value = false;
  editingUser.value = null;
  resetForm();
}

function editUser(u: User) {
  editingUser.value = u;
  form.username = u.username;
  form.password = '';
  form.displayName = u.displayName || '';
  form.groupId = u.groupId;
  form.permissions = { ...u.permissions };
}

async function loadUsers() {
  isLoading.value = true;
  try {
    users.value = await fetchUsers();
  } catch (err: unknown) {
    console.error('Failed to load users:', err);
  } finally {
    isLoading.value = false;
  }
}

async function submitForm() {
  isSubmitting.value = true;
  formError.value = '';

  try {
    const payload: UserPayload = {
      displayName: form.displayName,
      groupId: form.groupId,
    };
    if (!form.groupId) {
      payload.permissions = form.permissions;
    }
    if (form.password) payload.password = form.password;

    if (editingUser.value) {
      await updateUser(editingUser.value.id, payload);
    } else {
      payload.username = form.username;
      payload.password = form.password;
      await createUser(payload);
    }
    closeModal();
    await loadUsers();
  } catch (err: unknown) {
    formError.value = getResponseError(err) || 'Operation failed';
  } finally {
    isSubmitting.value = false;
  }
}

async function deactivateUser(id: number) {
  await deleteUser(id);
  await loadUsers();
}

async function activateUser(id: number) {
  await updateUser(id, { active: true });
  await loadUsers();
}

// ── Groups CRUD ──

function resetGroupForm() {
  groupForm.name = '';
  groupForm.description = '';
  groupForm.permissions = {};
  allPermissions.forEach((p) => (groupForm.permissions[p] = false));
  groupFormError.value = '';
}

function closeGroupModal() {
  showGroupModal.value = false;
  editingGroup.value = null;
  resetGroupForm();
}

function editGroup(g: PermissionGroup) {
  editingGroup.value = g;
  groupForm.name = g.name;
  groupForm.description = g.description || '';
  groupForm.permissions = {};
  allPermissions.forEach((p) => (groupForm.permissions[p] = !!g.permissions[p]));
}

async function loadGroups() {
  isLoadingGroups.value = true;
  try {
    groups.value = await fetchGroups();
  } catch (err: unknown) {
    console.error('Failed to load groups:', err);
  } finally {
    isLoadingGroups.value = false;
  }
}

async function submitGroupForm() {
  isGroupSubmitting.value = true;
  groupFormError.value = '';

  try {
    const payload = {
      name: groupForm.name,
      description: groupForm.description,
      permissions: groupForm.permissions,
    };
    if (editingGroup.value) {
      await updateGroup(editingGroup.value.id, payload);
    } else {
      await createGroup(payload);
    }
    closeGroupModal();
    await Promise.all([loadGroups(), loadUsers()]);
  } catch (err: unknown) {
    groupFormError.value = getResponseError(err) || 'Operation failed';
  } finally {
    isGroupSubmitting.value = false;
  }
}

async function removeGroup(id: number) {
  await deleteGroup(id);
  await Promise.all([loadGroups(), loadUsers()]);
}

// ── Init ──

onMounted(async () => {
  resetForm();
  resetGroupForm();
  await Promise.all([loadUsers(), loadGroups()]);
});
</script>
