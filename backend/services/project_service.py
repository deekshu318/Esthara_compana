from sqlalchemy.orm import Session
from sqlalchemy import func
from uuid import UUID
from typing import List, Optional
import models, schemas

def create_project(db: Session, project_in: schemas.ProjectCreate, owner_id: UUID) -> models.Project:
    db_project = models.Project(
        name=project_in.name,
        description=project_in.description,
        owner_id=owner_id
    )
    db.add(db_project)
    db.flush() # Get ID before commit
    
    # Add owner as admin member
    db_member = models.ProjectMember(
        project_id=db_project.id,
        user_id=owner_id,
        role=models.UserRole.ADMIN
    )
    db.add(db_member)
    db.commit()
    db.refresh(db_project)
    return db_project

def get_projects_for_user(db: Session, user_id: UUID) -> List[dict]:
    # Find projects where user is a member
    projects = db.query(models.Project).join(models.ProjectMember).filter(
        models.ProjectMember.user_id == user_id
    ).all()
    
    result = []
    for p in projects:
        member_count = db.query(models.ProjectMember).filter(models.ProjectMember.project_id == p.id).count()
        
        # Task counts by status
        todo_count = db.query(models.Task).filter(models.Task.project_id == p.id, models.Task.status == models.TaskStatus.TODO).count()
        ip_count = db.query(models.Task).filter(models.Task.project_id == p.id, models.Task.status == models.TaskStatus.IN_PROGRESS).count()
        done_count = db.query(models.Task).filter(models.Task.project_id == p.id, models.Task.status == models.TaskStatus.DONE).count()
        
        project_data = schemas.ProjectOut.model_validate(p).model_dump(mode='json')
        project_data.update({
            "member_count": member_count,
            "task_counts": {
                "todo": todo_count,
                "in_progress": ip_count,
                "done": done_count
            },
            "owner_name": p.owner.name if p.owner else "Unknown"
        })
        result.append(project_data)
    return result

def get_project_details(db: Session, project_id: UUID) -> dict:
    project = db.query(models.Project).filter(models.Project.id == project_id).first()
    if not project:
        return None
        
    members = []
    for m in project.members:
        if m.user:
            members.append({
                "user_id": str(m.user_id),
                "name": m.user.name,
                "email": m.user.email,
                "role": m.role.value if hasattr(m.role, 'value') else m.role,
                "joined_at": m.joined_at.isoformat() if m.joined_at else None
            })
        
    todo_count = db.query(models.Task).filter(models.Task.project_id == project_id, models.Task.status == models.TaskStatus.TODO).count()
    ip_count = db.query(models.Task).filter(models.Task.project_id == project_id, models.Task.status == models.TaskStatus.IN_PROGRESS).count()
    done_count = db.query(models.Task).filter(models.Task.project_id == project_id, models.Task.status == models.TaskStatus.DONE).count()
    
    project_data = schemas.ProjectOut.model_validate(project).model_dump(mode='json')
    project_data.update({
        "members": members,
        "member_count": len(members),
        "task_counts": {
            "todo": todo_count,
            "in_progress": ip_count,
            "done": done_count
        }
    })
    return project_data

def update_project(db: Session, project_id: UUID, project_in: schemas.ProjectUpdate) -> Optional[models.Project]:
    db_project = db.query(models.Project).filter(models.Project.id == project_id).first()
    if not db_project:
        return None
        
    update_data = project_in.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_project, key, value)
        
    db.commit()
    db.refresh(db_project)
    return db_project

def delete_project(db: Session, project_id: UUID) -> bool:
    db_project = db.query(models.Project).filter(models.Project.id == project_id).first()
    if not db_project:
        return False
    db.delete(db_project)
    db.commit()
    return True

def add_member(db: Session, project_id: UUID, email: str, role: models.UserRole) -> Optional[models.ProjectMember]:
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user:
        return "user_not_found"
        
    existing = db.query(models.ProjectMember).filter(
        models.ProjectMember.project_id == project_id,
        models.ProjectMember.user_id == user.id
    ).first()
    if existing:
        return "already_member"
        
    db_member = models.ProjectMember(
        project_id=project_id,
        user_id=user.id,
        role=role
    )
    db.add(db_member)
    db.commit()
    db.refresh(db_member)
    return db_member

def remove_member(db: Session, project_id: UUID, user_id: UUID) -> str:
    project = db.query(models.Project).filter(models.Project.id == project_id).first()
    if project.owner_id == user_id:
        return "cannot_remove_owner"
        
    db_member = db.query(models.ProjectMember).filter(
        models.ProjectMember.project_id == project_id,
        models.ProjectMember.user_id == user_id
    ).first()
    
    if not db_member:
        return "not_found"
        
    db.delete(db_member)
    db.commit()
    return "success"

def update_member_role(db: Session, project_id: UUID, user_id: UUID, role: models.UserRole) -> bool:
    db_member = db.query(models.ProjectMember).filter(
        models.ProjectMember.project_id == project_id,
        models.ProjectMember.user_id == user_id
    ).first()
    
    if not db_member:
        return False
        
    db_member.role = role
    db.commit()
    return True
