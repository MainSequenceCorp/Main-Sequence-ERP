"""Application-owned integration ports. These are NOT claimed existing SDK APIs.

Implement adapters against the user's actual platform contracts in CRM-002/003/011.
No default permissive, fake identity, in-memory job or direct database adapter ships.
"""
from __future__ import annotations
from dataclasses import dataclass
from typing import Any, Mapping, Protocol, Sequence
from uuid import UUID

@dataclass(frozen=True)
class ActorContext:
    user_uid: UUID
    workspace_uid: UUID
    request_uid: UUID

@dataclass(frozen=True)
class TableBinding:
    model_identifier: str
    metatable_uid: UUID
    data_source_uid: UUID
    provider_registry_uid: UUID
    physical_table_name: str
    physical_schema: str | None
    provider_revision: str
    active: bool

@dataclass(frozen=True)
class Principal:
    uid: UUID
    display_name: str
    selectable: bool

class PolicyPort(Protocol):
    async def require(self, actor: ActorContext, capability: str) -> None:
        """Raise a safe authorization error unless actual platform policy permits."""
        ...

class DirectoryPort(Protocol):
    async def list_visible(self, actor: ActorContext, *, search: str, offset: int, limit: int) -> tuple[Sequence[Principal], int]: ...
    async def resolve_assignable(self, actor: ActorContext, uid: UUID) -> Principal: ...

class RegistryPort(Protocol):
    async def active_bindings(self, actor: ActorContext, *, provider_revision: str) -> Mapping[str, TableBinding]:
        """Resolve trusted active catalog bindings; never provision tables here."""
        ...

class GovernedExecutionPort(Protocol):
    async def execute(self, *, compiled_operation: Any) -> Mapping[str, Any]:
        """Adapter invokes verified SDK operation once; no direct database fallback."""
        ...

class TransferDispatchPort(Protocol):
    async def ensure_scheduled(self, actor: ActorContext, *, transfer_uid: UUID) -> None:
        """Use actual durable platform scheduler; job UID is the deduplication key."""
        ...
