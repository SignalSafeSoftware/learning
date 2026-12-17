import type { SimulatorPageLibrary } from '../simulators/SimulatorPagesPicker.js';
import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import type { TableQuery } from '@signalsafe/data-table/configuration';
import type { LessonImageLibrary } from '../lessons/editor/ImageAssetPicker.js';
import type { OutcomesClient } from './OutcomesPage.js';
import type { CategoriesClient } from './CategoriesPage.js';
import type {
    StaffContentEntry,
    StaffCourseDependency,
    StaffCoursePreview,
    StaffDraftRecord,
    StaffDraftSave,
    StaffDraftFreeze,
    EmptyContentRequest,
    StaffLessonPreview,
    StaffLessonCategories,
    StaffScenarioPreview,
    StaffSimulatorPreview,
    StaffSimulatorConfiguration,
} from '@signalsafe/learning-core/contracts/authoring/types';

/** The content pages own presentation; each realm owns transport and authorization. */
export interface ContentClient extends CategoriesClient, OutcomesClient {
    lessonImages: LessonImageLibrary;
    pageLibrary?: SimulatorPageLibrary;
    scenarios: { preview(id: string, signal?: AbortSignal): Promise<StaffScenarioPreview> };
    simulators: {
        preview(id: string, signal?: AbortSignal): Promise<StaffSimulatorPreview>;
        configuration(signal?: AbortSignal): Promise<StaffSimulatorConfiguration>;
    };
    contentPage(
        kind: StaffContentEntry['kind'],
        query: TableQuery,
        signal?: AbortSignal,
    ): Promise<CollectionPage<StaffContentEntry>>;
    authoringDraft(id: string, signal?: AbortSignal): Promise<StaffDraftRecord>;
    saveAuthoringDraft(
        id: string,
        body: StaffDraftSave,
        signal?: AbortSignal,
    ): Promise<StaffDraftRecord>;
    freezeAuthoringDraft(
        id: string,
        body: StaffDraftFreeze,
        signal?: AbortSignal,
    ): Promise<StaffDraftRecord>;
    executeAuthoringDraft(
        id: string,
        body: EmptyContentRequest,
        signal?: AbortSignal,
    ): Promise<StaffDraftRecord>;
    courseDependency(
        kind: StaffCourseDependency['step_type'],
        id: string,
        signal?: AbortSignal,
    ): Promise<StaffCourseDependency>;
    coursePreview(id: string, signal?: AbortSignal): Promise<StaffCoursePreview>;
    lessonPreview(id: string, signal?: AbortSignal): Promise<StaffLessonPreview>;
    lessonCategories(id: string, signal?: AbortSignal): Promise<StaffLessonCategories>;
}

export class ContentHttpError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        message: string,
    ) {
        super(message);
        this.name = 'ContentHttpError';
    }
}
