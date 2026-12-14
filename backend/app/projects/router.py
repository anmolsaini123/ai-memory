import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.core.database import get_db
from app.models.project import Project
from app.models.document import Document
from app.models.memory import Memory
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectOut
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/api/projects", tags=["projects"])

@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = Project(
        user_id=current_user.id,
        name=payload.name,
        description=payload.description,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project

@router.get("", response_model=list[ProjectOut])
def list_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(Project).where(Project.user_id == current_user.id).order_by(Project.created_at.desc())
    return list(db.scalars(stmt))

@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.get(Project, project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")
    db.delete(project)
    db.commit()
    return None

# NAYA ENDPOINT: Project ke andar ka data fetch karne ke liye
@router.get("/{project_id}/details")
def get_project_details(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.get(Project, project_id)
    if not project or project.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Project not found")

    # Fetch linked documents aur memories
    docs = list(db.scalars(select(Document).where(Document.project_id == project.id)))
    mems = list(db.scalars(select(Memory).where(Memory.project_id == project.id)))

    return {
        "project": ProjectOut.model_validate(project),
        "documents": [{"id": d.id, "filename": d.filename} for d in docs],
        "memories": [{"id": m.id, "content": m.content} for m in mems]
    }