from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.complaint import Department, Profile
from app.schemas.complaint import DepartmentCreate, DepartmentOut

router = APIRouter(prefix="/departments", tags=["Departments"])


@router.get("", response_model=List[DepartmentOut])
def list_departments(
    db: Session = Depends(get_db),
    _: Profile = Depends(get_current_user),
):
    return db.query(Department).order_by(Department.name.asc()).all()


@router.post("", response_model=DepartmentOut, status_code=201)
def create_department(
    payload: DepartmentCreate,
    db: Session = Depends(get_db),
    _: Profile = Depends(require_roles(["admin"])),
):
    name = payload.name.strip()
    if db.query(Department).filter(Department.name == name).first():
        raise HTTPException(status_code=409, detail="Department already exists.")
    dept = Department(name=name, description=payload.description.strip())
    db.add(dept)
    db.commit()
    db.refresh(dept)
    return dept
