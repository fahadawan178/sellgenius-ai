from datetime import datetime, timezone

from sqlalchemy import (Boolean, Column, DateTime, ForeignKey, Index, Integer,
                        JSON, Numeric, String, Text, UniqueConstraint)
from sqlalchemy.orm import relationship

from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    name = Column(String(160), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(32), default="merchant", nullable=False)  # platform_admin|merchant|customer
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class Shop(Base):
    __tablename__ = "shops"
    id = Column(Integer, primary_key=True)
    owner_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    name = Column(String(200), nullable=False)
    slug = Column(String(200), unique=True, index=True, nullable=False)
    category = Column(String(120), default="")
    logo_url = Column(String(500), default="")
    banner_url = Column(String(500), default="")
    primary_color = Column(String(32), default="#6d28d9")
    accent_color = Column(String(32), default="#f59e0b")
    announcement = Column(String(300), default="")
    about = Column(Text, default="")
    contact_email = Column(String(255), default="")
    contact_phone = Column(String(60), default="")
    address = Column(String(400), default="")
    shipping_info = Column(Text, default="")
    returns_info = Column(Text, default="")
    currency = Column(String(10), default="PKR")
    shipping_fee = Column(Numeric(12, 2), default=250)
    free_shipping_threshold = Column(Numeric(12, 2), default=5000)
    express_shipping_fee = Column(Numeric(12, 2), default=500)
    tax_percent = Column(Numeric(6, 2), default=0)
    is_active = Column(Boolean, default=True, nullable=False)
    brand_tone = Column(String(60), default="professional")
    brand_audience = Column(String(300), default="")
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)
    owner = relationship("User")


class ShopMember(Base):
    __tablename__ = "shop_members"
    __table_args__ = (UniqueConstraint("shop_id", "user_id", name="uq_shop_member"),)
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    role = Column(String(32), default="staff", nullable=False)  # owner|manager|staff
    created_at = Column(DateTime, default=utcnow)
    user = relationship("User")
    shop = relationship("Shop")


class Category(Base):
    __tablename__ = "categories"
    __table_args__ = (UniqueConstraint("shop_id", "slug", name="uq_category_slug_per_shop"),)
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(160), nullable=False)
    slug = Column(String(200), nullable=False)
    description = Column(Text, default="")
    image_url = Column(String(500), default="")
    sort_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (
        UniqueConstraint("shop_id", "slug", name="uq_product_slug_per_shop"),
        Index("ix_products_shop_status", "shop_id", "status"),
    )
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), index=True, nullable=True)
    title = Column(String(300), nullable=False)
    slug = Column(String(320), nullable=False)
    short_description = Column(Text, default="")
    description = Column(Text, default="")
    price = Column(Numeric(12, 2), default=0, nullable=False)
    compare_at_price = Column(Numeric(12, 2), nullable=True)
    cost_price = Column(Numeric(12, 2), nullable=True)
    sku = Column(String(120), default="")
    tags = Column(JSON, default=list)
    seo_title = Column(String(300), default="")
    seo_description = Column(Text, default="")
    status = Column(String(32), default="draft", nullable=False)  # draft|published|archived
    featured = Column(Boolean, default=False)
    stock_quantity = Column(Integer, default=0, nullable=False)
    low_stock_threshold = Column(Integer, default=5)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)
    category = relationship("Category")
    images = relationship("ProductImage", cascade="all, delete-orphan", order_by="ProductImage.sort_order")
    variants = relationship("ProductVariant", cascade="all, delete-orphan")


class ProductImage(Base):
    __tablename__ = "product_images"
    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False)
    url = Column(String(600), nullable=False)
    alt = Column(String(300), default="")
    sort_order = Column(Integer, default=0)


class ProductVariant(Base):
    __tablename__ = "product_variants"
    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(200), nullable=False)
    sku = Column(String(120), default="")
    price_delta = Column(Numeric(12, 2), default=0)
    stock_quantity = Column(Integer, default=0)


class InventoryMovement(Base):
    __tablename__ = "inventory_movements"
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="SET NULL"), nullable=True)
    delta = Column(Integer, nullable=False)
    reason = Column(String(300), default="")
    created_at = Column(DateTime, default=utcnow)
    product = relationship("Product")


