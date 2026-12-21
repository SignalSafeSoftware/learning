import { createContext } from 'react';

export interface StaffDetailBreadcrumb {
    label: string;
    path: string;
    onBack: () => void;
    collectionPath?: string;
    view?: string;
}
export const StaffDetailBreadcrumbContext = createContext<
    ((detail: StaffDetailBreadcrumb | undefined) => void) | undefined
>(undefined);
