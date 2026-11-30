"""Closed staff draft documents and frozen native publication commands."""

from typing import Annotated, Literal

from pydantic import Field, StrictStr, model_validator

from learning_core.content.contracts.identities import WireIntId
from learning_core.content.models.categories import ContentCategories
from learning_core.content.models.common import ClosedModel, EmptyContentRequest, WireUUID
from learning_core.content.models.course import (
    CourseCategories,
    CourseCategory,
    StaffCoursePublish,
    StaffCourseReceipt,
    StaffCourseStep,
)
from learning_core.content.models.lesson import (
    StaffLessonPublicationReceipt,
    StaffLessonPublishWithTopics,
    StaffLessonTime,
)
from learning_core.content.models.lesson_fields import PublishedLessonContentFields
from learning_core.content.models.scenario import (
    StaffScenarioPublish,
    StaffScenarioReceipt,
)
from learning_core.content.models.simulator import (
    StaffSimulatorPublish,
    StaffSimulatorReceipt,
)


class StaffTopicDraft(ClosedModel):
    editor_id: WireUUID
    identity: Annotated[StrictStr, Field(max_length=36)]
    key: Annotated[StrictStr, Field(max_length=64)]
    name: Annotated[StrictStr, Field(max_length=120)]
    description: Annotated[StrictStr, Field(max_length=16000)]


class StaffLessonDraft(PublishedLessonContentFields, ClosedModel):
    kind: Literal["lesson"]
    source_release_id: WireUUID | None
    content_json_text: Annotated[StrictStr, Field(max_length=2000000)] | None = Field(
        default=None, exclude_if=lambda value: value is None
    )
    version: Annotated[StrictStr, Field(max_length=10, examples=["1"])]
    minutes: Annotated[StrictStr, Field(max_length=5, examples=[""])]
    topics: Annotated[list[StaffTopicDraft], Field(max_length=100)]


class StaffCourseDraft(ClosedModel):
    description: Annotated[StrictStr, Field(max_length=16000)] = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    kind: Literal["course"]
    source_release_id: WireUUID | None
    course_id: WireUUID
    version: Annotated[StrictStr, Field(max_length=10, examples=["1"])]
    name: Annotated[StrictStr, Field(max_length=200)]
    category: CourseCategory = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    categories: CourseCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    steps: Annotated[list[StaffCourseStep], Field(max_length=1000)]
    baseline_scenario: StaffCourseStep | None = None
    final_scenario: StaffCourseStep | None = None


class StaffSimulatorDraft(ClosedModel):
    kind: Literal["template"]
    source_release_id: WireUUID | None
    template_id: WireUUID
    name: Annotated[StrictStr, Field(max_length=200)]
    content_json_text: Annotated[StrictStr, Field(max_length=4000000)]


class StaffScenarioDraft(ClosedModel):
    description: Annotated[StrictStr, Field(max_length=16000)] = Field(
        default_factory=str, exclude_if=lambda value: value == ""
    )
    kind: Literal["scenario"]
    source_release_id: WireUUID | None
    scenario_id: WireUUID
    slug: Annotated[StrictStr, Field(max_length=50)]
    title: Annotated[StrictStr, Field(max_length=200)]
    category: Annotated[StrictStr, Field(max_length=32)] = Field(default_factory=str)
    categories: ContentCategories = Field(
        default_factory=list, exclude_if=lambda value: not value
    )
    difficulty: Annotated[StrictStr, Field(max_length=5)]
    version: Annotated[StrictStr, Field(max_length=10)]
    tree_spec_json_text: Annotated[StrictStr, Field(max_length=4000000)]


StaffDraftDocument = Annotated[
    StaffLessonDraft | StaffCourseDraft | StaffSimulatorDraft | StaffScenarioDraft,
    Field(discriminator="kind"),
]


class StaffLessonPublishCommand(ClosedModel):
    kind: Literal["lesson_publish"]
    body: StaffLessonPublishWithTopics


class StaffCoursePublishCommand(ClosedModel):
    kind: Literal["course_publish"]
    body: StaffCoursePublish


class StaffLessonWithdrawCommand(ClosedModel):
    kind: Literal["lesson_withdraw"]
    release_id: WireUUID
    body: EmptyContentRequest


class StaffCourseWithdrawCommand(ClosedModel):
    kind: Literal["course_withdraw"]
    release_id: WireUUID
    body: EmptyContentRequest


class StaffSimulatorPublishCommand(ClosedModel):
    kind: Literal["template_publish"]
    body: StaffSimulatorPublish


class StaffSimulatorWithdrawCommand(ClosedModel):
    kind: Literal["template_withdraw"]
    release_id: WireUUID
    body: EmptyContentRequest


class StaffScenarioPublishCommand(ClosedModel):
    kind: Literal["scenario_publish"]
    body: StaffScenarioPublish


class StaffScenarioWithdrawCommand(ClosedModel):
    kind: Literal["scenario_withdraw"]
    release_id: WireUUID
    body: EmptyContentRequest


