import re
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (create_access_token, hash_password, hash_token,
                               new_opaque_token, verify_password)
from app.models import PasswordResetToken, RefreshToken, User, utcnow
from app.schemas import (ChangePasswordIn, ForgotIn, LoginIn, LogoutIn, MePatch,
                         RefreshIn, RegisterIn, ResetIn)
from app.services.common import user_out

router = APIRouter(prefix="/auth", tags=["auth"])
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _issue_tokens(db, user):
    refresh = new_opaque_token()
    db.add(RefreshToken(user_id=user.id, token_hash=hash_token(refresh),
                        expires_at=utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)))
    db.commit()
    return {"access_token": create_access_token(user.id, user.role),
            "refresh_token": refresh, "user": user_out(user)}


@router.post("/register", status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(422, "invalid email address")
    if len(body.password) < 6:
        raise HTTPException(422, "password must be at least 6 characters")
    if not body.name.strip():
        raise HTTPException(422, "name is required")
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(409, "email already registered")
    user = User(name=body.name.strip(), email=email,
                password_hash=hash_password(body.password), role="merchant")
    db.add(user)
    db.commit()
    db.refresh(user)
    return _issue_tokens(db, user)


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.strip().lower()).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "invalid email or password")
    if not user.is_active:
        raise HTTPException(403, "account is inactive")
    return _issue_tokens(db, user)


@router.post("/refresh")
def refresh(body: RefreshIn, db: Session = Depends(get_db)):
    row = db.query(RefreshToken).filter(
        RefreshToken.token_hash == hash_token(body.refresh_token)).first()
    if not row or row.revoked or row.expires_at < utcnow():
        raise HTTPException(401, "invalid or expired refresh token")
    user = db.query(User).filter(User.id == row.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(401, "user not found or inactive")
    row.revoked = True  # rotate
    db.commit()
    tokens = _issue_tokens(db, user)
    return {"access_token": tokens["access_token"], "refresh_token": tokens["refresh_token"]}


@router.post("/logout")
def logout(body: LogoutIn = None, user: User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    q = db.query(RefreshToken).filter(RefreshToken.user_id == user.id,
                                      RefreshToken.revoked == False)  # noqa: E712
    if body and body.refresh_token:
        q = q.filter(RefreshToken.token_hash == hash_token(body.refresh_token))
    for row in q.all():
        row.revoked = True
    db.commit()
    return {"message": "logged out"}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return user_out(user)


@router.patch("/me")
def patch_me(body: MePatch, user: User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    if body.name and body.name.strip():
        user.name = body.name.strip()
        db.commit()
        db.refresh(user)
    return user_out(user)


@router.post("/change-password")
def change_password(body: ChangePasswordIn, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(400, "current password is incorrect")
    if len(body.new_password) < 6:
        raise HTTPException(422, "password must be at least 6 characters")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return {"message": "password changed"}


@router.post("/forgot-password")
def forgot_password(body: ForgotIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.strip().lower()).first()
    result = {"message": "if that email exists, a reset link has been sent"}
    if user:
        token = new_opaque_token()
        db.add(PasswordResetToken(user_id=user.id, token_hash=hash_token(token),
                                  expires_at=utcnow() + timedelta(hours=2)))
        db.commit()
        if not settings.SMTP_HOST:  # dev mode: no email configured
            result["dev_reset_token"] = token
    return result


@router.post("/reset-password")
def reset_password(body: ResetIn, db: Session = Depends(get_db)):
    row = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == hash_token(body.token)).first()
    if not row or row.used or row.expires_at < utcnow():
        raise HTTPException(400, "invalid or expired reset token")
    if len(body.new_password) < 6:
        raise HTTPException(422, "password must be at least 6 characters")
    user = db.query(User).filter(User.id == row.user_id).first()
    user.password_hash = hash_password(body.new_password)
    row.used = True
    db.commit()
    return {"message": "password reset successful"}
