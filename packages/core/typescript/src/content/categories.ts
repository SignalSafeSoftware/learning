export function contentCategories(content: {
    categories?: readonly string[] | undefined;
    category?: string | undefined;
}): string[] {
    if (content.categories?.length) return [...content.categories];
    if (content.category) return [content.category];
    return [];
}
