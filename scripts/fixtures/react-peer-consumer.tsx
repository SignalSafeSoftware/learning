import { useRef, type ComponentProps } from "react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ScenarioGraphTabs } from "@signalsafe/learning-react/scenarios/ScenarioGraphTabs";
import {
  AuthoringHostContext,
  useAuthoringHost,
  type AuthoringHost,
} from "@signalsafe/learning-react/authoring/AuthoringHost";
import {
  LearningAppearanceContext,
  useLearningAppearance,
} from "@signalsafe/learning-react/authoring/LearningAppearance";

beforeAll(() =>
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  ),
);
afterAll(() => vi.unstubAllGlobals());
afterEach(cleanup);

function HostProbe() {
  const host = useAuthoringHost();
  const appearance = useLearningAppearance();
  return (
    <button onClick={() => host.navigate("/courses/next")}>
      {host.location.pathname}:{appearance.colorScheme}
    </button>
  );
}

it("retains shared authoring and appearance providers through a packed React consumer", () => {
  const navigate = vi.fn();
  const host: AuthoringHost = {
    location: { pathname: "/courses", search: "", hash: "" },
    navigate,
    renderLink: (path, children) => <a href={path}>{children}</a>,
    renderUnsavedChanges: () => null,
  };
  render(
    <AuthoringHostContext.Provider value={host}>
      <LearningAppearanceContext.Provider value={{ colorScheme: "dark" }}>
        <HostProbe />
      </LearningAppearanceContext.Provider>
    </AuthoringHostContext.Provider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "/courses:dark" }));
  expect(navigate).toHaveBeenCalledExactlyOnceWith("/courses/next");
});

it("preserves controlled scenario views, authored panels and JSON actions", () => {
  const changed = vi.fn();
  const props = {
    properties: <p>Authored properties</p>,
    canvas: <p>Canvas content</p>,
    json: <textarea aria-label="Definition" defaultValue="saved definition" />,
    jsonActions: <button>Validate definition</button>,
    onViewChange: changed,
  };
  const view = render(<ScenarioGraphTabs {...props} view="properties" />);
  expect(screen.getByRole("tab", { name: "Settings" }).getAttribute("aria-selected")).toBe("true");
  fireEvent.click(screen.getByRole("tab", { name: "Canvas" }));
  expect(changed).toHaveBeenCalledWith("canvas");
  view.rerender(<ScenarioGraphTabs {...props} view="markup" />);
  expect(screen.getByRole("tab", { name: "Source" }).getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("textbox", { name: "Definition" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Validate definition" })).toBeDefined();
  view.rerender(<ScenarioGraphTabs {...props} view="canvas" />);
  expect(screen.queryByRole("button", { name: "Validate definition" })).toBeNull();
});

// These uncalled consumer functions verify public JSX declarations without mounting
// editors or starting network operations. The same file is strictly compiled on both peers.
export function PublicLibraryJsx(
  Component: typeof import("@signalsafe/learning-react/authoring/StaffContentLibrary").StaffContentLibrary,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicCourseAuthorJsx(
  Component: typeof import("@signalsafe/learning-react/courses/StaffCourseAuthor").StaffCourseAuthor,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicCourseReleaseJsx(
  Component: typeof import("@signalsafe/learning-react/courses/StaffCourseRelease").StaffCourseRelease,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicScenarioEditorJsx(
  Component: typeof import("@signalsafe/learning-react/scenarios/ScenarioEditor").ScenarioEditor,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicScenarioReleaseJsx(
  Component: typeof import("@signalsafe/learning-react/scenarios/ScenarioRelease").ScenarioRelease,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicSimulatorAuthorJsx(
  Component: typeof import("@signalsafe/learning-react/simulators/SimulatorAuthor").SimulatorAuthor,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicSimulatorReleaseJsx(
  Component: typeof import("@signalsafe/learning-react/simulators/SimulatorRelease").SimulatorRelease,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicLessonAuthorJsx(
  Component: typeof import("@signalsafe/learning-react/lessons/LessonAuthor").LessonAuthor,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicLessonReleaseJsx(
  Component: typeof import("@signalsafe/learning-react/lessons/LessonRelease").LessonRelease,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicLessonPublicationJsx(
  Component: typeof import("@signalsafe/learning-react/lessons/LessonPublicationForm").LessonPublicationForm,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicLessonEditorJsx(
  Component: typeof import("@signalsafe/learning-react/lessons/editor/PuckSlideEditor").PuckSlideEditor,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicLessonStudyJsx(
  Component: typeof import("@signalsafe/learning-react/delivery/LessonStudy").LessonStudy,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicCourseLearningJsx(
  Component: typeof import("@signalsafe/learning-react/delivery/CourseLearning").CourseLearning,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicLearnerJsx(
  Component: typeof import("@signalsafe/learning-react/delivery/Learner").Learner,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicSimulationPlayerJsx(
  Component: typeof import("@signalsafe/learning-react/delivery/SimulationPlayer").SimulationPlayer,
  props: ComponentProps<typeof Component>,
) {
  return <Component {...props} />;
}

export function PublicTimelineRefJsx(
  Component: typeof import("@signalsafe/learning-react/lessons/editor/LessonSlideTimelineFields").LessonSlideTimelineFields,
  props: Omit<ComponentProps<typeof Component>, "eventsPanel">,
) {
  const eventsPanel = useRef<HTMLDetailsElement>(null);
  return <Component {...props} eventsPanel={eventsPanel} />;
}
