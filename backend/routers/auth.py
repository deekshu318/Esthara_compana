from fastapi import APIRouter, Depends, HTTPException, status, Body, Request
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from database import get_db
import models, schemas, auth, dependencies
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)
router = APIRouter(prefix="/auth", tags=["auth"])

def wrap_response(success: bool, data=None, message: str = None, status_code: int = 200):
    content = {"success": success}
    if data is not None:
        content["data"] = data
    if message is not None:
        content["message"] = message
    return JSONResponse(content=content, status_code=status_code)

@router.post("/register")
def register(user_in: schemas.UserRegister, db: Session = Depends(get_db)):
    if db.query(models.User).filter(models.User.email == user_in.email).first():
        return wrap_response(False, message="Email already registered", status_code=400)
    
    hashed_pw = auth.hash_password(user_in.password)
    db_user = models.User(
        name=user_in.name,
        email=user_in.email,
        password_hash=hashed_pw
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    access_token = auth.create_access_token(data={"sub": db_user.email})
    user_out = schemas.UserOut.model_validate(db_user).model_dump(mode='json')
    
    return wrap_response(True, data={
        "access_token": access_token,
        "token_type": "bearer",
        "user": user_out
    })

@router.post("/login")
@limiter.limit("10/minute")
def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(), 
    db: Session = Depends(get_db)
):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.password_hash):
        return wrap_response(False, message="Incorrect email or password", status_code=401)
    
    access_token = auth.create_access_token(data={"sub": user.email})
    user_out = schemas.UserOut.model_validate(user).model_dump(mode='json')
    
    return wrap_response(True, data={
        "access_token": access_token,
        "token_type": "bearer",
        "user": user_out
    })

@router.post("/login/json")
@limiter.limit("10/minute")
def login_json(
    request: Request,
    login_data: schemas.UserLogin, 
    db: Session = Depends(get_db)
):
    user = db.query(models.User).filter(models.User.email == login_data.email).first()
    if not user or not auth.verify_password(login_data.password, user.password_hash):
        return wrap_response(False, message="Incorrect email or password", status_code=401)
    
    access_token = auth.create_access_token(data={"sub": user.email})
    user_out = schemas.UserOut.model_validate(user).model_dump(mode='json')
    
    return wrap_response(True, data={
        "access_token": access_token,
        "token_type": "bearer",
        "user": user_out
    })

@router.get("/me")
def get_me(current_user: models.User = Depends(dependencies.get_current_user)):
    user_out = schemas.UserOut.model_validate(current_user).model_dump(mode='json')
    return wrap_response(True, data=user_out)
