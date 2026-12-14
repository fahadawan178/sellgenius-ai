from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.api.orders import sales_by_day
from app.core.database import get_db
from app.models import AIGeneration, AuditLog, Order, Product, Shop, User
from app.schemas import AdminShopPatch, AdminUserPatch
from app.services.common import audit_out, money, shop_out, user_out

router = APIRouter(prefix="/admin", tags=["admin"],
                   dependencies=[Depends(require_admin)])


@router.get("/stats")
def stats(db: Session = Depends(get_db)):
    revenue = db.query(func.coalesce(func.sum(Order.total), 0)).filter(
        Order.status != "cancelled").scalar()
    recent_shops = db.query(Shop).order_by(Shop.created_at.desc()).limit(5).all()
    recent_users = db.query(User).order_by(User.created_at.desc()).limit(5).all()
    return {"users": db.query(func.count(User.id)).scalar() or 0,
            "shops": db.query(func.count(Shop.id)).scalar() or 0,
            "products": db.query(func.count(Product.id)).scalar() or 0,
            "orders": db.query(func.count(Order.id)).scalar() or 0,
            "revenue": money(revenue),
            "ai_generations": db.query(func.count(AIGeneration.id)).scalar() or 0,
            "sales_by_day": sales_by_day(db, 30),
            "recent_shops": [shop_out(s) for s in recent_shops],
            "recent_users": [user_out(u) for u in recent_users]}


@router.get("/users")
def list_users(search: str = "", db: Session = Depends(get_db)):
    q = db.query(User)
    if search:
        like = f"%{search}%"
        q = q.filter(or_(User.name.ilike(like), User.email.ilike(like)))
    return [user_out(u) for u in q.order_by(User.created_at.desc()).all()]


@router.patch("/users/{uid}")
def patch_user(uid: int, body: AdminUserPatch, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == uid).first()
    if not user:
        raise HTTPException(404, "user not found")
    if body.is_active is not None:
        user.is_active = body.is_active
    db.commit()
    db.refresh(user)
    return user_out(user)


def _admin_shop_out(db, s):
    out = shop_out(s)
    out["owner_name"] = s.owner.name if s.owner else ""
    out["products_count"] = db.query(func.count(Product.id)).filter(
        Product.shop_id == s.id).scalar() or 0
    out["orders_count"] = db.query(func.count(Order.id)).filter(
        Order.shop_id == s.id).scalar() or 0
    out["revenue"] = money(db.query(func.coalesce(func.sum(Order.total), 0)).filter(
        Order.shop_id == s.id, Order.status != "cancelled").scalar())
    return out


@router.get("/shops")
def list_shops(search: str = "", db: Session = Depends(get_db)):
    q = db.query(Shop)
    if search:
        like = f"%{search}%"
        q = q.filter(or_(Shop.name.ilike(like), Shop.slug.ilike(like)))
    return [_admin_shop_out(db, s) for s in q.order_by(Shop.created_at.desc()).all()]


@router.patch("/shops/{sid}")
def patch_shop(sid: int, body: AdminShopPatch, db: Session = Depends(get_db)):
    shop = db.query(Shop).filter(Shop.id == sid).first()
    if not shop:
        raise HTTPException(404, "shop not found")
    if body.is_active is not None:
        shop.is_active = body.is_active
    db.commit()
    db.refresh(shop)
    return _admin_shop_out(db, shop)


@router.get("/activity")
def activity(db: Session = Depends(get_db)):
    rows = db.query(AuditLog).order_by(AuditLog.id.desc()).limit(100).all()
    return [audit_out(a) for a in rows]
