from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_membership
from app.core.config import settings
from app.core.database import get_db
from app.models import AIGeneration, Order, Product, ProductImage, User, utcnow
from app.schemas import AIApplyIn, AIAskIn, AIBulkIn, AIGenerateIn
from app.services import ai as ai_service
from app.services.common import audit, generation_out, money, product_out

router = APIRouter(prefix="/shops/{shop_id}/ai", tags=["ai"])
APPLY_FIELDS = ("title", "short_description", "description", "seo_title",
                "seo_description", "tags")


def _rate_check(user):
    if not ai_service.check_rate_limit(user.id):
        raise HTTPException(429, "AI rate limit reached (60 per hour), try again later")


def _create_generation(db, shop_id, user, inp):
    output, mode = ai_service.generate(inp)
    gen = AIGeneration(shop_id=shop_id, product_id=inp.get("product_id"),
                       user_id=user.id, mode=mode, status="draft",
                       input=inp, output=output)
    db.add(gen)
    db.flush()
    return gen


@router.post("/generate", status_code=201)
def generate(shop_id: int, body: AIGenerateIn, user: User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    _rate_check(user)
    if body.product_id:
        p = db.query(Product).filter(Product.id == body.product_id,
                                     Product.shop_id == shop_id).first()
        if not p:
            raise HTTPException(404, "product not found in this shop")
    if not body.name.strip():
        raise HTTPException(422, "product name is required")
    gen = _create_generation(db, shop_id, user, body.model_dump())
    audit(db, shop_id, user, "ai.generated", body.name)
    db.commit()
    db.refresh(gen)
    return generation_out(gen)


@router.get("/generations")
def generations(shop_id: int, user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    rows = (db.query(AIGeneration).filter(AIGeneration.shop_id == shop_id)
            .order_by(AIGeneration.id.desc()).limit(100).all())
    return [generation_out(g) for g in rows]


@router.post("/generations/{gid}/apply")
def apply_generation(shop_id: int, gid: int, body: AIApplyIn,
                     user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    gen = db.query(AIGeneration).filter(AIGeneration.id == gid,
                                        AIGeneration.shop_id == shop_id).first()
    if not gen:
        raise HTTPException(404, "generation not found")
    product = db.query(Product).filter(Product.id == body.product_id,
                                       Product.shop_id == shop_id).first()
    if not product:
        raise HTTPException(404, "product not found in this shop")
    fields = [f for f in body.fields if f in APPLY_FIELDS]
    if not fields:
        raise HTTPException(422, "no valid fields to apply")
    # Explicit merchant approval only; price/stock/status are never touched.
    for f in fields:
        if f in (gen.output or {}):
            setattr(product, f, gen.output[f])
    gen.status = "applied"
    gen.product_id = product.id
    audit(db, shop_id, user, "ai.applied", f"{product.title}: {', '.join(fields)}")
    db.commit()
    db.refresh(product)
    return product_out(db, product)


@router.post("/bulk")
def bulk_generate(shop_id: int, body: AIBulkIn, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    shop, _ = get_membership(db, shop_id, user, min_role="manager")
    _rate_check(user)
    gens = []
    for pid in body.product_ids[:50]:
        p = db.query(Product).filter(Product.id == pid, Product.shop_id == shop_id).first()
        if not p:
            continue
        inp = {"product_id": p.id, "name": p.title,
               "category": p.category.name if p.category else "",
               "features": [p.short_description] if p.short_description else [],
               "materials": "", "audience": shop.brand_audience or "",
               "language": body.language, "tone": body.tone,
               "keywords": p.tags or []}
        gens.append(_create_generation(db, shop_id, user, inp))
    audit(db, shop_id, user, "ai.bulk", f"{len(gens)} generations")
    db.commit()
    for g in gens:
        db.refresh(g)
    return {"generations": [generation_out(g) for g in gens]}


def build_insights(db, shop_id):
    start = utcnow() - timedelta(days=30)
    orders_q = db.query(Order).filter(Order.shop_id == shop_id,
                                      Order.created_at >= start,
                                      Order.status != "cancelled")
    revenue = money(orders_q.with_entities(func.coalesce(func.sum(Order.total), 0)).scalar())
    order_count = orders_q.count()
    products = db.query(Product).filter(Product.shop_id == shop_id).all()
    low = [p for p in products if (p.stock_quantity or 0) <= (p.low_stock_threshold or 5)]
    out = [p for p in products if (p.stock_quantity or 0) <= 0]
    drafts = [p for p in products if p.status == "draft"]
    imaged_ids = {row[0] for row in db.query(ProductImage.product_id)
                  .join(Product, Product.id == ProductImage.product_id)
                  .filter(Product.shop_id == shop_id).all()}
    missing_images = [p for p in products if p.id not in imaged_ids]
    missing_seo = [p for p in products if not p.seo_title or not p.seo_description]
    summary = {"revenue_30d": revenue, "orders_30d": int(order_count),
               "low_stock": len(low), "draft_products": len(drafts),
               "missing_images": len(missing_images), "missing_seo": len(missing_seo)}
    insights = []
    if out:
        insights.append({"type": "stock", "severity": "warning",
                         "title": f"{len(out)} product(s) out of stock",
                         "detail": ", ".join(p.title for p in out[:3]) +
                                   " cannot be ordered until restocked.",
                         "action": "Restock from the Inventory page"})
    elif low:
        insights.append({"type": "stock", "severity": "warning",
                         "title": f"{len(low)} product(s) low on stock",
                         "detail": ", ".join(f"{p.title} ({p.stock_quantity} left)" for p in low[:3]),
                         "action": "Adjust stock in Inventory"})
    if drafts:
        insights.append({"type": "catalog", "severity": "info",
                         "title": f"{len(drafts)} draft product(s) not visible to customers",
                         "detail": "Drafts do not appear on your storefront.",
                         "action": "Review and publish drafts"})
    if missing_images:
        insights.append({"type": "catalog", "severity": "warning",
                         "title": f"{len(missing_images)} product(s) missing images",
                         "detail": "Products with images convert far better than text-only listings.",
                         "action": "Add images in the product editor"})
    if missing_seo:
        insights.append({"type": "seo", "severity": "info",
                         "title": f"{len(missing_seo)} product(s) missing SEO text",
                         "detail": "Use AI Studio to generate SEO titles and descriptions, then apply them.",
                         "action": "Open AI Studio"})
    if order_count:
        aov = round(revenue / order_count, 2)
        insights.append({"type": "sales", "severity": "success",
                         "title": f"{order_count} orders in the last 30 days",
                         "detail": f"Revenue {revenue:,.2f}, average order value {aov:,.2f}.",
                         "action": "See Analytics for top products"})
    else:
        insights.append({"type": "sales", "severity": "info",
                         "title": "No orders in the last 30 days yet",
                         "detail": "Share your storefront link and consider a welcome coupon to get the first orders.",
                         "action": "Create a coupon"})
    return {"summary": summary, "insights": insights}


@router.get("/insights")
def insights(shop_id: int, user: User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    return build_insights(db, shop_id)


@router.post("/ask")
def ask(shop_id: int, body: AIAskIn, user: User = Depends(get_current_user),
        db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    _rate_check(user)
    data = build_insights(db, shop_id)
    if settings.OPENAI_API_KEY:
        try:
            return {"answer": ai_service.openai_ask(body.question, data), "mode": "openai"}
        except Exception:
            pass
    q = body.question.lower()
    s = data["summary"]
    if any(w in q for w in ("revenue", "sales", "earn", "income", "kamai")):
        answer = (f"In the last 30 days your shop made {s['revenue_30d']:,.2f} from "
                  f"{s['orders_30d']} orders.")
    elif any(w in q for w in ("stock", "inventory", "restock")):
        answer = (f"{s['low_stock']} product(s) are at or below their low-stock threshold. "
                  "Check the Inventory page to restock the most urgent ones first.")
    elif any(w in q for w in ("draft", "publish")):
        answer = f"You have {s['draft_products']} draft product(s) that customers cannot see yet."
    elif any(w in q for w in ("seo", "google", "search")):
        answer = (f"{s['missing_seo']} product(s) are missing SEO title/description. "
                  "Generate them in AI Studio and apply after reviewing.")
    elif any(w in q for w in ("image", "photo", "picture")):
        answer = f"{s['missing_images']} product(s) have no image yet."
    elif any(w in q for w in ("order",)):
        answer = f"You received {s['orders_30d']} orders in the last 30 days."
    else:
        tips = "; ".join(i["title"] for i in data["insights"][:3])
        answer = (f"Here is your shop snapshot: revenue (30d) {s['revenue_30d']:,.2f}, "
                  f"{s['orders_30d']} orders, {s['low_stock']} low-stock, "
                  f"{s['draft_products']} drafts. Key points: {tips}.")
    return {"answer": answer, "mode": "local"}
