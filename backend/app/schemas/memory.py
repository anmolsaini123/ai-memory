import uuid
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class MemoryCreate(BaseModel):
    content: str = Field(min_length=1, max_length=10000)
    tags: list[str] | None = None
    source: str | None = Field(default="manual", max_length=50)


class MemoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    content: str
    tags: list[str] | None
    source: str | None
    created_at: datetime


class MemorySearchResult(MemoryOut):
    distance: float  # cosine distance (0 = identical, 2 = opposite)


class MemorySearchResponse(BaseModel):
    query: str
    results: list[MemorySearchResult]