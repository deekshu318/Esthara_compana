import sys
import os
from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

# Ensure backend is in path for imports
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from database import get_db
import models, schemas, dependencies
import services.project_service as project_service

router = APIRouter(prefix="/projects", tags=["projects"])

def wrap_response(success: bool, data=None, message: str = None, status_code: int = 200):
    content = {"success": success}
    if data is not None:
        content["data"] = data
    if message is not None:
        content["message"] = message
    return JSONResponse(content=content, status_code=status_code)

@router.post("/")
def create_project(
    project_in: schemas.ProjectCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(dependencies.get_current_active_user)
):
    project = project_service.create_project(db, project_in, current_user.id)
    project_out = schemas.ProjectOut.model_validate(project).model_dump(mode='json')
    return wrap_response(True, data=project_out, status_code=201)

@router.get("/")
def list_projects(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(dependencies.get_current_active_user)
):
    # This is a bit simplified; real implementation would use a service with pagination
    all_projects = project_service.get_projects_for_user(db, current_user.id)
    total = len(all_projects)
    start = (page - 1) * limit
    end = start + limit
    items = all_projects[start:end]
    
    data = {
        "items": items,
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit
    }
    return wrap_response(True, data=data)

@router.get("/{project_id}")
def get_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_member)
):
    try:
        project_details = project_service.get_project_details(db, project_id)
        if not project_details:
            return wrap_response(False, message="Project not found", status_code=404)
        return wrap_response(True, data=project_details)
    except Exception as e:
        import traceback
        print(f"CRITICAL ERROR in get_project: {e}")
        traceback.print_exc()
        return wrap_response(False, message=str(e), status_code=500)

@router.put("/{project_id}")
def update_project(
    project_id: UUID,
    project_in: schemas.ProjectUpdate,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_admin)
):
    project = project_service.update_project(db, project_id, project_in)
    if not project:
        return wrap_response(False, message="Project not found", status_code=404)
    return wrap_response(True, data=schemas.ProjectOut.model_validate(project).model_dump(mode='json'))

@router.delete("/{project_id}")
def delete_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_admin)
):
    success = project_service.delete_project(db, project_id)
    if not success:
        return wrap_response(False, message="Project not found", status_code=404)
    return wrap_response(True, message="Project deleted")

@router.post("/{project_id}/members")
def add_member(
    project_id: UUID,
    member_in: schemas.ProjectMemberAdd,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_admin)
):
    result = project_service.add_member(db, project_id, member_in.email, member_in.role)
    if result == "user_not_found":
        return wrap_response(False, message="User not found", status_code=404)
    if result == "already_member":
        return wrap_response(False, message="User is already a member", status_code=409)
        
    member_out = schemas.ProjectMemberOut.model_validate(result).model_dump(mode='json')
    return wrap_response(True, data=member_out)

@router.delete("/{project_id}/members/{user_id}", status_code=204)
def remove_member(
    project_id: UUID,
    user_id: UUID,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_admin)
):
    result = project_service.remove_member(db, project_id, user_id)
    if result == "cannot_remove_owner":
        return wrap_response(False, message="Cannot remove the project owner", status_code=400)
    if result == "not_found":
        return wrap_response(False, message="Member not found", status_code=404)
    return None

@router.patch("/{project_id}/members/{user_id}")
def update_member_role(
    project_id: UUID,
    user_id: UUID,
    role_in: schemas.ProjectMemberUpdate,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_admin)
):
    success = project_service.update_member_role(db, project_id, user_id, role_in.role)
    if not success:
        return wrap_response(False, message="Member not found", status_code=404)
    return wrap_response(True, message="Member role updated")
