import secrets
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import (Address, Category, Coupon, Customer, InventoryMovement,
                        Order, OrderItem, OrderStatusHistory, Product,
                        ProductVariant, Review, Shop, utcnow)
from app.schemas import CheckoutIn, CouponValidateIn, ReviewIn
from app.services.common import (audit, category_out, notify_shop, order_out,
                                 paginate, product_out, review_out, shop_out)

router = APIRouter(prefix="/store/{slug}", tags=["storefront"])


def _shop_or_404(db, slug):
    shop = db.query(Shop).filter(Shop.slug == slug).first()
    if not shop or not shop.is_active:
        raise HTTPException(404, "store not found")
    return shop


def _dec(v):
    return Decimal(str(v or 0)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


@router.get("")
def store_home(slug: str, db: Session = Depends(get_db)):
    shop = _shop_or_404(db, slug)
    out = shop_out(shop)
    cats = (db.query(Category).filter(Category.shop_id == shop.id,
                                      Category.is_active == True)  # noqa: E712
            .order_by(Category.sort_order, Category.id).all())
    out["categories"] = [category_out(db, c) for c in cats]
    return out


@router.get("/products")
def store_products(slug: str, search: str = "", category: str = "",
                   min_price: float = None, max_price: float = None,
                   sort: str = "newest", page: int = 1, page_size: int = 20,
                   db: Session = Depends(get_db)):
    shop = _shop_or_404(db, slug)
    q = db.query(Product).filter(Product.shop_id == shop.id, Product.status == "published")
    if search:
        q = q.filter(Product.title.ilike(f"%{search}%"))
    if category:
        q = q.join(Category, Category.id == Product.category_id).filter(Category.slug == category)
    if min_price is not None:
        q = q.filter(Product.price >= min_price)
    if max_price is not None:
        q = q.filter(Product.price <= max_price)
    sorts = {"price_asc": Product.price.asc(), "price_desc": Product.price.desc(),
             "title": Product.title.asc(), "newest": Product.created_at.desc()}
    q = q.order_by(sorts.get(sort, Product.created_at.desc()), Product.id.desc())
    items, meta = paginate(q, page, page_size)
    return {"items": [product_out(db, p) for p in items], **meta}


def _published_product(db, shop, product_slug):
    p = db.query(Product).filter(Product.shop_id == shop.id, Product.slug == product_slug,
                                 Product.status == "published").first()
    if not p:
        raise HTTPException(404, "product not found")
    return p


@router.get("/products/{product_slug}")
def store_product(slug: str, product_slug: str, db: Session = Depends(get_db)):
    shop = _shop_or_404(db, slug)
    p = _published_product(db, shop, product_slug)
    out = product_out(db, p)
    related_q = db.query(Product).filter(Product.shop_id == shop.id,
                                         Product.status == "published", Product.id != p.id)
    if p.category_id:
        related_q = related_q.filter(Product.category_id == p.category_id)
    out["related"] = [product_out(db, r) for r in related_q.limit(4).all()]
    return out


@router.get("/products/{product_slug}/reviews")
def store_reviews(slug: str, product_slug: str, db: Session = Depends(get_db)):
    shop = _shop_or_404(db, slug)
    p = _published_product(db, shop, product_slug)
    rows = (db.query(Review).filter(Review.product_id == p.id, Review.status == "approved")
            .order_by(Review.created_at.desc()).all())
    return [review_out(r) for r in rows]


@router.post("/products/{product_slug}/reviews", status_code=201)
def create_review(slug: str, product_slug: str, body: ReviewIn,
                  db: Session = Depends(get_db)):
    shop = _shop_or_404(db, slug)
    p = _published_product(db, shop, product_slug)
    if not body.name.strip():
        raise HTTPException(422, "name is required")
    rating = min(5, max(1, body.rating))
    review = Review(shop_id=shop.id, product_id=p.id, name=body.name.strip(),
                    email=(body.email or "").strip().lower(), rating=rating,
                    comment=body.comment or "", status="approved")
    db.add(review)
    notify_shop(db, shop.id, "review", "New product review",
                f"{body.name} rated {p.title} {rating}/5")
    db.commit()
    db.refresh(review)
    return review_out(review)


def validate_coupon(db, shop, code, subtotal: Decimal):
    """Returns (coupon_or_None, discount Decimal, message)."""
    if not code:
        return None, Decimal("0"), ""
    coupon = db.query(Coupon).filter(Coupon.shop_id == shop.id,
                                     Coupon.code == code.strip().upper()).first()
    if not coupon or not coupon.is_active:
        return None, Decimal("0"), "coupon code is not valid"
    if coupon.expires_at and coupon.expires_at < utcnow():
        return None, Decimal("0"), "coupon has expired"
    if coupon.max_uses is not None and (coupon.used_count or 0) >= coupon.max_uses:
        return None, Decimal("0"), "coupon usage limit reached"
    if subtotal < _dec(coupon.min_order):
        return None, Decimal("0"), f"minimum order of {float(coupon.min_order or 0):,.0f} required for this coupon"
    if coupon.type == "percent":
        discount = subtotal * _dec(coupon.value) / Decimal("100")
    else:
        discount = _dec(coupon.value)
    discount = min(discount, subtotal).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return coupon, discount, "coupon applied"


@router.post("/coupon/validate")
def coupon_validate(slug: str, body: CouponValidateIn, db: Session = Depends(get_db)):
    shop = _shop_or_404(db, slug)
    coupon, discount, message = validate_coupon(db, shop, body.code, _dec(body.subtotal))
    return {"valid": coupon is not None, "discount": float(discount), "message": message}


@router.post("/checkout", status_code=201)
def checkout(slug: str, body: CheckoutIn, db: Session = Depends(get_db)):
    shop = _shop_or_404(db, slug)
    if body.idempotency_key:
        existing = db.query(Order).filter(
            Order.shop_id == shop.id,
            Order.idempotency_key == body.idempotency_key).first()
        if existing:
            return order_out(existing, include_internal=False)
    if not body.items:
        raise HTTPException(422, "cart is empty")
    if not body.customer_name.strip() or not body.email.strip():
        raise HTTPException(422, "customer name and email are required")
    if body.shipping_method not in ("standard", "express"):
        raise HTTPException(422, "invalid shipping method")
    if body.payment_method not in ("sandbox_card", "cash_on_delivery", "jazzcash", "easypaisa"):
        raise HTTPException(422, "invalid payment method")

    # Validate + price everything server-side first (no client prices trusted).
    lines = []
    subtotal = Decimal("0")
    for item in body.items:
        if item.quantity < 1:
            raise HTTPException(422, "quantity must be at least 1")
        p = db.query(Product).filter(Product.id == item.product_id,
                                     Product.shop_id == shop.id,
                                     Product.status == "published").first()
        if not p:
            raise HTTPException(404, f"product {item.product_id} not available in this store")
        variant = None
        unit = _dec(p.price)
        if item.variant_id:
            variant = db.query(ProductVariant).filter(
                ProductVariant.id == item.variant_id,
                ProductVariant.product_id == p.id).first()
            if not variant:
                raise HTTPException(404, "variant not found for this product")
            unit = unit + _dec(variant.price_delta)
            if (variant.stock_quantity or 0) < item.quantity:
                raise HTTPException(409, f"insufficient stock for {p.title} ({variant.name})")
        if (p.stock_quantity or 0) < item.quantity:
            raise HTTPException(409, f"insufficient stock for {p.title}")
        line_total = (unit * item.quantity).quantize(Decimal("0.01"))
        subtotal += line_total
        lines.append((p, variant, unit, line_total, item.quantity))

    coupon, discount, coupon_msg = (None, Decimal("0"), "")
    if body.coupon_code:
        coupon, discount, coupon_msg = validate_coupon(db, shop, body.coupon_code, subtotal)
        if coupon is None:
            raise HTTPException(422, coupon_msg)

    if body.shipping_method == "express":
        shipping = _dec(shop.express_shipping_fee)
    else:
        threshold = _dec(shop.free_shipping_threshold)
        shipping = Decimal("0") if threshold > 0 and (subtotal - discount) >= threshold \
            else _dec(shop.shipping_fee)
    taxable = subtotal - discount
    tax = (taxable * _dec(shop.tax_percent) / Decimal("100")).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP)
    total = taxable + shipping + tax

    # Customer upsert + address record
    email = body.email.strip().lower()
    customer = db.query(Customer).filter(Customer.shop_id == shop.id,
                                         Customer.email == email).first()
    if not customer:
        customer = Customer(shop_id=shop.id, name=body.customer_name.strip(), email=email,
                            phone=body.phone or "", city=body.city or "")
        db.add(customer)
        db.flush()
    else:
        customer.name = body.customer_name.strip()
        customer.phone = body.phone or customer.phone
        customer.city = body.city or customer.city
    db.add(Address(customer_id=customer.id, shop_id=shop.id,
                   name=body.customer_name.strip(), phone=body.phone or "",
                   address=body.address or "", city=body.city or ""))

    while True:
        order_number = "SG-" + "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789")
                                       for _ in range(6))
        if not db.query(Order).filter(Order.order_number == order_number).first():
            break

    payment_status = "paid" if body.payment_method == "sandbox_card" else "pending"
    order = Order(order_number=order_number, shop_id=shop.id, customer_id=customer.id,
                  customer_name=body.customer_name.strip(), email=email,
                  phone=body.phone or "", address=body.address or "", city=body.city or "",
                  shipping_method=body.shipping_method, payment_method=body.payment_method,
                  payment_status=payment_status, status="pending",
                  subtotal=subtotal, discount=discount, shipping_fee=shipping,
                  tax=tax, total=total,
                  coupon_code=coupon.code if coupon else None,
                  idempotency_key=body.idempotency_key or None)
    db.add(order)
    db.flush()

    for p, variant, unit, line_total, qty in lines:
        p.stock_quantity = (p.stock_quantity or 0) - qty
        if variant:
            variant.stock_quantity = (variant.stock_quantity or 0) - qty
        db.add(InventoryMovement(shop_id=shop.id, product_id=p.id,
                                 variant_id=variant.id if variant else None,
                                 delta=-qty, reason=f"order {order_number}"))
        db.add(OrderItem(order_id=order.id, product_id=p.id,
                         variant_id=variant.id if variant else None,
                         product_title=p.title,
                         variant_name=variant.name if variant else None,
                         unit_price=unit, quantity=qty, line_total=line_total,
                         image_url=p.images[0].url if p.images else ""))
    if coupon:
        coupon.used_count = (coupon.used_count or 0) + 1
    db.add(OrderStatusHistory(order_id=order.id, status="pending", note="Order placed"))
    notify_shop(db, shop.id, "order", "New order received",
                f"{order_number} from {body.customer_name} — total {float(total):,.2f}")
    audit(db, shop.id, None, "order.created", f"{order_number} total {float(total):,.2f}")
    db.commit()
    db.refresh(order)
    return order_out(order, include_internal=False)


@router.get("/track")
def track_order(slug: str, order_number: str = "", contact: str = "",
                db: Session = Depends(get_db)):
    shop = _shop_or_404(db, slug)
    order = db.query(Order).filter(Order.shop_id == shop.id,
                                   Order.order_number == order_number.strip().upper()).first()
    if not order:
        raise HTTPException(404, "order not found")
    contact = contact.strip().lower()
    if contact and contact not in (order.email.lower(), (order.phone or "").lower()):
        raise HTTPException(404, "order not found")
    return order_out(order, include_internal=False)
