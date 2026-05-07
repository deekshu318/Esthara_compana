from pydantic import BaseModel, EmailStr, Field, field_validator, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime, date
from uuid import UUID
from enum import Enum
import bleach

# Enums
class UserRole(str, Enum):
    ADMIN = "admin"
    MEMBER = "member"

class ProjectMemberRole(str, Enum):
    ADMIN = "admin"
    MEMBER = "member"

class ProjectStatus(str, Enum):
    ACTIVE = "active"
    ARCHIVED = "archived"

class TaskStatus(str, Enum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DONE = "done"

class TaskPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"

# Sanitization Mixin
class SanitizedModel(BaseModel):
    @field_validator('*', mode='before')
    @classmethod
    def sanitize_strings(cls, v: Any) -> Any:
        if isinstance(v, str):
            return bleach.clean(v, tags=[], strip=True)
        return v

# User Schemas
class UserBase(SanitizedModel):
    email: EmailStr
    name: str = Field(..., min_length=2, max_length=100)

class UserRegister(UserBase):
    password: str = Field(..., min_length=8)

    @field_validator('password')
    @classmethod
    def password_must_contain_digit(cls, v: str) -> str:
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain at least one digit')
        return v

class UserLogin(SanitizedModel):
    email: EmailStr
    password: str

class UserOut(UserBase):
    id: UUID
    role: UserRole
    created_at: datetime
    is_active: bool

    model_config = ConfigDict(from_attributes=True)

# Project Schemas
class ProjectBase(SanitizedModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None

class ProjectCreate(ProjectBase):
    pass

class ProjectUpdate(SanitizedModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    status: Optional[ProjectStatus] = None

class ProjectOut(ProjectBase):
    id: UUID
    status: ProjectStatus
    owner_id: UUID
    created_at: datetime
    updated_at: datetime
    
    # Optional fields for detailed view
    member_count: Optional[int] = None
    task_counts: Optional[Dict[str, int]] = None
    owner_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

# Task Schemas
class TaskBase(SanitizedModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    status: TaskStatus = TaskStatus.TODO
    priority: TaskPriority = TaskPriority.MEDIUM
    due_date: Optional[date] = None
    assignee_id: Optional[UUID] = None

class TaskCreate(TaskBase):
    pass

class TaskUpdate(SanitizedModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    priority: Optional[TaskPriority] = None
    due_date: Optional[date] = None
    assignee_id: Optional[UUID] = None

class TaskOut(TaskBase):
    id: UUID
    project_id: UUID
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    
    # Extra fields
    assignee_name: Optional[str] = None
    project_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

# Member Schemas
class ProjectMemberOut(SanitizedModel):
    user_id: UUID
    name: str
    email: str
    role: ProjectMemberRole
    joined_at: datetime

    model_config = ConfigDict(from_attributes=True)

class ProjectMemberAdd(SanitizedModel):
    email: EmailStr
    role: ProjectMemberRole = ProjectMemberRole.MEMBER

class ProjectMemberUpdate(SanitizedModel):
    role: ProjectMemberRole

# Pagination
class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    pages: int

# Dashboard
class DashboardStats(BaseModel):
    total_projects: int
    total_tasks: int
    tasks_by_status: Dict[str, int]
    overdue_tasks: int
    my_tasks: List[TaskOut]
    completion_rate: float
