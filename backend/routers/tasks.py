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
import services.task_service as task_service

router = APIRouter(tags=["tasks"])

def wrap_response(success: bool, data=None, message: str = None, status_code: int = 200):
    content = {"success": success}
    if data is not None:
        content["data"] = data
    if message is not None:
        content["message"] = message
    return JSONResponse(content=content, status_code=status_code)

# Project-prefixed routes
@router.post("/projects/{project_id}/tasks")
def create_task(
    project_id: UUID,
    task_in: schemas.TaskCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(dependencies.get_current_active_user),
    _ = Depends(dependencies.get_project_member)
):
    result = task_service.create_task(db, project_id, task_in, current_user.id)
    if result == "assignee_not_member":
        return wrap_response(False, message="Assignee is not a member of this project", status_code=400)
    return wrap_response(True, data=task_service.format_task(result), status_code=201)

@router.get("/projects/{project_id}/tasks")
def list_project_tasks(
    project_id: UUID,
    status: Optional[models.TaskStatus] = None,
    priority: Optional[models.TaskPriority] = None,
    assignee_id: Optional[UUID] = None,
    overdue: bool = False,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_member)
):
    tasks = task_service.get_project_tasks(db, project_id, status, priority, assignee_id, overdue)
    return wrap_response(True, data=tasks)

@router.get("/projects/{project_id}/tasks/{task_id}")
def get_task(
    project_id: UUID,
    task_id: UUID,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_member)
):
    task = task_service.get_task_detail(db, task_id)
    if not task:
        return wrap_response(False, message="Task not found", status_code=404)
    return wrap_response(True, data=task)

@router.put("/projects/{project_id}/tasks/{task_id}")
def update_task(
    project_id: UUID,
    task_id: UUID,
    task_in: schemas.TaskUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(dependencies.get_current_active_user)
):
    # Check if admin
    is_admin = False
    try:
        dependencies.get_project_admin(project_id, current_user, db)
        is_admin = True
    except HTTPException:
        pass
        
    # Check if member (required for any update)
    dependencies.get_project_member(project_id, current_user, db)
    
    result = task_service.update_task(db, task_id, task_in, current_user.id, is_admin)
    if result == "not_found":
        return wrap_response(False, message="Task not found", status_code=404)
    if result == "forbidden":
        return wrap_response(False, message="You can only update status of your own tasks", status_code=403)
    if result == "assignee_not_member":
        return wrap_response(False, message="Assignee is not a member of this project", status_code=400)
        
    return wrap_response(True, data=task_service.format_task(result))

@router.delete("/projects/{project_id}/tasks/{task_id}")
def delete_task(
    project_id: UUID,
    task_id: UUID,
    db: Session = Depends(get_db),
    _ = Depends(dependencies.get_project_admin)
):
    success = task_service.delete_task(db, task_id)
    if not success:
        return wrap_response(False, message="Task not found", status_code=404)
    return wrap_response(True, message="Task deleted")

# Global routes
@router.get("/tasks/mine")
def get_my_tasks(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(dependencies.get_current_active_user)
):
    tasks = task_service.get_user_tasks(db, current_user.id)
    return wrap_response(True, data=tasks)

@router.get("/dashboard/stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(dependencies.get_current_active_user)
):
    stats = task_service.get_dashboard_stats(db, current_user.id)
    return wrap_response(True, data=stats)
