import { ref } from "vue";
import apiClient from "../api";

export function useCommentList() {
    const comments = ref<{ id: string; quote?: string; sourcePage?:number|null;sourceTime?:number|null }[]>([]);
    const error = ref(null);
    const isLoading = ref(false);

    let request = 0;
    const loadComments = async (entityId: string, entityType: 'doc' | 'resource' = 'doc') => {
        const current = ++request;
        error.value = null;
        isLoading.value = true;
        try {
            const endpoint = entityType === 'doc'
                ? `/comments/doc/${entityId}`
                : `/comments/resource/${entityId}`;
            const response = await apiClient.get(endpoint);
            if(current !== request) return;
            comments.value = response.data;
            return comments.value;
        } catch (err) {
            if(current === request) error.value = err;
        } finally {
            if(current === request) isLoading.value = false;
        }
    };

    return {
        comments,
        error,
        isLoading,
        loadComments,
    };
}
