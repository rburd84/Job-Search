from abc import ABC, abstractmethod
from typing import Any

from app.domain.entities import JobApplication, Resume


class BaseOptimizationService(ABC):
    def __init__(self, service_name: str, timeout_sec: int = 15) -> None:
        self._service_name: str = service_name
        self.timeout_sec: int = timeout_sec

    @property
    def service_name(self) -> str:
        return self._service_name

    def validate_input(self, application: JobApplication) -> bool:
        return application.validate()

    def _format_result(self, payload: dict[str, Any]) -> dict[str, Any]:
        return {
            "service": self.service_name,
            "timeout_sec": self.timeout_sec,
            "data": payload,
        }

    @abstractmethod
    def execute(self, application: JobApplication, resume: Resume | None = None) -> dict[str, Any]:
        """domain-specific optimization logic"""