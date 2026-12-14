import csv
import io
import secrets

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_membership
from app.core.config import settings
from app.core.database import get_db
from app.models import (Category, Coupon, InventoryMovement, Product,
                        ProductImage, ProductVariant, User)
from app.schemas import BulkIn, CategoryIn, CouponIn, InventoryAdjustIn, ProductIn
from app.services.common import (audit, category_out, coupon_out, iso, paginate,
                                 product_out, slugify, unique_slug)

router = APIRouter(prefix="/shops/{shop_id}", tags=["catalog"])

# ---------------- categories ----------------

@router.get("/categories")
def list_categories(shop_id: int, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    cats = (db.query(Category).filter(Category.shop_id == shop_id)
            .order_by(Category.sort_order, Category.id).all())
    return [category_out(db, c) for c in cats]


@router.post("/categories", status_code=201)
def create_category(shop_id: int, body: CategoryIn, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    if not body.name or not body.name.strip():
        raise HTTPException(422, "category name is required")
    cat = Category(shop_id=shop_id, name=body.name.strip(),
                   slug=unique_slug(db, Category, slugify(body.slug or body.name), shop_id=shop_id),
                   description=body.description or "", image_url=body.image_url or "",
                   sort_order=body.sort_order or 0,
                   is_active=True if body.is_active is None else body.is_active)
    db.add(cat)
    audit(db, shop_id, user, "category.created", cat.name)
    db.commit()
    db.refresh(cat)
    return category_out(db, cat)


@router.patch("/categories/{cid}")
def patch_category(shop_id: int, cid: int, body: CategoryIn,
                   user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    cat = db.query(Category).filter(Category.id == cid, Category.shop_id == shop_id).first()
    if not cat:
        raise HTTPException(404, "category not found")
    data = body.model_dump(exclude_unset=True)
    if data.get("slug"):
        data["slug"] = unique_slug(db, Category, slugify(data["slug"]), shop_id=shop_id, exclude_id=cid)
    for k, v in data.items():
        if v is not None:
            setattr(cat, k, v)
    db.commit()
    db.refresh(cat)
    return category_out(db, cat)


@router.delete("/categories/{cid}")
def delete_category(shop_id: int, cid: int, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    cat = db.query(Category).filter(Category.id == cid, Category.shop_id == shop_id).first()
    if not cat:
        raise HTTPException(404, "category not found")
    db.query(Product).filter(Product.category_id == cid).update({"category_id": None})
    db.delete(cat)
    audit(db, shop_id, user, "category.deleted", cat.name)
    db.commit()
    return {"message": "category deleted"}

# ---------------- products ----------------

def _apply_product_fields(db, shop_id, product, body: ProductIn, creating=False):
    data = body.model_dump(exclude_unset=not creating)
    images = data.pop("images", None)
    variants = data.pop("variants", None)
    if data.get("status") and data["status"] not in ("draft", "published", "archived"):
        raise HTTPException(422, "status must be draft, published or archived")
    if data.get("price") is not None and data["price"] < 0:
        raise HTTPException(422, "price cannot be negative")
    if data.get("category_id"):
        cat = db.query(Category).filter(Category.id == data["category_id"],
                                        Category.shop_id == shop_id).first()
        if not cat:
            raise HTTPException(422, "category does not belong to this shop")
    slug_src = data.pop("slug", None)
    for k, v in data.items():
        if v is not None or k in ("compare_at_price", "cost_price", "category_id"):
            setattr(product, k, v)
    if creating or slug_src:
        product.slug = unique_slug(db, Product, slugify(slug_src or product.title),
                                   shop_id=shop_id, exclude_id=product.id)
    db.flush()
    if images is not None:
        for img in list(product.images):
            db.delete(img)
        db.flush()
        for i, img in enumerate(images):
            if isinstance(img, dict):
                url, alt = img.get("url", ""), img.get("alt", "")
            else:
                url, alt = str(img), ""
            if url:
                db.add(ProductImage(product_id=product.id, url=url, alt=alt, sort_order=i))
    if variants is not None:
        for v in list(product.variants):
            db.delete(v)
        db.flush()
        for v in variants:
            vd = v if isinstance(v, dict) else v.model_dump()
            db.add(ProductVariant(product_id=product.id, name=vd["name"],
                                  sku=vd.get("sku") or "", price_delta=vd.get("price_delta") or 0,
                                  stock_quantity=vd.get("stock_quantity") or 0))
    db.flush()


@router.get("/products")
def list_products(shop_id: int, search: str = "", status: str = "",
                  category_id: int = None, featured: bool = None,
                  sort: str = "newest", page: int = 1, page_size: int = 20,
                  user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    q = db.query(Product).filter(Product.shop_id == shop_id)
    if search:
        like = f"%{search}%"
        q = q.filter(or_(Product.title.ilike(like), Product.sku.ilike(like)))
    if status:
        q = q.filter(Product.status == status)
    if category_id:
        q = q.filter(Product.category_id == category_id)
    if featured is not None:
        q = q.filter(Product.featured == featured)
    sorts = {"price_asc": Product.price.asc(), "price_desc": Product.price.desc(),
             "title": Product.title.asc(), "stock": Product.stock_quantity.asc(),
             "newest": Product.created_at.desc()}
    q = q.order_by(sorts.get(sort, Product.created_at.desc()), Product.id.desc())
    items, meta = paginate(q, page, page_size)
    return {"items": [product_out(db, p) for p in items], **meta}


@router.post("/products", status_code=201)
def create_product(shop_id: int, body: ProductIn, user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    if not body.title or not body.title.strip():
        raise HTTPException(422, "product title is required")
    product = Product(shop_id=shop_id, title=body.title.strip(), slug="temp")
    db.add(product)
    db.flush()
    _apply_product_fields(db, shop_id, product, body, creating=True)
    if product.stock_quantity:
        db.add(InventoryMovement(shop_id=shop_id, product_id=product.id,
                                 delta=product.stock_quantity, reason="initial stock"))
    audit(db, shop_id, user, "product.created", product.title)
    db.commit()
    db.refresh(product)
    return product_out(db, product)


@router.post("/products/bulk")
def bulk_products(shop_id: int, body: BulkIn, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    if body.action not in ("publish", "draft", "archive", "delete"):
        raise HTTPException(422, "invalid bulk action")
    products = db.query(Product).filter(Product.shop_id == shop_id,
                                        Product.id.in_(body.ids)).all()
    for p in products:
        if body.action == "delete":
            db.delete(p)
        else:
            p.status = {"publish": "published", "draft": "draft", "archive": "archived"}[body.action]
    audit(db, shop_id, user, "product.bulk", f"{body.action} x{len(products)}")
    db.commit()
    return {"message": f"{body.action} applied", "count": len(products)}


CSV_COLUMNS = ["title", "price", "compare_at_price", "sku", "stock_quantity",
               "category", "status", "short_description", "tags"]


@router.get("/products/export.csv")
def export_products(shop_id: int, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    products = db.query(Product).filter(Product.shop_id == shop_id).order_by(Product.id).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(CSV_COLUMNS)
    for p in products:
        writer.writerow([p.title, float(p.price or 0),
                         float(p.compare_at_price) if p.compare_at_price is not None else "",
                         p.sku or "", p.stock_quantity or 0,
                         p.category.name if p.category else "", p.status,
                         p.short_description or "", ";".join(p.tags or [])])
    return PlainTextResponse(buf.getvalue(), media_type="text/csv", headers={
        "Content-Disposition": "attachment; filename=products.csv"})


@router.post("/products/import")
async def import_products(shop_id: int, file: UploadFile = File(...),
                          user: User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    raw = await file.read()
    try:
        text = raw.decode("utf-8-sig")
    except Exception:
        raise HTTPException(422, "CSV file must be UTF-8 text")
    reader = csv.DictReader(io.StringIO(text))
    created, errors = 0, []
    for i, row in enumerate(reader, start=2):
        try:
            title = (row.get("title") or "").strip()
            if not title:
                raise ValueError("title is required")
            price = float(row.get("price") or 0)
            cat_name = (row.get("category") or "").strip()
            category_id = None
            if cat_name:
                cat = db.query(Category).filter(Category.shop_id == shop_id,
                                                Category.name.ilike(cat_name)).first()
                if not cat:
                    cat = Category(shop_id=shop_id, name=cat_name,
                                   slug=unique_slug(db, Category, slugify(cat_name), shop_id=shop_id))
                    db.add(cat)
                    db.flush()
                category_id = cat.id
            status = (row.get("status") or "draft").strip().lower()
            if status not in ("draft", "published", "archived"):
                status = "draft"
            cap = (row.get("compare_at_price") or "").strip()
            product = Product(
                shop_id=shop_id, category_id=category_id, title=title,
                slug=unique_slug(db, Product, slugify(title), shop_id=shop_id),
                price=price, compare_at_price=float(cap) if cap else None,
                sku=(row.get("sku") or "").strip(),
                stock_quantity=int(float(row.get("stock_quantity") or 0)),
                status=status, short_description=(row.get("short_description") or "").strip(),
                tags=[t.strip() for t in (row.get("tags") or "").split(";") if t.strip()])
            db.add(product)
            db.flush()
            created += 1
        except Exception as e:
            errors.append(f"row {i}: {e}")
    audit(db, shop_id, user, "product.import", f"created {created}, errors {len(errors)}")
    db.commit()
    return {"created": created, "errors": errors}


@router.get("/products/{pid}")
def get_product(shop_id: int, pid: int, user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    p = db.query(Product).filter(Product.id == pid, Product.shop_id == shop_id).first()
    if not p:
        raise HTTPException(404, "product not found")
    return product_out(db, p)


@router.patch("/products/{pid}")
def patch_product(shop_id: int, pid: int, body: ProductIn,
                  user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    p = db.query(Product).filter(Product.id == pid, Product.shop_id == shop_id).first()
    if not p:
        raise HTTPException(404, "product not found")
    _apply_product_fields(db, shop_id, p, body)
    audit(db, shop_id, user, "product.updated", p.title)
    db.commit()
    db.refresh(p)
    return product_out(db, p)


@router.delete("/products/{pid}")
def delete_product(shop_id: int, pid: int, user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    p = db.query(Product).filter(Product.id == pid, Product.shop_id == shop_id).first()
    if not p:
        raise HTTPException(404, "product not found")
    title = p.title
    db.delete(p)
    audit(db, shop_id, user, "product.deleted", title)
    db.commit()
    return {"message": "product deleted"}

# ---------------- uploads ----------------

ALLOWED_EXT = {"png", "jpg", "jpeg", "webp", "gif", "svg"}
ALLOWED_CT = {"image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"}


@router.post("/uploads/image")
async def upload_image(shop_id: int, file: UploadFile = File(...),
                       user: User = Depends(get_current_user),
                       db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else ""
    if ext not in ALLOWED_EXT:
        raise HTTPException(422, "only png, jpg, jpeg, webp, gif or svg images are allowed")
    if file.content_type and file.content_type not in ALLOWED_CT:
        raise HTTPException(422, "invalid image content type")
    data = await file.read()
    if len(data) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(413, "image must be 5MB or smaller")
    if not data:
        raise HTTPException(422, "empty file")
    settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    name = f"shop{shop_id}-{secrets.token_hex(8)}.{ext}"
    (settings.UPLOAD_DIR / name).write_bytes(data)
    return {"url": f"/uploads/{name}"}

# ---------------- inventory ----------------

def _inventory_item(p):
    stock = p.stock_quantity or 0
    threshold = p.low_stock_threshold if p.low_stock_threshold is not None else 5
    status = "out" if stock <= 0 else ("low" if stock <= threshold else "in")
    return {"product_id": p.id, "title": p.title, "sku": p.sku or "",
            "image_url": p.images[0].url if p.images else "",
            "stock_quantity": stock, "low_stock_threshold": threshold, "status": status}


@router.get("/inventory")
def inventory(shop_id: int, search: str = "", status: str = "all",
              user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    q = db.query(Product).filter(Product.shop_id == shop_id)
    if search:
        q = q.filter(Product.title.ilike(f"%{search}%"))
    items = [_inventory_item(p) for p in q.order_by(Product.title).all()]
    if status and status != "all":
        items = [i for i in items if i["status"] == status]
    return items


@router.post("/inventory/{product_id}/adjust")
def adjust_inventory(shop_id: int, product_id: int, body: InventoryAdjustIn,
                     user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    p = db.query(Product).filter(Product.id == product_id, Product.shop_id == shop_id).first()
    if not p:
        raise HTTPException(404, "product not found")
    new_stock = (p.stock_quantity or 0) + body.delta
    if new_stock < 0:
        raise HTTPException(409, "stock cannot go below zero")
    p.stock_quantity = new_stock
    db.add(InventoryMovement(shop_id=shop_id, product_id=p.id, delta=body.delta,
                             reason=body.reason or "manual adjustment"))
    audit(db, shop_id, user, "inventory.adjusted", f"{p.title} {body.delta:+d}")
    db.commit()
    db.refresh(p)
    return _inventory_item(p)


@router.get("/inventory/movements")
def movements(shop_id: int, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    rows = (db.query(InventoryMovement).filter(InventoryMovement.shop_id == shop_id)
            .order_by(InventoryMovement.id.desc()).limit(200).all())
    return [{"id": m.id, "product_id": m.product_id,
             "product_title": m.product.title if m.product else "",
             "delta": m.delta, "reason": m.reason or "", "created_at": iso(m.created_at)}
            for m in rows]

# ---------------- coupons ----------------

@router.get("/coupons")
def list_coupons(shop_id: int, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    get_membership(db, shop_id, user)
    return [coupon_out(c) for c in db.query(Coupon).filter(
        Coupon.shop_id == shop_id).order_by(Coupon.id.desc()).all()]


@router.post("/coupons", status_code=201)
def create_coupon(shop_id: int, body: CouponIn, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    if not body.code or not body.code.strip():
        raise HTTPException(422, "coupon code is required")
    code = body.code.strip().upper()
    if body.type not in ("percent", "fixed"):
        raise HTTPException(422, "type must be percent or fixed")
    if db.query(Coupon).filter(Coupon.shop_id == shop_id, Coupon.code == code).first():
        raise HTTPException(409, "coupon code already exists in this shop")
    coupon = Coupon(shop_id=shop_id, code=code, type=body.type, value=body.value or 0,
                    min_order=body.min_order or 0, max_uses=body.max_uses,
                    expires_at=body.expires_at.replace(tzinfo=None) if body.expires_at else None,
                    is_active=True if body.is_active is None else body.is_active)
    db.add(coupon)
    audit(db, shop_id, user, "coupon.created", code)
    db.commit()
    db.refresh(coupon)
    return coupon_out(coupon)


@router.patch("/coupons/{cid}")
def patch_coupon(shop_id: int, cid: int, body: CouponIn,
                 user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    coupon = db.query(Coupon).filter(Coupon.id == cid, Coupon.shop_id == shop_id).first()
    if not coupon:
        raise HTTPException(404, "coupon not found")
    data = body.model_dump(exclude_unset=True)
    if data.get("code"):
        data["code"] = data["code"].strip().upper()
        clash = db.query(Coupon).filter(Coupon.shop_id == shop_id, Coupon.code == data["code"],
                                        Coupon.id != cid).first()
        if clash:
            raise HTTPException(409, "coupon code already exists in this shop")
    if data.get("expires_at") is not None:
        data["expires_at"] = data["expires_at"].replace(tzinfo=None)
    for k, v in data.items():
        setattr(coupon, k, v)
    db.commit()
    db.refresh(coupon)
    return coupon_out(coupon)


@router.delete("/coupons/{cid}")
def delete_coupon(shop_id: int, cid: int, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    get_membership(db, shop_id, user, min_role="manager")
    coupon = db.query(Coupon).filter(Coupon.id == cid, Coupon.shop_id == shop_id).first()
    if not coupon:
        raise HTTPException(404, "coupon not found")
    db.delete(coupon)
    db.commit()
    return {"message": "coupon deleted"}
