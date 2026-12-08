/** Normalized counted rows for portable views; hosts own HTTP envelope decoding. */
export type CollectionPage<Row> = Readonly<{
    items: readonly Row[];
    total: number;
}>;
