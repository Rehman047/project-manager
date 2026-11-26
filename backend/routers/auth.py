from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from middleware.dependencies import get_current_user
from models.ai_event import AIEvent
from models.comment import Comment
from models.notification import Notification
from models.project import Project
from models.project_member import ProjectMember
from models.retro_item import RetroItem
from models.user import User
from models.work_item import WorkItem
from schemas.auth import (
    ChangePasswordRequest,
    DeleteAccountRequest,
    LoginResponse,
    ProfileUpdate,
    Token,
    UserLogin,
)
from schemas.user import UserCreate, UserResponse
from services.auth_service import create_access_token, get_password_hash, verify_password


router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)) -> User:
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")
    user = User(name=payload.name, email=payload.email, hashed_password=get_password_hash(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=LoginResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> LoginResponse:
    user = db.query(User).filter(User.email == payload.email).first()
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = create_access_token({"sub": str(user.id)})
    return LoginResponse(access_token=token, user=user)


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.put("/me", response_model=UserResponse)
def update_me(
    payload: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    current_user.name = payload.name.strip()
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect",
        )
    current_user.hashed_password = get_password_hash(payload.new_password)
    db.commit()
    return {"message": "Password updated"}


@router.delete("/account")
def delete_account(
    payload: DeleteAccountRequest = Body(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password",
        )
    owned_count = db.query(Project).filter(Project.owner_id == current_user.id).count()
    if owned_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Delete or transfer your projects first",
        )
    db.query(WorkItem).filter(WorkItem.assignee_id == current_user.id).update(
        {WorkItem.assignee_id: None}, synchronize_session=False
    )
    db.query(AIEvent).filter(AIEvent.user_id == current_user.id).update(
        {AIEvent.user_id: None}, synchronize_session=False
    )
    db.query(ProjectMember).filter(ProjectMember.user_id == current_user.id).delete(synchronize_session=False)
    db.query(Notification).filter(Notification.user_id == current_user.id).delete(synchronize_session=False)
    db.query(Comment).filter(Comment.author_id == current_user.id).delete(synchronize_session=False)
    db.query(RetroItem).filter(RetroItem.author_id == current_user.id).delete(synchronize_session=False)
    db.delete(current_user)
    db.commit()
    return {"message": "Account deleted"}
