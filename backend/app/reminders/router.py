import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.models.reminder import Reminder
from app.models.user import User
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/api/reminders", tags=["reminders"])

class ReminderOut(BaseModel):
    id: uuid.UUID
    task: str
    remind_at: datetime
    is_completed: bool
    
    class Config:
        from_attributes = True

# 1. Saare Reminders list karne ke liye
@router.get("", response_model=list[ReminderOut])
def get_reminders(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    stmt = select(Reminder).where(Reminder.user_id == current_user.id).order_by(Reminder.remind_at.asc())
    return list(db.scalars(stmt))

# 2. Sirf Due (jo time ho chuke hain) reminders fetch karne ke liye
@router.get("/due", response_model=list[ReminderOut])
def get_due_reminders(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    stmt = select(Reminder).where(
        Reminder.user_id == current_user.id,
        Reminder.remind_at <= now,
        Reminder.is_completed == False
    ).order_by(Reminder.remind_at.asc())
    return list(db.scalars(stmt))

# 3. Reminder ko complete mark karne ke liye
@router.put("/{reminder_id}/complete")
def complete_reminder(reminder_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rem = db.get(Reminder, reminder_id)
    if not rem or rem.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Not found")
    rem.is_completed = True
    db.commit()
    return {"message": "Reminder completed"}

# 4. Reminder delete karne ke liye
@router.delete("/{reminder_id}")
def delete_reminder(reminder_id: uuid.UUID, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rem = db.get(Reminder, reminder_id)
    if not rem or rem.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(rem)
    db.commit()
    return {"message": "Deleted"}