StaffAuthoringCommand = Annotated[
    StaffLessonPublishCommand
    | StaffCoursePublishCommand
    | StaffLessonWithdrawCommand
    | StaffCourseWithdrawCommand
    | StaffSimulatorPublishCommand
    | StaffSimulatorWithdrawCommand
    | StaffScenarioPublishCommand
    | StaffScenarioWithdrawCommand,
    Field(discriminator="kind"),
]


class StaffDraftSave(ClosedModel):
    document: StaffDraftDocument


class StaffDraftFreeze(ClosedModel):
    command: StaffAuthoringCommand


class StaffDraftRecord(ClosedModel):
    draft_id: WireUUID
    actor_id: WireIntId
    state: Literal["editing", "pending", "resolved"]
    document: StaffDraftDocument
    command: StaffAuthoringCommand | None
    receipt: (
        StaffLessonPublicationReceipt
        | StaffCourseReceipt
        | StaffSimulatorReceipt
        | StaffScenarioReceipt
        | None
    )
    created_at: StaffLessonTime
    updated_at: StaffLessonTime

    @model_validator(mode="after")
    def coherent_state(self) -> "StaffDraftRecord":
        if (self.state == "editing") != (self.command is None):
            raise ValueError("Only editing records lack a command")
        if (self.state == "resolved") != (self.receipt is not None):
            raise ValueError("Only resolved records have a receipt")
        if self.command is not None:
            if not self.command.kind.startswith(self.document.kind + "_"):
                raise ValueError("Command does not belong to this document")
            if self.receipt is not None:
                command = self.command
                release_id = (
                    command.body.release_id
                    if isinstance(
                        command,
                        (
                            StaffLessonPublishCommand,
                            StaffCoursePublishCommand,
                            StaffSimulatorPublishCommand,
                            StaffScenarioPublishCommand,
                        ),
                    )
                    else command.release_id
                )
                action = (
                    "publish"
                    if isinstance(
                        command,
                        (
                            StaffLessonPublishCommand,
                            StaffCoursePublishCommand,
                            StaffSimulatorPublishCommand,
                            StaffScenarioPublishCommand,
                        ),
                    )
                    else "withdraw"
                )
                if (
                    self.receipt.actor_id,
                    self.receipt.release_id,
                    self.receipt.action,
                ) != (self.actor_id, release_id, action):
                    raise ValueError("Receipt does not acknowledge the retained command")
        self._validate_publication_receipt()
        return self

    def _validate_publication_receipt(self) -> None:
        command, receipt = self.command, self.receipt
        if receipt is None:
            return
        if isinstance(
            command, (StaffScenarioPublishCommand, StaffScenarioWithdrawCommand)
        ):
            self._validate_scenario_receipt()
            return
        if isinstance(
            command, (StaffSimulatorPublishCommand, StaffSimulatorWithdrawCommand)
        ):
            self._validate_template_receipt()
            return
        self._validate_learning_receipt()

    def _validate_learning_receipt(self) -> None:
        command, receipt = self.command, self.receipt
        if isinstance(command, StaffLessonPublishCommand):
            if not isinstance(receipt, StaffLessonPublicationReceipt) or (
                receipt.lesson_id,
                receipt.version,
            ) != (command.body.lesson_id, command.body.version):
                raise ValueError("Lesson receipt identity differs from the command")
        elif isinstance(command, StaffCoursePublishCommand):
            if not isinstance(receipt, StaffCourseReceipt) or (
                receipt.course_id,
                receipt.version,
            ) != (command.body.course_id, command.body.version):
                raise ValueError("Course receipt identity differs from the command")
        elif isinstance(command, StaffLessonWithdrawCommand):
            if not isinstance(receipt, StaffLessonPublicationReceipt):
                raise ValueError("Withdrawal receipt has the wrong content kind")
        elif not isinstance(receipt, StaffCourseReceipt):
            raise ValueError("Withdrawal receipt has the wrong content kind")

    def _validate_scenario_receipt(self) -> None:
        command, receipt = self.command, self.receipt
        if not isinstance(receipt, StaffScenarioReceipt):
            raise ValueError("Scenario receipt has the wrong content kind")
        if isinstance(command, StaffScenarioPublishCommand) and (
            receipt.scenario_id,
            receipt.version,
            receipt.digest,
        ) != (
            command.body.scenario_id,
            command.body.version,
            command.body.to_data().digest,
        ):
            raise ValueError("Scenario receipt identity differs from the command")

    def _validate_template_receipt(self) -> None:
        command, receipt = self.command, self.receipt
        if not isinstance(receipt, StaffSimulatorReceipt):
            raise ValueError("Template receipt has the wrong content kind")
        if isinstance(command, StaffSimulatorPublishCommand) and (
            receipt.template_id,
            receipt.version,
        ) != (command.body.template_id, command.body.version):
            raise ValueError("Template receipt identity differs from the command")


class StaffDraftEntry(ClosedModel):
    draft_id: WireUUID
    actor_id: WireIntId
    kind: Literal["lesson", "course", "template", "scenario"]
    title: Annotated[StrictStr, Field(max_length=200)]
    state: Literal["editing", "pending", "resolved"]
    updated_at: StaffLessonTime
