from sqlalchemy.orm import Session
from sqlalchemy import func, or_, and_
from datetime import datetime, timedelta, date
from uuid import UUID
from typing import List, Optional, Dict
import models, schemas

def list_users(
    db: Session, 
    search: Optional[str] = None, 
    role: Optional[models.UserRole] = None
) -> List[dict]:
    query = db.query(models.User)
    
    if search:
        query = query.filter(
            or_(
                models.User.name.ilike(f"%{search}%"),
                models.User.email.ilike(f"%{search}%")
            )
        )
    if role:
        query = query.filter(models.User.role == role)
        
    users = query.all()
    result = []
    for u in users:
        projects_count = db.query(models.ProjectMember).filter(models.ProjectMember.user_id == u.id).count()
        tasks_count = db.query(models.Task).filter(models.Task.assignee_id == u.id).count()
        
        user_data = schemas.UserOut.model_validate(u).model_dump(mode='json')
        user_data.update({
            "projects_count": projects_count,
            "tasks_assigned_count": tasks_count,
            "last_active": u.created_at.isoformat() # Using created_at as placeholder for last active
        })
        result.append(user_data)
    return result

def update_user_role(db: Session, user_id: UUID, current_user_id: UUID, role: models.UserRole) -> str:
    # Check if demoting self and only admin
    if user_id == current_user_id and role != models.UserRole.ADMIN:
        admin_count = db.query(models.User).filter(models.User.role == models.UserRole.ADMIN).count()
        if admin_count <= 1:
            return "last_admin"
            
    db_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not db_user:
        return "not_found"
        
    db_user.role = role
    db.commit()
    return "success"

def list_all_projects(db: Session) -> List[dict]:
    projects = db.query(models.Project).all()
    result = []
    for p in projects:
        member_count = db.query(models.ProjectMember).filter(models.ProjectMember.project_id == p.id).count()
        task_count = db.query(models.Task).filter(models.Task.project_id == p.id).count()
        done_count = db.query(models.Task).filter(models.Task.project_id == p.id, models.Task.status == models.TaskStatus.DONE).count()
        
        completion_rate = (done_count / task_count * 100) if task_count > 0 else 0
        
        project_data = schemas.ProjectOut.model_validate(p).model_dump(mode='json')
        project_data.update({
            "owner_name": p.owner.name,
            "member_count": member_count,
            "task_count": task_count,
            "completion_rate": round(completion_rate, 2)
        })
        result.append(project_data)
    return result

def get_global_stats(db: Session) -> dict:
    total_users = db.query(models.User).count()
    total_projects = db.query(models.Project).count()
    total_tasks = db.query(models.Task).count()
    
    active_projects = db.query(models.Project).filter(models.Project.status == models.ProjectStatus.ACTIVE).count()
    
    today = date.today()
    week_ago = today - timedelta(days=7)
    
    tasks_today = db.query(models.Task).filter(
        models.Task.status == models.TaskStatus.DONE,
        func.date(models.Task.updated_at) == today
    ).count()
    
    tasks_week = db.query(models.Task).filter(
        models.Task.status == models.TaskStatus.DONE,
        func.date(models.Task.updated_at) >= week_ago
    ).count()
    
    admins = db.query(models.User).filter(models.User.role == models.UserRole.ADMIN).count()
    members = db.query(models.User).filter(models.User.role == models.UserRole.MEMBER).count()
    
    return {
        "total_users": total_users,
        "total_projects": total_projects,
        "total_tasks": total_tasks,
        "active_projects": active_projects,
        "tasks_completed_today": tasks_today,
        "tasks_completed_week": tasks_week,
        "users_by_role": {
            "admin": admins,
            "member": members
        }
    }
