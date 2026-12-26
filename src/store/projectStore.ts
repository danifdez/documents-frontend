import { getErrorMessage } from '../utils/errorDetails';
import { defineStore } from 'pinia';
import { ref } from 'vue';
import apiClient from '../services/api';
import type { Project } from '../types/Project';

export const useProjectStore = defineStore('project', () => {
    const currentProject = ref<Project | null>(null);
    const error = ref<string | null>(null);
    const loading = ref<boolean>(false);

    let request = 0;
    const setCurrentProject = (project: Project | null) => {
        if (project) {
            if (!project.id) {
                console.error('Attempted to store a project without id:', project);
                return;
            }

            if (!project.name) {
                console.error('Attempted to store a project without name:', project);
                project.name = 'Unnamed Project';
            }
        }

        ++request;
        loading.value = false;
        currentProject.value = project;
    };

    const loadProject = async (id: string): Promise<void> => {
        if (!id) {
            error.value = 'Invalid project ID';
            return;
        }

        if (currentProject.value && String(currentProject.value.id) === String(id)) {
            return;
        }

        const generation = ++request;
        currentProject.value = null;
        loading.value = true;
        error.value = null;

        try {
            const response = await apiClient.get(`/projects/${id}`);

            if (generation !== request) return;
            if (!response.data) {
                throw new Error('No project data received from API');
            }

            if (!response.data.id || !response.data.name) {
                throw new Error('Invalid project data received');
            }

            currentProject.value = response.data;

        } catch (err: unknown) {
            if (generation !== request) return;
            error.value = getErrorMessage(err) || 'Failed to load project';
            currentProject.value = null;
        } finally {
            if (generation === request) loading.value = false;
        }
    };

    const clearCurrentProject = () => {
        setCurrentProject(null);
    };

    return {
        currentProject,
        error,
        loading,

        setCurrentProject,
        loadProject,
        clearCurrentProject
    };
});
