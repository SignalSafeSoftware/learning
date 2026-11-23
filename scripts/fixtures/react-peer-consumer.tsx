import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { SyntheticEvent } from "react";
import { LessonForm, type LessonFormBinding } from "@signalsafe/learning-react/form";
import LessonMetadataEditor from "@signalsafe/learning-react/lessons";

afterEach(cleanup);
it("loads and replaces Markdown through the actual packed editor without spurious changes", async () => {
  const change = vi.fn();
  const view = render(
    <LessonMetadataEditor label="Description" markdown="**Verify first**" onChange={change} />,
  );
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: "Description" }).textContent).toContain(
      "Verify first",
    ),
  );
  expect(change).not.toHaveBeenCalled();
  view.rerender(
    <LessonMetadataEditor
      label="Description"
      markdown="Loaded content"
      disabled
      onChange={change}
    />,
  );
  await waitFor(() =>
    expect(
      screen
        .getByText("Loaded content")
        .closest("[contenteditable]")
        ?.getAttribute("contenteditable"),
    ).toBe("false"),
  );
});
it("preserves packed form submission, cancellation, host content and edit-key locking", () => {
  const submit = vi.fn((event: SyntheticEvent<HTMLFormElement>) => event.preventDefault());
  const cancel = vi.fn();
  const formik: LessonFormBinding = {
    values: {
      key: "lesson",
      title: "Title",
      short_takeaway: "",
      description: "",
      category: "",
      summary: "",
      content_markdown: "",
      estimated_minutes: "",
      is_active: true,
    },
    errors: {},
    touched: {},
    isSubmitting: false,
    handleChange: () => {},
    handleBlur: () => {},
    handleSubmit: submit,
  };
  const view = render(
    <LessonForm
      formik={formik}
      isEdit
      statusMessage="Host feedback"
      contentEditor={<div>Host content tool</div>}
      onCancel={cancel}
      onMetadataChange={() => {}}
      onMetadataBlur={() => {}}
    />,
  );
  const key = view.container.querySelector('input[name="key"]');
  expect(key instanceof HTMLInputElement && key.disabled).toBe(true);
  expect(screen.getByText("Host content tool")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(submit).toHaveBeenCalledOnce();
  expect(cancel).toHaveBeenCalledOnce();
});
