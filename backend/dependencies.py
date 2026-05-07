from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from uuid import UUID
from database import get_db
import models, auth, schemas

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/v1/auth/login")

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> models.User:
    payload = auth.decode_token(token)
    email: str = payload.get("sub")
    if email is None:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def get_current_active_user(current_user: models.User = Depends(get_current_user)) -> models.User:
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

def require_admin(current_user: models.User = Depends(get_current_user)) -> models.User:
    if current_user.role != models.UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Admin permissions required")
    return current_user

def get_project_member(
    project_id: UUID, 
    current_user: models.User = Depends(get_current_user), 
    db: Session = Depends(get_db)
) -> models.ProjectMember:
    member = db.query(models.ProjectMember).filter(
        models.ProjectMember.project_id == project_id,
        models.ProjectMember.user_id == current_user.id
    ).first()
    
    # Check if owner even if not listed in ProjectMember (though usually owner is added as member)
    project = db.query(models.Project).filter(models.Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    if not member and project.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not a member of this project")
    
    return member

def get_project_admin(
    project_id: UUID, 
    current_user: models.User = Depends(get_current_user), 
    db: Session = Depends(get_db)
) -> models.ProjectMember:
    project = db.query(models.Project).filter(models.Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    if project.owner_id == current_user.id:
        # Owner is implicitly admin
        return None # Return something or mock a member
        
    member = db.query(models.ProjectMember).filter(
        models.ProjectMember.project_id == project_id,
        models.ProjectMember.user_id == current_user.id,
        models.ProjectMember.role == models.UserRole.ADMIN
    ).first()
    
    if not member:
        raise HTTPException(status_code=403, detail="Project admin permissions required")
    
    return member
