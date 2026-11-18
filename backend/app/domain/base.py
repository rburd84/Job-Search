from abc import ABC, abstractmethod
from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4


class BaseEntity(ABC):
    def __init__(
            self,
            entity_id: UUID | None = None,
            created_at: datetime | None = None,
            updated_at: datetime | None = None,
    ) -> None:
        now = datetime.now(UTC)
        self._id: UUID = entity_id or uuid4()
        self._created_at: datetime = created_at or now
        self._updated_at: datetime = updated_at or now

    def get_id(self) -> UUID:
        return self._id

    def get_created_at(self) -> datetime:
        return self._created_at

    def get_updated_at(self) -> datetime:
        return self._updated_at

    def _touch(self) -> None:
        self._updated_at = datetime.now(UTC)

    @abstractmethod
    def validate(self) -> bool:
        """ Validate Entity"""

    @abstractmethod
    def to_report_row(self) -> dict[str, Any]:
        """ Return Entity Report Row"""