class Customer(Base):
    __tablename__ = "customers"
    __table_args__ = (UniqueConstraint("shop_id", "email", name="uq_customer_email_per_shop"),)
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(200), nullable=False)
    email = Column(String(255), index=True, nullable=False)
    phone = Column(String(60), default="")
    city = Column(String(120), default="")
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class Address(Base):
    __tablename__ = "addresses"
    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="CASCADE"), index=True, nullable=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=True)
    name = Column(String(200), default="")
    phone = Column(String(60), default="")
    address = Column(String(500), default="")
    city = Column(String(120), default="")
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)


class Coupon(Base):
    __tablename__ = "coupons"
    __table_args__ = (UniqueConstraint("shop_id", "code", name="uq_coupon_code_per_shop"),)
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    code = Column(String(80), nullable=False)
    type = Column(String(32), default="percent")  # percent|fixed
    value = Column(Numeric(12, 2), default=0)
    min_order = Column(Numeric(12, 2), default=0)
    max_uses = Column(Integer, nullable=True)
    used_count = Column(Integer, default=0)
    expires_at = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)


class Order(Base):
    __tablename__ = "orders"
    __table_args__ = (
        UniqueConstraint("shop_id", "idempotency_key", name="uq_order_idempotency_per_shop"),
        Index("ix_orders_shop_status", "shop_id", "status"),
    )
    id = Column(Integer, primary_key=True)
    order_number = Column(String(40), unique=True, index=True, nullable=False)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), index=True, nullable=True)
    customer_name = Column(String(200), nullable=False)
    email = Column(String(255), index=True, nullable=False)
    phone = Column(String(60), default="")
    address = Column(String(500), default="")
    city = Column(String(120), default="")
    shipping_method = Column(String(32), default="standard")
    payment_method = Column(String(40), default="cash_on_delivery")
    payment_status = Column(String(32), default="pending")  # pending|paid|failed|refunded
    status = Column(String(32), default="pending", nullable=False)
    subtotal = Column(Numeric(12, 2), default=0)
    discount = Column(Numeric(12, 2), default=0)
    shipping_fee = Column(Numeric(12, 2), default=0)
    tax = Column(Numeric(12, 2), default=0)
    total = Column(Numeric(12, 2), default=0)
    coupon_code = Column(String(80), nullable=True)
    internal_note = Column(Text, default="")
    idempotency_key = Column(String(200), nullable=True)
    restocked = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)
    items = relationship("OrderItem", cascade="all, delete-orphan")
    history = relationship("OrderStatusHistory", cascade="all, delete-orphan", order_by="OrderStatusHistory.id")


class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), index=True, nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    variant_id = Column(Integer, ForeignKey("product_variants.id", ondelete="SET NULL"), nullable=True)
    product_title = Column(String(300), nullable=False)
    variant_name = Column(String(200), nullable=True)
    unit_price = Column(Numeric(12, 2), default=0)
    quantity = Column(Integer, default=1)
    line_total = Column(Numeric(12, 2), default=0)
    image_url = Column(String(600), default="")


class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"
    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), index=True, nullable=False)
    status = Column(String(32), nullable=False)
    note = Column(String(400), default="")
    created_at = Column(DateTime, default=utcnow)


class Review(Base):
    __tablename__ = "reviews"
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(200), nullable=False)
    email = Column(String(255), default="")
    rating = Column(Integer, default=5)
    comment = Column(Text, default="")
    status = Column(String(32), default="approved")  # approved|pending|hidden
    created_at = Column(DateTime, default=utcnow)
    product = relationship("Product")


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=True)
    type = Column(String(60), default="info")
    title = Column(String(300), nullable=False)
    message = Column(Text, default="")
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)


class AIGeneration(Base):
    __tablename__ = "ai_generations"
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    mode = Column(String(32), default="local")  # openai|local
    status = Column(String(32), default="draft")  # draft|applied
    input = Column(JSON, default=dict)
    output = Column(JSON, default=dict)
    created_at = Column(DateTime, default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shops.id", ondelete="CASCADE"), index=True, nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_name = Column(String(200), default="")
    action = Column(String(120), nullable=False)
    detail = Column(Text, default="")
    created_at = Column(DateTime, default=utcnow)


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    token_hash = Column(String(128), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    revoked = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    token_hash = Column(String(128), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)
