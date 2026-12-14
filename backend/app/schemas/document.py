import uuid
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filename: str
    file_type: str | None
    summary: str | None
    created_at: datetime
    project_id: uuid.UUID | None = None  # <-- NAYA


class DocumentDetail(DocumentOut):
    chunks_count: int