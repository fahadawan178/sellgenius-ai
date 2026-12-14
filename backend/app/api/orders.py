import csv
import io
from collections import defaultdict
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import PlainTextResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.deps import ROLE_RANK, get_current_user, get_membership
from app.core.database import get_db
from app.models import (AuditLog, Category, Customer, InventoryMovement,
                        Notification, Order, OrderItem, OrderStatusHistory,
                        Product, ProductVariant, Review, User, utcnow)
from app.schemas import OrderPatch, ReviewPatch
from app.services.common import (audit, audit_out, iso, money, notify_shop,
                                 order_out, paginate, review_out)

router = APIRouter(tags=["orders"])
ORDER_STATUSES = ("pending", "confirmed", "processing", "shipped", "delivered", "cancelled")
PAYMENT_STATUSES = ("pending", "paid", "failed", "refunded")


def restock_order(db, order):
    if order.restocked:
        return
    for item in order.items:
        if item.product_id:
            p = db.query(Product).filter(Product.id == item.product_id).first()
            if p:
                p.stock_quantity = (p.stock_quantity or 0) + item.quantity
                db.add(InventoryMovement(shop_id=order.shop_id, product_id=p.id,
                                         delta=item.quantity,
                                         reason=f"restock cancelled {order.order_number}"))
        if item.variant_id:
            v = db.query(ProductVariant).filter(ProductVariant.id == item.variant_id).first()
            if v:
                v.stock_quantity = (v.stock_quantity or 0) + item.quantity
    order.restocked = True


