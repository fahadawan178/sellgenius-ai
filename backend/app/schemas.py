from datetime import datetime
from typing import Any, List, Optional

from pydantic import BaseModel, Field


class RegisterIn(BaseModel):
    name: str
    email: str
    password: str


class LoginIn(BaseModel):
    email: str
    password: str


class RefreshIn(BaseModel):
    refresh_token: str


class LogoutIn(BaseModel):
    refresh_token: Optional[str] = None


class MePatch(BaseModel):
    name: Optional[str] = None


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str


class ForgotIn(BaseModel):
    email: str


class ResetIn(BaseModel):
    token: str
    new_password: str


class ShopCreate(BaseModel):
    name: str
    slug: Optional[str] = None
    category: Optional[str] = ""


class ShopPatch(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    category: Optional[str] = None
    logo_url: Optional[str] = None
    banner_url: Optional[str] = None
    primary_color: Optional[str] = None
    accent_color: Optional[str] = None
    announcement: Optional[str] = None
    about: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    address: Optional[str] = None
    shipping_info: Optional[str] = None
    returns_info: Optional[str] = None
    currency: Optional[str] = None
    shipping_fee: Optional[float] = None
    free_shipping_threshold: Optional[float] = None
    express_shipping_fee: Optional[float] = None
    tax_percent: Optional[float] = None
    brand_tone: Optional[str] = None
    brand_audience: Optional[str] = None


class MemberIn(BaseModel):
    email: str
    role: str = "staff"


class CategoryIn(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = ""
    image_url: Optional[str] = ""
    sort_order: Optional[int] = 0
    is_active: Optional[bool] = True


class VariantIn(BaseModel):
    name: str
    sku: Optional[str] = ""
    price_delta: float = 0
    stock_quantity: int = 0


class ProductIn(BaseModel):
    title: Optional[str] = None
    slug: Optional[str] = None
    category_id: Optional[int] = None
    short_description: Optional[str] = ""
    description: Optional[str] = ""
    price: Optional[float] = 0
    compare_at_price: Optional[float] = None
    cost_price: Optional[float] = None
    sku: Optional[str] = ""
    tags: List[str] = Field(default_factory=list)
    seo_title: Optional[str] = ""
    seo_description: Optional[str] = ""
    status: Optional[str] = "draft"
    featured: Optional[bool] = False
    stock_quantity: Optional[int] = 0
    low_stock_threshold: Optional[int] = 5
    images: Optional[List[Any]] = None  # [url strings] (dicts also accepted)
    variants: Optional[List[VariantIn]] = None


class BulkIn(BaseModel):
    action: str
    ids: List[int]


class InventoryAdjustIn(BaseModel):
    delta: int
    reason: Optional[str] = ""


class CouponIn(BaseModel):
    code: Optional[str] = None
    type: Optional[str] = "percent"
    value: Optional[float] = 0
    min_order: Optional[float] = 0
    max_uses: Optional[int] = None
    expires_at: Optional[datetime] = None
    is_active: Optional[bool] = True


class OrderPatch(BaseModel):
    status: Optional[str] = None
    payment_status: Optional[str] = None
    internal_note: Optional[str] = None


class ReviewPatch(BaseModel):
    status: str


class ReviewIn(BaseModel):
    name: str
    email: Optional[str] = ""
    rating: int = 5
    comment: Optional[str] = ""


class CouponValidateIn(BaseModel):
    code: str
    subtotal: float = 0


class CheckoutItem(BaseModel):
    product_id: int
    variant_id: Optional[int] = None
    quantity: int = 1


class CheckoutIn(BaseModel):
    customer_name: str
    email: str
    phone: Optional[str] = ""
    address: Optional[str] = ""
    city: Optional[str] = ""
    shipping_method: str = "standard"
    payment_method: str = "cash_on_delivery"
    coupon_code: Optional[str] = None
    idempotency_key: Optional[str] = None
    items: List[CheckoutItem]


class AIGenerateIn(BaseModel):
    product_id: Optional[int] = None
    name: str
    category: Optional[str] = ""
    features: List[str] = Field(default_factory=list)
    materials: Optional[str] = ""
    audience: Optional[str] = ""
    language: str = "English"
    tone: str = "professional"
    keywords: List[str] = Field(default_factory=list)


class AIApplyIn(BaseModel):
    product_id: int
    fields: List[str]


class AIBulkIn(BaseModel):
    product_ids: List[int]
    language: str = "English"
    tone: str = "professional"


class AIAskIn(BaseModel):
    question: str


class AdminUserPatch(BaseModel):
    is_active: Optional[bool] = None


class AdminShopPatch(BaseModel):
    is_active: Optional[bool] = None
