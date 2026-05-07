import sys
import os
from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List, Optional

# Ensure backend is in path for imports
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from database import get_db
import models, schemas, dependencies
import services.admin_service as admin_service
import services.project_service as project_service

router = APIRouter(prefix="/admin", tags=["admin"])

def wrap_response(success: bool, data=None, message: str = None, status_code: int = 200):
    content = {"success": success}
    if data is not None:
        content["data"] = data
    if message is not None:
        content["message"] = message
    return JSONResponse(content=content, status_code=status_code)

# All routes here require global admin
@router.get("/users")
def list_users(
    search: Optional[str] = None,
    role: Optional[models.UserRole] = None,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.require_admin)
):
    users = admin_service.list_users(db, search, role)
    return wrap_response(True, data=users)

@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: UUID,
    role_in: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(dependencies.require_admin)
):
    role = role_in.get("role")
    result = admin_service.update_user_role(db, user_id, current_user.id, role)
    if result == "last_admin":
        return wrap_response(False, message="Cannot demote the only admin", status_code=400)
    if result == "not_found":
        return wrap_response(False, message="User not found", status_code=404)
    return wrap_response(True, message="User role updated")

@router.get("/projects")
def list_all_projects(
    db: Session = Depends(get_db),
    _ = Depends(dependencies.require_admin)
):
    projects = admin_service.list_all_projects(db)
    return wrap_response(True, data=projects)

@router.patch("/projects/{project_id}/status")
def update_project_status(
    project_id: UUID,
    status_in: dict,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.require_admin)
):
    status_val = status_in.get("status")
    project = project_service.update_project(db, project_id, schemas.ProjectUpdate(status=status_val))
    if not project:
        return wrap_response(False, message="Project not found", status_code=404)
    return wrap_response(True, data=schemas.ProjectOut.model_validate(project).model_dump(mode='json'))

@router.delete("/projects/{project_id}")
def delete_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.require_admin)
):
    success = project_service.delete_project(db, project_id)
    if not success:
        return wrap_response(False, message="Project not found", status_code=404)
    return wrap_response(True, message="Project permanently deleted")

@router.get("/stats")
def get_global_stats(
    db: Session = Depends(get_db),
    _ = Depends(dependencies.require_admin)
):
    stats = admin_service.get_global_stats(db)
    return wrap_response(True, data=stats)
