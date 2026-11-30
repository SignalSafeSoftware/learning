import { useEffect, useState } from 'react';
import type { CategoryRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import type { CategoriesClient } from './CategoriesPage.js';

const PAGE_SIZE = 100;
const MAX_PAGE = 10000;
export function useCategoryOptions(api: Pick<CategoriesClient, 'categories'>) {
    const [categories, setCategories] = useState<CategoryRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    const requestInputs1 = [api, retry] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setLoading(true);
        setFailed(false);
    }
    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            const result: CategoryRecord[] = [];
            for (let page = 0; page <= MAX_PAGE; page++) {
                const response = await api.categories(
                    {
                        page,
                        pageSize: PAGE_SIZE,
                        sort: [{ column: 'name', direction: 'asc' }],
                        filters: [],
                    },
                    controller.signal,
                );
                result.push(...response.items);
                if (!response.items.length || result.length >= response.total) break;
            }
            if (!controller.signal.aborted) setCategories(result);
        }
        void load()
            .catch(() => {
                if (!controller.signal.aborted) setFailed(true);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [api, retry]);
    return { categories, loading, failed, setRetry };
}
