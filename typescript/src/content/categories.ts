export function contentCategories(content: {
    categories?: readonly string[] | undefined;
    category?: string | undefined;
}): string[] {
    return content.categories?.length
        ? [...content.categories]
        : content.category
          ? [content.category]
          : [];
}
