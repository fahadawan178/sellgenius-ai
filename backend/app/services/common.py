import re
from decimal import Decimal

from sqlalchemy import func

from app.models import AuditLog, Category, Notification, Product, Review, ShopMember


def money(v) -> float:
    if v is None:
        return 0.0
    return float(Decimal(str(v)).quantize(Decimal("0.01")))


def iso(dt):
    return dt.isoformat() if dt else None


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (text or "").strip().lower()).strip("-")
    return s or "item"


def unique_slug(db, model, base: str, shop_id=None, exclude_id=None) -> str:
    slug, n = base, 2
    while True:
        q = db.query(model).filter(model.slug == slug)
        if shop_id is not None and hasattr(model, "shop_id"):
            q = q.filter(model.shop_id == shop_id)
        if exclude_id is not None:
            q = q.filter(model.id != exclude_id)
        if not q.first():
            return slug
        slug = f"{base}-{n}"
        n += 1


def paginate(query, page: int, page_size: int):
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return items, {"total": total, "page": page, "page_size": page_size}


def audit(db, shop_id, user, action, detail=""):
    db.add(AuditLog(shop_id=shop_id, user_id=user.id if user else None,
                    user_name=user.name if user else "system", action=action, detail=detail))


def notify_shop(db, shop_id, type_, title, message):
    members = db.query(ShopMember).filter(ShopMember.shop_id == shop_id).all()
    for m in members:
        if m.role in ("owner", "manager"):
            db.add(Notification(user_id=m.user_id, shop_id=shop_id, type=type_,
                                title=title, message=message))


# ---------- serializers ----------
def user_out(u):
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role,
            "is_active": bool(u.is_active), "created_at": iso(u.created_at)}


def shop_out(s, my_role=None):
    d = {"id": s.id, "owner_id": s.owner_id, "name": s.name, "slug": s.slug,
         "category": s.category or "", "logo_url": s.logo_url or "",
         "banner_url": s.banner_url or "", "primary_color": s.primary_color or "#6d28d9",
         "accent_color": s.accent_color or "#f59e0b", "announcement": s.announcement or "",
         "about": s.about or "", "contact_email": s.contact_email or "",
         "contact_phone": s.contact_phone or "", "address": s.address or "",
         "shipping_info": s.shipping_info or "", "returns_info": s.returns_info or "",
         "currency": s.currency or "PKR", "shipping_fee": money(s.shipping_fee),
         "free_shipping_threshold": money(s.free_shipping_threshold),
         "express_shipping_fee": money(s.express_shipping_fee),
         "tax_percent": money(s.tax_percent), "is_active": bool(s.is_active),
         "brand_tone": s.brand_tone or "professional",
         "brand_audience": s.brand_audience or "", "created_at": iso(s.created_at)}
    if my_role is not None:
        d["my_role"] = my_role
    return d


def category_out(db, c):
    count = db.query(func.count(Product.id)).filter(Product.category_id == c.id).scalar() or 0
    return {"id": c.id, "shop_id": c.shop_id, "name": c.name, "slug": c.slug,
            "description": c.description or "", "image_url": c.image_url or "",
            "sort_order": c.sort_order or 0, "is_active": bool(c.is_active),
            "product_count": int(count)}


def product_out(db, p):
    ratings = db.query(func.avg(Review.rating), func.count(Review.id)).filter(
        Review.product_id == p.id, Review.status == "approved").first()
    avg = round(float(ratings[0]), 2) if ratings and ratings[0] is not None else 0
    return {"id": p.id, "shop_id": p.shop_id, "category_id": p.category_id,
            "category_name": p.category.name if p.category else None,
            "title": p.title, "slug": p.slug,
            "short_description": p.short_description or "",
            "description": p.description or "", "price": money(p.price),
            "compare_at_price": money(p.compare_at_price) if p.compare_at_price is not None else None,
            "cost_price": money(p.cost_price) if p.cost_price is not None else None,
            "sku": p.sku or "", "tags": p.tags or [],
            "seo_title": p.seo_title or "", "seo_description": p.seo_description or "",
            "status": p.status, "featured": bool(p.featured),
            "stock_quantity": p.stock_quantity or 0,
            "low_stock_threshold": p.low_stock_threshold if p.low_stock_threshold is not None else 5,
            "images": [{"id": i.id, "url": i.url, "alt": i.alt or "", "sort_order": i.sort_order or 0}
                       for i in p.images],
            "variants": [{"id": v.id, "name": v.name, "sku": v.sku or "",
                          "price_delta": money(v.price_delta),
                          "stock_quantity": v.stock_quantity or 0} for v in p.variants],
            "rating_avg": avg, "rating_count": int(ratings[1] or 0) if ratings else 0,
            "created_at": iso(p.created_at), "updated_at": iso(p.updated_at)}


def coupon_out(c):
    return {"id": c.id, "shop_id": c.shop_id, "code": c.code, "type": c.type,
            "value": money(c.value), "min_order": money(c.min_order),
            "max_uses": c.max_uses, "used_count": c.used_count or 0,
            "expires_at": iso(c.expires_at), "is_active": bool(c.is_active)}


def order_out(o, include_internal=True):
    d = {"id": o.id, "order_number": o.order_number, "shop_id": o.shop_id,
         "customer_id": o.customer_id, "customer_name": o.customer_name,
         "email": o.email, "phone": o.phone or "", "address": o.address or "",
         "city": o.city or "", "shipping_method": o.shipping_method,
         "payment_method": o.payment_method, "payment_status": o.payment_status,
         "status": o.status, "subtotal": money(o.subtotal), "discount": money(o.discount),
         "shipping_fee": money(o.shipping_fee), "tax": money(o.tax), "total": money(o.total),
         "coupon_code": o.coupon_code,
         "items": [{"id": i.id, "product_id": i.product_id, "variant_id": i.variant_id,
                    "product_title": i.product_title, "variant_name": i.variant_name,
                    "unit_price": money(i.unit_price), "quantity": i.quantity,
                    "line_total": money(i.line_total), "image_url": i.image_url or ""}
                   for i in o.items],
         "status_history": [{"status": h.status, "note": h.note or "",
                             "created_at": iso(h.created_at)} for h in o.history],
         "created_at": iso(o.created_at)}
    if include_internal:
        d["internal_note"] = o.internal_note or ""
    return d


def review_out(r):
    return {"id": r.id, "product_id": r.product_id,
            "product_title": r.product.title if r.product else "",
            "name": r.name, "email": r.email or "", "rating": r.rating,
            "comment": r.comment or "", "status": r.status,
            "created_at": iso(r.created_at)}


def generation_out(g):
    return {"id": g.id, "shop_id": g.shop_id, "product_id": g.product_id,
            "mode": g.mode, "status": g.status, "input": g.input or {},
            "output": g.output or {}, "created_at": iso(g.created_at)}


def audit_out(a):
    return {"id": a.id, "user_name": a.user_name or "", "action": a.action,
            "detail": a.detail or "", "created_at": iso(a.created_at)}
