from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models import Shop, ShopMember, User

ROLE_RANK = {"staff": 1, "manager": 2, "owner": 3}


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        raise HTTPException(401, "authentication required")
    try:
        payload = decode_access_token(auth[7:].strip())
        user_id = int(payload["sub"])
    except Exception:
        raise HTTPException(401, "invalid or expired token")
    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(401, "user not found or inactive")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "platform_admin":
        raise HTTPException(403, "platform admin access required")
    return user


def get_membership(db: Session, shop_id: int, user: User, min_role: str = "staff"):
    """Resolve shop + membership server-side. Tenant isolation lives here:
    a user who is not a member of this exact shop gets 403, always."""
    shop = db.query(Shop).filter(Shop.id == shop_id).first()
    if not shop:
        raise HTTPException(404, "shop not found")
    member = db.query(ShopMember).filter(
        ShopMember.shop_id == shop_id, ShopMember.user_id == user.id).first()
    if not member:
        raise HTTPException(403, "you do not have access to this shop")
    if not shop.is_active:
        raise HTTPException(403, "shop suspended")
    if ROLE_RANK.get(member.role, 0) < ROLE_RANK[min_role]:
        raise HTTPException(403, "insufficient role for this action")
    return shop, member