@router.get("/shops/{shop_id}/orders")
def list_orders(shop_id: int, status: str = "", search: str = "", page: int = 1,
                page_size: int = 20, user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    q = db.query(Order).filter(Order.shop_id == shop_id)
    if status:
        q = q.filter(Order.status == status)
    if search:
        like = f"%{search}%"
        q = q.filter(or_(Order.order_number.ilike(like), Order.customer_name.ilike(like),
                         Order.email.ilike(like), Order.phone.ilike(like)))
    q = q.order_by(Order.created_at.desc(), Order.id.desc())
    items, meta = paginate(q, page, page_size)
    return {"items": [order_out(o) for o in items], **meta}


@router.get("/shops/{shop_id}/orders/{oid}")
def get_order(shop_id: int, oid: int, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    o = db.query(Order).filter(Order.id == oid, Order.shop_id == shop_id).first()
    if not o:
        raise HTTPException(404, "order not found")
    return order_out(o)


@router.patch("/shops/{shop_id}/orders/{oid}")
def patch_order(shop_id: int, oid: int, body: OrderPatch,
                user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    shop, member = get_membership(db, shop_id, user)
    if ROLE_RANK[member.role] < ROLE_RANK["manager"] and (
            body.payment_status is not None or body.internal_note is not None):
        raise HTTPException(403, "staff can only update order status")
    o = db.query(Order).filter(Order.id == oid, Order.shop_id == shop_id).first()
    if not o:
        raise HTTPException(404, "order not found")
    if body.status is not None:
        if body.status not in ORDER_STATUSES:
            raise HTTPException(422, "invalid order status")
        if body.status != o.status:
            if body.status == "cancelled":
                restock_order(db, o)
                if o.payment_status == "paid":
                    o.payment_status = "refunded"
            o.status = body.status
            db.add(OrderStatusHistory(order_id=o.id, status=body.status,
                                      note=f"Updated by {user.name}"))
            audit(db, shop_id, user, "order.status", f"{o.order_number} -> {body.status}")
    if body.payment_status is not None:
        if body.payment_status not in PAYMENT_STATUSES:
            raise HTTPException(422, "invalid payment status")
        o.payment_status = body.payment_status
    if body.internal_note is not None:
        o.internal_note = body.internal_note
    db.commit()
    db.refresh(o)
    return order_out(o)


@router.get("/orders/mine")
def my_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    orders = (db.query(Order).filter(func.lower(Order.email) == user.email.lower())
              .order_by(Order.created_at.desc()).all())
    return [order_out(o, include_internal=False) for o in orders]

# ---------------- customers ----------------

def _customer_out(db, c):
    agg = db.query(func.count(Order.id), func.coalesce(func.sum(Order.total), 0)).filter(
        Order.customer_id == c.id, Order.status != "cancelled").first()
    return {"id": c.id, "name": c.name, "email": c.email, "phone": c.phone or "",
            "city": c.city or "", "orders_count": int(agg[0] or 0),
            "total_spent": money(agg[1]), "created_at": iso(c.created_at)}


@router.get("/shops/{shop_id}/customers")
def list_customers(shop_id: int, search: str = "", user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    q = db.query(Customer).filter(Customer.shop_id == shop_id)
    if search:
        like = f"%{search}%"
        q = q.filter(or_(Customer.name.ilike(like), Customer.email.ilike(like),
                         Customer.phone.ilike(like)))
    return [_customer_out(db, c) for c in q.order_by(Customer.created_at.desc()).all()]


@router.get("/shops/{shop_id}/customers/{cid}")
def get_customer(shop_id: int, cid: int, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    c = db.query(Customer).filter(Customer.id == cid, Customer.shop_id == shop_id).first()
    if not c:
        raise HTTPException(404, "customer not found")
    out = _customer_out(db, c)
    orders = (db.query(Order).filter(Order.customer_id == c.id)
              .order_by(Order.created_at.desc()).all())
    out["orders"] = [order_out(o) for o in orders]
    return out

# ---------------- reviews ----------------

@router.get("/shops/{shop_id}/reviews")
def list_reviews(shop_id: int, status: str = "", user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    q = db.query(Review).filter(Review.shop_id == shop_id)
    if status:
        q = q.filter(Review.status == status)
    return [review_out(r) for r in q.order_by(Review.created_at.desc()).all()]


@router.patch("/shops/{shop_id}/reviews/{rid}")
def patch_review(shop_id: int, rid: int, body: ReviewPatch,
                 user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    if body.status not in ("approved", "pending", "hidden"):
        raise HTTPException(422, "invalid review status")
    r = db.query(Review).filter(Review.id == rid, Review.shop_id == shop_id).first()
    if not r:
        raise HTTPException(404, "review not found")
    r.status = body.status
    db.commit()
    db.refresh(r)
    return review_out(r)

# ---------------- notifications / audit ----------------

@router.get("/notifications")
def notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (db.query(Notification).filter(Notification.user_id == user.id)
            .order_by(Notification.created_at.desc(), Notification.id.desc()).limit(100).all())
    unread = db.query(func.count(Notification.id)).filter(
        Notification.user_id == user.id, Notification.is_read == False).scalar() or 0  # noqa: E712
    return {"items": [{"id": n.id, "type": n.type, "title": n.title,
                       "message": n.message or "", "shop_id": n.shop_id,
                       "is_read": bool(n.is_read), "created_at": iso(n.created_at)}
                      for n in rows],
            "unread": int(unread)}


@router.post("/notifications/read-all")
def read_all(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Notification).filter(Notification.user_id == user.id).update({"is_read": True})
    db.commit()
    return {"message": "all notifications marked as read"}


@router.post("/notifications/{nid}/read")
def read_one(nid: int, user: User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    n = db.query(Notification).filter(Notification.id == nid,
                                      Notification.user_id == user.id).first()
    if not n:
        raise HTTPException(404, "notification not found")
    n.is_read = True
    db.commit()
    return {"message": "notification marked as read"}


@router.get("/shops/{shop_id}/audit")
def audit_list(shop_id: int, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    rows = (db.query(AuditLog).filter(AuditLog.shop_id == shop_id)
            .order_by(AuditLog.id.desc()).limit(200).all())
    return [audit_out(a) for a in rows]

# ---------------- analytics ----------------

def sales_by_day(db, days, shop_id=None):
    start = (utcnow() - timedelta(days=days - 1)).date()
    q = db.query(Order).filter(Order.created_at >= start, Order.status != "cancelled")
    if shop_id:
        q = q.filter(Order.shop_id == shop_id)
    buckets = defaultdict(lambda: {"revenue": 0.0, "orders": 0})
    for o in q.all():
        key = o.created_at.date().isoformat()
        buckets[key]["revenue"] += money(o.total)
        buckets[key]["orders"] += 1
    out = []
    for i in range(days):
        d = (start + timedelta(days=i)).isoformat()
        b = buckets.get(d, {"revenue": 0.0, "orders": 0})
        out.append({"date": d, "revenue": round(b["revenue"], 2), "orders": b["orders"]})
    return out


@router.get("/shops/{shop_id}/analytics/overview")
def analytics_overview(shop_id: int, days: int = 30,
                       user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    days = min(365, max(1, days))
    start = utcnow() - timedelta(days=days)
    orders_q = db.query(Order).filter(Order.shop_id == shop_id,
                                      Order.created_at >= start,
                                      Order.status != "cancelled")
    revenue = orders_q.with_entities(func.coalesce(func.sum(Order.total), 0)).scalar()
    order_count = orders_q.count()
    customers = db.query(func.count(Customer.id)).filter(Customer.shop_id == shop_id).scalar()
    products = db.query(func.count(Product.id)).filter(Product.shop_id == shop_id).scalar()
    low_stock = sum(1 for p in db.query(Product).filter(Product.shop_id == shop_id).all()
                    if (p.stock_quantity or 0) <= (p.low_stock_threshold or 5))
    top_rows = (db.query(OrderItem.product_id, OrderItem.product_title,
                         func.sum(OrderItem.quantity), func.sum(OrderItem.line_total))
                .join(Order, Order.id == OrderItem.order_id)
                .filter(Order.shop_id == shop_id, Order.created_at >= start,
                        Order.status != "cancelled")
                .group_by(OrderItem.product_id, OrderItem.product_title)
                .order_by(func.sum(OrderItem.line_total).desc()).limit(5).all())
    top_products = []
    for pid, title, units, rev in top_rows:
        p = db.query(Product).filter(Product.id == pid).first() if pid else None
        top_products.append({"product_id": pid, "title": title,
                             "image_url": p.images[0].url if p and p.images else "",
                             "units": int(units or 0), "revenue": money(rev)})
    recent = (db.query(Order).filter(Order.shop_id == shop_id)
              .order_by(Order.created_at.desc()).limit(5).all())
    status_rows = (db.query(Order.status, func.count(Order.id))
                   .filter(Order.shop_id == shop_id).group_by(Order.status).all())
    cat_rows = (db.query(Category.name, func.sum(OrderItem.line_total),
                         func.sum(OrderItem.quantity))
                .join(Product, Product.category_id == Category.id)
                .join(OrderItem, OrderItem.product_id == Product.id)
                .join(Order, Order.id == OrderItem.order_id)
                .filter(Order.shop_id == shop_id, Order.status != "cancelled")
                .group_by(Category.name).all())
    return {"revenue": money(revenue), "orders": int(order_count),
            "customers": int(customers or 0), "products": int(products or 0),
            "low_stock": int(low_stock),
            "avg_order_value": round(money(revenue) / order_count, 2) if order_count else 0,
            "sales_by_day": sales_by_day(db, days, shop_id),
            "top_products": top_products,
            "recent_orders": [order_out(o) for o in recent],
            "status_breakdown": [{"status": s, "count": int(c)} for s, c in status_rows],
            "category_sales": [{"category": name, "revenue": money(rev),
                                "units": int(units or 0)} for name, rev, units in cat_rows]}


@router.get("/shops/{shop_id}/analytics/export.csv")
def analytics_export(shop_id: int, user: User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    orders = (db.query(Order).filter(Order.shop_id == shop_id)
              .order_by(Order.created_at.desc()).all())
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["order_number", "date", "customer", "email", "status",
                "payment_status", "subtotal", "discount", "shipping_fee", "tax", "total"])
    for o in orders:
        w.writerow([o.order_number, iso(o.created_at), o.customer_name, o.email, o.status,
                    o.payment_status, money(o.subtotal), money(o.discount),
                    money(o.shipping_fee), money(o.tax), money(o.total)])
    return PlainTextResponse(buf.getvalue(), media_type="text/csv", headers={
        "Content-Disposition": "attachment; filename=analytics-orders.csv"})
