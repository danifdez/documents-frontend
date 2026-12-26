<template>
  <div class="min-h-screen flex items-center justify-center bg-surface p-5">
    <div class="w-full max-w-sm p-7 rounded-lg border border-border bg-surface-elevated shadow-sm">
      <div class="flex items-center justify-center mb-8">
        <img src="../assets/app-icon.svg" alt="" class="w-8 h-8" />
        <h1 class="ml-3 text-xl font-semibold text-text-primary tracking-tight">Documents</h1>
      </div>

      <form @submit.prevent="handleLogin" class="flex flex-col gap-4">
        <FormField label="Username" v-model="username" required placeholder="Enter your username" />
        <FormField label="Password" v-model="password" type="password" required placeholder="Enter your password" />

        <div v-if="errorMessage" role="alert" class="text-sm text-red-500 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
          {{ errorMessage }}
        </div>

        <Button type="submit" :disabled="isLoading">{{ isLoading ? 'Signing in...' : 'Sign in' }}</Button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getResponseError } from '../utils/errorDetails';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../store/authStore';
import Button from '../components/ui/Button.vue';
import FormField from '../components/ui/FormField.vue';

const router = useRouter();
const authStore = useAuthStore();

const username = ref('');
const password = ref('');
const errorMessage = ref('');
const isLoading = ref(false);

async function handleLogin() {
  if (isLoading.value) return;
  errorMessage.value = '';
  isLoading.value = true;
  try {
    await authStore.login(username.value, password.value);
    router.push('/');
  } catch (err: unknown) {
    errorMessage.value = getResponseError(err) || 'Invalid credentials';
  } finally {
    isLoading.value = false;
  }
}
</script>
