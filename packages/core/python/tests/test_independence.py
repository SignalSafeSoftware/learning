"""Learning is usable with opaque identity IDs and without platform installed."""

from importlib.util import find_spec

from sqlalchemy.orm import DeclarativeBase, configure_mappers

from learning_core.enums import CourseState
from learning_core.models.base import LearnerBase
from learning_core.models.contracts import (
    CourseAttemptModel,
    CourseBatchModel,
    CourseEnrollmentModel,
    CourseModel,
)
from learning_core.models.defaults import CourseAttempt, CourseEnrollment


def test_default_registry_contains_only_learning_models() -> None:
    assert find_spec("platform_core") is None
    configure_mappers()
    assert len(LearnerBase.metadata.tables) == 12
    for table in LearnerBase.metadata.tables.values():
        assert table.name.startswith("content_")
        assert not {"company_id", "tenant_id", "organization_id"}.intersection(
            table.c.keys()
        )
        assert all(fk.target_fullname.startswith("content_") for fk in table.foreign_keys)
    assert not CourseAttempt.profile_id.property.columns[0].foreign_keys
    assert not CourseEnrollment.assigned_by_id.property.columns[0].foreign_keys


def test_enum_display_and_wire_values_remain_stable() -> None:
    assert CourseState.DRAFT.value == "draft"
    assert str(CourseState.DRAFT) == "CourseState.DRAFT"
    assert f"{CourseState.DRAFT}" == "CourseState.DRAFT"


def test_contract_constraints_are_fresh_for_each_consumer_registry() -> None:
    class HostBase(DeclarativeBase):
        pass

    class HostCourse(HostBase, CourseModel):
        __tablename__ = "content_course"

    class HostAttempt(HostBase, CourseAttemptModel):
        __tablename__ = "content_courseattempt"

    class HostBatch(HostBase, CourseBatchModel):
        __tablename__ = "content_coursebatch"

    class HostEnrollment(HostBase, CourseEnrollmentModel):
        __tablename__ = "content_courseenrollment"

    HostBase.registry.configure()
    assert HostEnrollment.metadata is not CourseEnrollment.metadata
    for metadata in (HostBase.metadata, LearnerBase.metadata):
        for table in metadata.tables.values():
            for constraint in table.constraints:
                assert constraint.table is table
            for foreign_key in table.foreign_keys:
                assert foreign_key.column.table.metadata is metadata
