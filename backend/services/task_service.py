from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from datetime import date
from uuid import UUID
from typing import List, Optional, Dict
import models, schemas

def create_task(db: Session, project_id: UUID, task_in: schemas.TaskCreate, creator_id: UUID) -> Optional[models.Task]:
    # Validate assignee is a member if provided
    if task_in.assignee_id:
        is_member = db.query(models.ProjectMember).filter(
            models.ProjectMember.project_id == project_id,
            models.ProjectMember.user_id == task_in.assignee_id
        ).first()
        if not is_member:
            return "assignee_not_member"
            
    db_task = models.Task(
        **task_in.model_dump(),
        project_id=project_id,
        created_by=creator_id
    )
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db_task

def get_project_tasks(
    db: Session, 
    project_id: UUID, 
    status: Optional[models.TaskStatus] = None,
    priority: Optional[models.TaskPriority] = None,
    assignee_id: Optional[UUID] = None,
    overdue: bool = False
) -> List[dict]:
    query = db.query(models.Task).filter(models.Task.project_id == project_id)
    
    if status:
        query = query.filter(models.Task.status == status)
    if priority:
        query = query.filter(models.Task.priority == priority)
    if assignee_id:
        query = query.filter(models.Task.assignee_id == assignee_id)
    if overdue:
        query = query.filter(
            and_(
                models.Task.due_date < date.today(),
                models.Task.status != models.TaskStatus.DONE
            )
        )
        
    # Sort by priority desc, due_date asc
    # Priority order: HIGH=2, MEDIUM=1, LOW=0 (assuming enum order or custom logic)
    # Since they are strings, we might need a case statement or just simple sort
    tasks = query.order_by(models.Task.priority.desc(), models.Task.due_date.asc().nullslast()).all()
    
    return [format_task(t) for t in tasks]

def get_task_detail(db: Session, task_id: UUID) -> Optional[dict]:
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        return None
    return format_task(task)

def update_task(
    db: Session, 
    task_id: UUID, 
    task_in: schemas.TaskUpdate, 
    user_id: UUID, 
    is_admin: bool
) -> Optional[models.Task]:
    db_task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not db_task:
        return "not_found"
        
    # Permission check: 
    # Project admin can update all fields.
    # Non-admin member can only update status IF they are the assignee.
    if not is_admin:
        if db_task.assignee_id != user_id:
            return "forbidden"
        # Only allow status update for non-admins
        update_data = {"status": task_in.status} if task_in.status else {}
    else:
        update_data = task_in.model_dump(exclude_unset=True)
        
        # If updating assignee, check if member
        if "assignee_id" in update_data and update_data["assignee_id"]:
            is_member = db.query(models.ProjectMember).filter(
                models.ProjectMember.project_id == db_task.project_id,
                models.ProjectMember.user_id == update_data["assignee_id"]
            ).first()
            if not is_member:
                return "assignee_not_member"

    for key, value in update_data.items():
        setattr(db_task, key, value)
        
    db.commit()
    db.refresh(db_task)
    return db_task

def delete_task(db: Session, task_id: UUID) -> bool:
    db_task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not db_task:
        return False
    db.delete(db_task)
    db.commit()
    return True

def get_user_tasks(db: Session, user_id: UUID) -> List[dict]:
    tasks = db.query(models.Task).filter(models.Task.assignee_id == user_id).order_by(
        models.Task.due_date.asc().nullslast()
    ).all()
    
    return [format_task(t, include_project_name=True) for t in tasks]

def get_dashboard_stats(db: Session, user_id: UUID) -> dict:
    # Projects user is member of
    project_ids = db.query(models.ProjectMember.project_id).filter(models.ProjectMember.user_id == user_id).all()
    project_ids = [p[0] for p in project_ids]
    
    total_projects = len(project_ids)
    
    # All tasks in these projects
    all_tasks_query = db.query(models.Task).filter(models.Task.project_id.in_(project_ids))
    total_tasks = all_tasks_query.count()
    
    # Tasks by status
    todo_count = all_tasks_query.filter(models.Task.status == models.TaskStatus.TODO).count()
    ip_count = all_tasks_query.filter(models.Task.status == models.TaskStatus.IN_PROGRESS).count()
    done_count = all_tasks_query.filter(models.Task.status == models.TaskStatus.DONE).count()
    
    # Overdue tasks assigned to user
    overdue_tasks = db.query(models.Task).filter(
        models.Task.assignee_id == user_id,
        models.Task.due_date < date.today(),
        models.Task.status != models.TaskStatus.DONE
    ).count()
    
    # 5 most urgent assigned tasks
    my_tasks = db.query(models.Task).filter(
        models.Task.assignee_id == user_id,
        models.Task.status != models.TaskStatus.DONE
    ).order_by(models.Task.due_date.asc().nullslast()).limit(5).all()
    
    completion_rate = (done_count / total_tasks * 100) if total_tasks > 0 else 0
    
    return {
        "total_projects": total_projects,
        "total_tasks": total_tasks,
        "tasks_by_status": {
            "todo": todo_count,
            "in_progress": ip_count,
            "done": done_count
        },
        "overdue_tasks": overdue_tasks,
        "my_tasks": [format_task(t, include_project_name=True) for t in my_tasks],
        "completion_rate": round(completion_rate, 2)
    }

def format_task(task: models.Task, include_project_name: bool = False) -> dict:
    data = schemas.TaskOut.model_validate(task).model_dump(mode='json')
    data["assignee_name"] = task.assignee.name if task.assignee else None
    if include_project_name:
        data["project_name"] = task.project.name
    return data
