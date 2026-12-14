from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_membership
from app.core.database import get_db
from app.models import Shop, ShopMember, User
from app.schemas import MemberIn, ShopCreate, ShopPatch
from app.services.common import audit, shop_out, slugify, unique_slug

router = APIRouter(prefix="/shops", tags=["shops"])


@router.post("", status_code=201)
def create_shop(body: ShopCreate, user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    if not body.name.strip():
        raise HTTPException(422, "shop name is required")
    slug = unique_slug(db, Shop, slugify(body.slug or body.name))
    shop = Shop(owner_id=user.id, name=body.name.strip(), slug=slug,
                category=body.category or "", contact_email=user.email)
    db.add(shop)
    db.flush()
    db.add(ShopMember(shop_id=shop.id, user_id=user.id, role="owner"))
    audit(db, shop.id, user, "shop.created", f"Created shop {shop.name}")
    db.commit()
    db.refresh(shop)
    return shop_out(shop, my_role="owner")


@router.get("/mine")
def my_shops(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (db.query(Shop, ShopMember.role)
            .join(ShopMember, ShopMember.shop_id == Shop.id)
            .filter(ShopMember.user_id == user.id)
            .order_by(Shop.created_at).all())
    return [shop_out(s, my_role=role) for s, role in rows]


@router.get("/{shop_id}")
def get_shop(shop_id: int, user: User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    shop, member = get_membership(db, shop_id, user)
    return shop_out(shop, my_role=member.role)


@router.patch("/{shop_id}")
def patch_shop(shop_id: int, body: ShopPatch, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    shop, _ = get_membership(db, shop_id, user, min_role="manager")
    data = body.model_dump(exclude_unset=True)
    if "slug" in data and data["slug"]:
        data["slug"] = unique_slug(db, Shop, slugify(data["slug"]), exclude_id=shop.id)
    for k, v in data.items():
        if v is not None:
            setattr(shop, k, v)
    audit(db, shop.id, user, "shop.updated", "Updated shop settings")
    db.commit()
    db.refresh(shop)
    member = db.query(ShopMember).filter(ShopMember.shop_id == shop.id,
                                         ShopMember.user_id == user.id).first()
    return shop_out(shop, my_role=member.role if member else None)


@router.get("/{shop_id}/members")
def list_members(shop_id: int, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    members = db.query(ShopMember).filter(ShopMember.shop_id == shop_id).all()
    return [{"id": m.id, "user_id": m.user_id, "name": m.user.name,
             "email": m.user.email, "role": m.role} for m in members]


@router.post("/{shop_id}/members", status_code=201)
def add_member(shop_id: int, body: MemberIn, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    shop, _ = get_membership(db, shop_id, user, min_role="owner")
    if body.role not in ("manager", "staff", "owner"):
        raise HTTPException(422, "role must be manager, staff or owner")
    target = db.query(User).filter(User.email == body.email.strip().lower()).first()
    if not target:
        raise HTTPException(404, "no registered user with that email")
    existing = db.query(ShopMember).filter(ShopMember.shop_id == shop_id,
                                           ShopMember.user_id == target.id).first()
    if existing:
        existing.role = body.role
        member = existing
    else:
        member = ShopMember(shop_id=shop_id, user_id=target.id, role=body.role)
        db.add(member)
    audit(db, shop_id, user, "member.added", f"{target.email} as {body.role}")
    db.commit()
    db.refresh(member)
    return {"id": member.id, "user_id": target.id, "name": target.name,
            "email": target.email, "role": member.role}


@router.delete("/{shop_id}/members/{member_id}")
def remove_member(shop_id: int, member_id: int, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    shop, _ = get_membership(db, shop_id, user, min_role="owner")
    member = db.query(ShopMember).filter(ShopMember.id == member_id,
                                         ShopMember.shop_id == shop_id).first()
    if not member:
        raise HTTPException(404, "member not found")
    if member.user_id == shop.owner_id:
        raise HTTPException(400, "the shop owner cannot be removed")
    db.delete(member)
    audit(db, shop_id, user, "member.removed", f"Removed member {member_id}")
    db.commit()
    return {"message": "member removed"}
