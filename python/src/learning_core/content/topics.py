"Immutable topic descriptions scoped to a concrete lesson release."

from dataclasses import dataclass

type TopicRow = dict[str, int | str]
MAX_LESSON_TOPICS = 100


@dataclass(frozen=True, slots=True)
class LessonTopicSnapshot:
    topic_id: int
    key: str
    name: str
    description: str

    def __post_init__(self) -> None:
        self.verify()

    def verify(self) -> None:
        if type(self.topic_id) is not int or not 1 <= self.topic_id <= 2**63 - 1:
            raise ValueError("A positive exact signed-64-bit topic identity is required")
        for value, maximum, required in (
            (self.key, 64, True),
            (self.name, 120, True),
            (self.description, 16000, False),
        ):
            if (
                type(value) is not str
                or len(value) > maximum
                or (required and not value.strip())
            ):
                raise ValueError("Topic snapshot text exceeds its publication bounds")


def validate_topics(topics: tuple[LessonTopicSnapshot, ...]) -> None:
    if type(topics) is not tuple or len(topics) > MAX_LESSON_TOPICS:
        raise ValueError("A bounded immutable topic tuple is required")
    for topic in topics:
        if not isinstance(topic, LessonTopicSnapshot):
            raise ValueError("Explicit topic snapshots are required")
        topic.verify()
    if len({topic.topic_id for topic in topics}) != len(topics) or len(
        {topic.key for topic in topics}
    ) != len(topics):
        raise ValueError("Topic identities and keys must be unique within a release")


def topic_rows(topics: tuple[LessonTopicSnapshot, ...]) -> list[TopicRow]:
    validate_topics(topics)
    return [
        {
            "topic_id": topic.topic_id,
            "key": topic.key,
            "name": topic.name,
            "description": topic.description,
        }
        for topic in topics
    ]


def _string(value: object) -> str:
    if type(value) is not str:
        raise ValueError("Stored topic text must be explicit strings")
    return value


def stored_topics(value: object) -> tuple[LessonTopicSnapshot, ...]:
    if not isinstance(value, list) or len(value) > MAX_LESSON_TOPICS:
        raise ValueError("Stored topic snapshots require a bounded array")
    result = []
    for row in value:
        if not isinstance(row, dict) or set(row) != {
            "topic_id",
            "key",
            "name",
            "description",
        }:
            raise ValueError("Stored topic fields disagree with the snapshot contract")
        identity: object = row["topic_id"]
        if type(identity) is not int:
            raise ValueError("Stored topic identities must be exact integers")
        result.append(
            LessonTopicSnapshot(
                identity,
                _string(row["key"]),
                _string(row["name"]),
                _string(row["description"]),
            )
        )
    topics = tuple(result)
    validate_topics(topics)
    return topics
