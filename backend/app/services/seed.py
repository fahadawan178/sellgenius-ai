"""Idempotent demo seed. Runs on startup when SEED_DEMO=true and no users exist.
All data here is clearly demo data stored in the database only."""
import random
from datetime import timedelta
from decimal import Decimal

from app.core.security import hash_password
from app.models import (Address, Category, Coupon, Customer, InventoryMovement,
                        Notification, Order, OrderItem, OrderStatusHistory,
                        Product, ProductImage, ProductVariant, Review, Shop,
                        ShopMember, User, utcnow)
from app.services.common import slugify

FASHION = [
    # title, price, compare, category, img, stock, featured, tags, short, variants
    ("Classic Cotton Kurta", 3499, 4499, "Men", "fashion-1", 42, True,
     ["kurta", "cotton", "eid"], "Breathable premium cotton kurta with neat stitching for everyday and festive wear.",
     [("Small", 0, 12), ("Medium", 0, 18), ("Large", 200, 12)]),
    ("Embroidered Lawn Suit", 5999, 7999, "Women", "fashion-2", 28, True,
     ["lawn", "embroidered", "summer"], "Three-piece embroidered lawn suit with a soft dupatta, made for Pakistani summers.",
     [("Small", 0, 8), ("Medium", 0, 12), ("Large", 300, 8)]),
    ("Slim Fit Denim Jeans", 2799, 3599, "Men", "fashion-3", 55, False,
     ["jeans", "denim"], "Stretchable slim-fit denim jeans that keep their shape wash after wash.",
     [("30", 0, 15), ("32", 0, 22), ("34", 0, 18)]),
    ("Floral Summer Dress", 4299, None, "Women", "fashion-4", 19, False,
     ["dress", "floral"], "Light floral summer dress with a comfortable, flowing fit.",
     [("Small", 0, 6), ("Medium", 0, 8), ("Large", 0, 5)]),
    ("Leather Wallet", 1499, 1999, "Accessories", "fashion-5", 80, True,
     ["wallet", "leather", "gift"], "Slim genuine-leather wallet with RFID-safe card slots and a coin pocket.",
     [("Brown", 0, 45), ("Black", 0, 35)]),
    ("Running Sneakers", 6499, 8499, "Footwear", "fashion-6", 34, True,
     ["sneakers", "running", "shoes"], "Cushioned running sneakers with breathable mesh for daily training.",
     [("UK 8", 0, 10), ("UK 9", 0, 14), ("UK 10", 0, 10)]),
    ("Winter Hoodie", 3199, 4199, "Men", "fashion-7", 4, False,
     ["hoodie", "winter"], "Warm fleece-lined hoodie with a kangaroo pocket and adjustable hood.",
     [("Medium", 0, 2), ("Large", 0, 2)]),
    ("Silk Scarf", 1199, None, "Accessories", "fashion-8", 60, False,
     ["scarf", "silk"], "Soft silk-blend scarf that pairs with both eastern and western outfits.",
     [("Maroon", 0, 30), ("Teal", 0, 30)]),
    ("Men Casual Oxford Shirt", 2499, 3299, "Men", "fashion-9", 48, False,
     ["shirt", "oxford", "formal"], "Smart oxford shirt with a clean collar, perfect for office and casual days.",
     [("Small", 0, 14), ("Medium", 0, 20), ("Large", 0, 14)]),
    ("Women Handbag", 3999, 5499, "Accessories", "fashion-10", 36, True,
     ["handbag", "bag", "women"], "Spacious everyday handbag with inner zip pocket and sturdy handles.",
     [("Black", 0, 18), ("Tan", 0, 18)]),
    ("Kids Denim Jacket", 2199, 2899, "Kids", "fashion-11", 30, False,
     ["kids", "denim", "jacket"], "Durable kids denim jacket with soft inner lining for chilly evenings.",
     [("5-6 Years", 0, 10), ("7-8 Years", 0, 12), ("9-10 Years", 0, 8)]),
    ("Men Polo T-Shirt", 1799, 2399, "Men", "fashion-12", 70, False,
     ["polo", "tshirt", "summer"], "Breathable pique polo with ribbed collar that keeps its shape.",
     [("Small", 0, 20), ("Medium", 0, 30), ("Large", 0, 20)]),
    ("Women Cotton Kurti", 2799, 3699, "Women", "fashion-13", 44, True,
     ["kurti", "cotton", "women"], "Printed cotton kurti with neat neckline, ideal for daily wear.",
     [("Small", 0, 14), ("Medium", 0, 18), ("Large", 0, 12)]),
    ("Leather Formal Shoes", 5499, 7499, "Footwear", "fashion-14", 26, False,
     ["shoes", "formal", "leather"], "Polished leather formal shoes with cushioned insole for all-day comfort.",
     [("UK 8", 0, 8), ("UK 9", 0, 10), ("UK 10", 0, 8)]),
    ("Women Heeled Sandals", 3299, 4299, "Footwear", "fashion-15", 32, False,
     ["sandals", "heels", "women"], "Elegant heeled sandals with ankle strap for parties and events.",
     [("UK 5", 0, 10), ("UK 6", 0, 12), ("UK 7", 0, 10)]),
    ("Canvas Tote Bag", 1299, 1799, "Accessories", "fashion-16", 85, False,
     ["tote", "bag", "canvas"], "Sturdy canvas tote for shopping, university and daily errands.",
     [("Natural", 0, 45), ("Black", 0, 40)]),
    ("Men Chinos Trousers", 2699, 3499, "Men", "fashion-17", 52, False,
     ["chinos", "trousers"], "Slim chinos in stretch cotton twill for a clean everyday look.",
     [("30", 0, 16), ("32", 0, 20), ("34", 0, 16)]),
    ("Women Maxi Dress", 4799, 6499, "Women", "fashion-18", 24, False,
     ["maxi", "dress", "women"], "Flowing maxi dress with soft drape for evenings and gatherings.",
     [("Small", 0, 8), ("Medium", 0, 10), ("Large", 0, 6)]),
    ("Unisex Baseball Cap", 899, 1299, "Accessories", "fashion-19", 110, False,
     ["cap", "summer"], "Adjustable cotton cap with curved brim for sun protection.",
     [("Black", 0, 55), ("Navy", 0, 55)]),
    ("Men Winter Jacket", 6999, 9499, "Men", "fashion-20", 20, True,
     ["jacket", "winter"], "Warm padded winter jacket with hood and zip pockets.",
     [("Medium", 0, 8), ("Large", 0, 8), ("XL", 300, 4)]),
    ("Women Cardigan Sweater", 3499, 4599, "Women", "fashion-21", 28, False,
     ["cardigan", "sweater", "winter"], "Soft knit cardigan that layers easily over kurtis and dresses.",
     [("Small", 0, 9), ("Medium", 0, 11), ("Large", 0, 8)]),
    ("Boys Graphic T-Shirt", 1199, 1599, "Kids", "fashion-22", 75, False,
     ["kids", "tshirt"], "Fun graphic tee in soft cotton for everyday play.",
     [("5-6 Years", 0, 25), ("7-8 Years", 0, 30), ("9-10 Years", 0, 20)]),
    ("Girls Party Frock", 3899, 4999, "Kids", "fashion-23", 22, False,
     ["kids", "frock", "party"], "Twirly party frock with comfortable lining for birthdays and Eid.",
     [("5-6 Years", 0, 8), ("7-8 Years", 0, 8), ("9-10 Years", 0, 6)]),
    ("Men Leather Belt", 1399, 1899, "Accessories", "fashion-24", 90, False,
     ["belt", "leather"], "Genuine leather belt with classic metal buckle, adjustable fit.",
     [("Brown", 0, 45), ("Black", 0, 45)]),
    ("Women Sunglasses", 1899, 2599, "Accessories", "fashion-25", 58, False,
     ["sunglasses", "summer"], "UV-protective sunglasses with lightweight frame and case.",
     [("Black", 0, 30), ("Brown", 0, 28)]),
    ("Men Sports Tracksuit", 4499, 5999, "Men", "fashion-26", 34, False,
     ["tracksuit", "sports"], "Two-piece tracksuit in breathable fabric for training and walks.",
     [("Medium", 0, 14), ("Large", 0, 12), ("XL", 0, 8)]),
    ("Women Denim Jacket", 3799, 4999, "Women", "fashion-27", 27, False,
     ["denim", "jacket", "women"], "Classic denim jacket that pairs with almost everything.",
     [("Small", 0, 9), ("Medium", 0, 10), ("Large", 0, 8)]),
    ("Traditional Waistcoat", 3299, 4499, "Men", "fashion-28", 31, True,
     ["waistcoat", "traditional", "eid"], "Tailored waistcoat to complete your kurta look for festive days.",
     [("Small", 0, 10), ("Medium", 0, 13), ("Large", 0, 8)]),
    ("Embroidered Peshawari Chappal", 2999, 3999, "Footwear", "fashion-29", 40, False,
     ["chappal", "traditional", "leather"], "Handmade leather Peshawari chappal with embroidered strap.",
     [("UK 8", 0, 12), ("UK 9", 0, 16), ("UK 10", 0, 12)]),
    ("Cotton Bed Sheet Set", 4299, 5999, "Home", "fashion-30", 38, True,
     ["bedsheet", "home", "cotton"], "Soft cotton bed sheet set with two pillow covers, king size.",
     [("King", 0, 22), ("Queen", -300, 16)]),
]

TECH = [
    ("Wireless Earbuds Pro", 4999, 6999, "Audio", "tech-1", 65, True,
     ["earbuds", "wireless", "bluetooth"], "Bluetooth 5.3 earbuds with deep bass, clear calls and a 30-hour charging case.",
     [("White", 0, 35), ("Black", 0, 30)]),
    ("Smart Watch Series 8", 8999, 11999, "Wearables", "tech-2", 27, True,
     ["smartwatch", "fitness"], "AMOLED smart watch with heart-rate, sleep and SpO2 tracking plus Bluetooth calling.",
     [("42mm", 0, 15), ("46mm", 500, 12)]),
    ("Mechanical Keyboard RGB", 7499, None, "Gaming", "tech-3", 22, False,
     ["keyboard", "gaming", "rgb"], "Hot-swappable mechanical keyboard with tactile switches and per-key RGB.",
     [("Blue Switch", 0, 11), ("Red Switch", 0, 11)]),
    ("Portable Power Bank 20000mAh", 3499, 4499, "Accessories", "tech-4", 90, True,
     ["powerbank", "charging"], "20000mAh fast-charging power bank with dual USB-C output for phones and tablets.",
     [("Black", 0, 90)]),
    ("Noise Cancelling Headphones", 12999, 16999, "Audio", "tech-5", 16, True,
     ["headphones", "anc"], "Over-ear headphones with active noise cancellation and 60-hour battery life.",
     [("Black", 0, 9), ("Silver", 0, 7)]),
    ("Gaming Mouse Wireless", 4299, 5499, "Gaming", "tech-6", 3, False,
     ["mouse", "gaming"], "Lightweight wireless gaming mouse with a 26K DPI sensor and zero-lag connection.",
     [("Black", 0, 3)]),
    ("USB-C Hub 7-in-1", 2999, None, "Accessories", "tech-7", 48, False,
     ["hub", "usb-c", "laptop"], "7-in-1 USB-C hub with HDMI, card reader and 100W pass-through charging.",
     [("Grey", 0, 48)]),
    ("Smart Speaker Mini", 5999, 7499, "Smart Home", "tech-8", 31, False,
     ["speaker", "smart-home"], "Compact smart speaker with room-filling sound and voice assistant support.",
     [("Charcoal", 0, 18), ("White", 0, 13)]),
    ("Bluetooth Portable Speaker", 5499, 7499, "Audio", "tech-9", 42, True,
     ["speaker", "bluetooth"], "Portable speaker with deep bass, 12-hour playtime and splash resistance.",
     [("Black", 0, 24), ("Blue", 0, 18)]),
    ("Wireless Charger Pad", 2499, 3499, "Accessories", "tech-10", 76, False,
     ["charger", "wireless"], "15W fast wireless charging pad with slim aluminium body.",
     [("Black", 0, 76)]),
    ("Aluminium Laptop Stand", 3299, 4499, "Accessories", "tech-11", 54, False,
     ["laptop", "stand", "desk"], "Foldable aluminium stand that raises your laptop to eye level.",
     [("Silver", 0, 54)]),
    ("LED Desk Lamp", 2899, 3999, "Smart Home", "tech-12", 47, False,
     ["lamp", "led", "desk"], "Dimmable LED desk lamp with warm-to-cool light modes.",
     [("White", 0, 47)]),
    ("Electric Toothbrush", 3999, 5499, "Personal Care", "tech-13", 39, False,
     ["toothbrush", "care"], "Sonic electric toothbrush with 3 modes and extra brush heads.",
     [("White", 0, 39)]),
    ("Hair Dryer Pro", 4599, 6299, "Personal Care", "tech-14", 33, False,
     ["hair", "dryer", "care"], "Fast-dry hair dryer with cool shot and concentrator nozzle.",
     [("Black", 0, 33)]),
    ("Mini Projector HD", 18999, 24999, "Home Entertainment", "tech-15", 14, True,
     ["projector", "movies"], "Compact HD projector for movie nights, up to 120-inch screen.",
     [("White", 0, 14)]),
    ("Action Camera 4K", 14999, 19999, "Cameras", "tech-16", 18, False,
     ["camera", "4k", "action"], "Waterproof 4K action camera with stabilisation and mounts.",
     [("Black", 0, 18)]),
    ("Camera Drone Quadcopter", 27999, 35999, "Cameras", "tech-17", 9, True,
     ["drone", "camera"], "Foldable camera drone with 25-minute flight time and GPS return.",
     [("Grey", 0, 9)]),
    ("Wireless Game Controller", 6499, 8499, "Gaming", "tech-18", 37, False,
     ["controller", "gaming"], "Wireless controller with low-latency connection and long battery.",
     [("Black", 0, 20), ("White", 0, 17)]),
    ("Gaming Headset RGB", 7999, 10999, "Gaming", "tech-19", 25, False,
     ["headset", "gaming", "rgb"], "Surround gaming headset with detachable mic and RGB rings.",
     [("Black", 0, 25)]),
    ("Portable SSD 512GB", 11999, 14999, "Storage", "tech-20", 29, False,
     ["ssd", "storage"], "Pocket-size 512GB SSD with fast USB-C transfers.",
     [("512GB", 0, 29)]),
    ("USB Flash Drive 128GB", 2199, 2999, "Storage", "tech-21", 120, False,
     ["usb", "storage"], "128GB metal USB 3.0 flash drive for files on the go.",
     [("128GB", 0, 120)]),
    ("WiFi Router Dual Band", 7499, 9999, "Networking", "tech-22", 31, False,
     ["router", "wifi"], "Dual-band WiFi router with strong coverage for home and office.",
     [("Black", 0, 31)]),
    ("Smart LED Bulb Pack", 3499, 4799, "Smart Home", "tech-23", 63, False,
     ["bulb", "smart-home", "led"], "App-controlled colour bulbs, pack of 2, voice assistant ready.",
     [("Pack of 2", 0, 63)]),
    ("CCTV Security Camera", 8999, 11999, "Smart Home", "tech-24", 21, True,
     ["cctv", "security", "camera"], "WiFi security camera with night vision and motion alerts.",
     [("White", 0, 21)]),
    ("Electric Kettle Steel", 4299, 5799, "Home Appliances", "tech-25", 45, False,
     ["kettle", "kitchen"], "1.8L stainless steel kettle with auto shut-off.",
     [("Silver", 0, 45)]),
    ("Digital Air Fryer", 16499, 21999, "Home Appliances", "tech-26", 17, True,
     ["airfryer", "kitchen"], "5.5L digital air fryer with presets for fries, chicken and more.",
     [("Black", 0, 17)]),
    ("Robot Vacuum Cleaner", 34999, 44999, "Home Appliances", "tech-27", 8, False,
     ["vacuum", "robot", "home"], "Robot vacuum with mapping, app control and auto recharge.",
     [("White", 0, 8)]),
    ("Digital Kitchen Scale", 1899, 2599, "Home Appliances", "tech-28", 68, False,
     ["scale", "kitchen"], "Precise 10kg kitchen scale with backlit display.",
     [("Silver", 0, 68)]),
    ("Laptop Backpack Anti-Theft", 4999, 6999, "Accessories", "tech-29", 41, False,
     ["backpack", "laptop"], "Anti-theft backpack with padded 15.6-inch laptop sleeve and USB port.",
     [("Black", 0, 23), ("Grey", 0, 18)]),
    ("Tablet Stand Holder", 1699, 2299, "Accessories", "tech-30", 72, False,
     ["tablet", "stand"], "Adjustable tablet and phone stand for desk and kitchen use.",
     [("Silver", 0, 72)]),
]

CUSTOMERS = [
    ("Ayesha Khan", "ayesha.khan@example.com", "0300-1234567", "Lahore"),
    ("Bilal Ahmed", "bilal.ahmed@example.com", "0321-7654321", "Karachi"),
    ("Fatima Noor", "fatima.noor@example.com", "0333-5550199", "Islamabad"),
    ("Usman Tariq", "usman.tariq@example.com", "0345-9876543", "Bahawalpur"),
    ("Hira Shahid", "hira.shahid@example.com", "0312-3456789", "Faisalabad"),
    ("Ali Raza", "ali.raza@example.com", "0301-2223344", "Multan"),
    ("customer@sellgenius.ai", None, "0300-0000000", "Bahawalpur"),  # demo customer account
]


def _make_shop(db, owner, name, slug, category, logo, banner, primary, accent,
               announcement, about, tone, audience, shipping, free_threshold, express, tax):
    shop = Shop(owner_id=owner.id, name=name, slug=slug, category=category,
                logo_url=logo, banner_url=banner, primary_color=primary,
                accent_color=accent, announcement=announcement, about=about,
                contact_email=owner.email, contact_phone="+92 300 1234567",
                address="Bahawalpur, Pakistan",
                shipping_info="Orders ship within 24 hours. Standard delivery 2-4 working days nationwide.",
                returns_info="Easy 7-day returns on unused items in original packaging.",
                currency="PKR", shipping_fee=shipping,
                free_shipping_threshold=free_threshold,
                express_shipping_fee=express, tax_percent=tax,
                brand_tone=tone, brand_audience=audience)
    db.add(shop)
    db.flush()
    db.add(ShopMember(shop_id=shop.id, user_id=owner.id, role="owner"))
    return shop


def _seed_catalog(db, shop, indexed_items):
    """indexed_items: list of (idx, item) so SKUs stay stable across upgrades."""
    categories = {c.name: c for c in db.query(Category).filter(Category.shop_id == shop.id).all()}
    products = []
    for idx, (title, price, compare, cat_name, img, stock, featured, tags, short, variants) in indexed_items:
        if cat_name not in categories:
            cat = Category(shop_id=shop.id, name=cat_name, slug=slugify(cat_name),
                           description=f"{cat_name} collection at {shop.name}",
                           sort_order=len(categories))
            db.add(cat)
            db.flush()
            categories[cat_name] = cat
        # One demo draft (Smart Speaker Mini) shows the draft workflow; rest published.
        status = "draft" if idx == 7 and shop.slug == "technova" else "published"
        p = Product(shop_id=shop.id, category_id=categories[cat_name].id, title=title,
                    slug=slugify(title), short_description=short,
                    description=short + "\n\nQuality-checked before dispatch and packed "
                    "securely so it reaches you in perfect condition. Cash on delivery, "
                    "JazzCash and Easypaisa are available at checkout.",
                    price=price, compare_at_price=compare, cost_price=round(price * 0.62),
                    sku=f"{shop.slug[:3].upper()}-{1000 + idx}", tags=tags,
                    seo_title=f"{title} | {shop.name}",
                    seo_description=short[:150], status=status, featured=featured,
                    stock_quantity=stock, low_stock_threshold=5)
        db.add(p)
        db.flush()
        db.add(ProductImage(product_id=p.id, url=f"/demo/{img}.jpg", alt=title, sort_order=0))
        for vname, delta, vstock in variants:
            db.add(ProductVariant(product_id=p.id, name=vname,
                                  sku=f"{p.sku}-{slugify(vname).upper()}",
                                  price_delta=delta, stock_quantity=vstock))
        db.add(InventoryMovement(shop_id=shop.id, product_id=p.id, delta=stock,
                                 reason="initial stock"))
        products.append(p)
    return products


def ensure_demo_catalog(db):
    """Idempotent upgrade: add missing demo products to existing demo shops.

    Only touches the two demo shops (by slug) and only adds products whose
    slug is missing there. Existing products/orders/users/coupons and any
    user-created shops/products are left untouched.
    """
    added = 0
    for slug, items in (("urbankart", FASHION), ("technova", TECH)):
        shop = db.query(Shop).filter(Shop.slug == slug).first()
        if not shop:
            continue
        existing = {p.slug for p in db.query(Product).filter(Product.shop_id == shop.id).all()}
        missing = [(idx, item) for idx, item in enumerate(items)
                   if slugify(item[0]) not in existing]
        if missing:
            _seed_catalog(db, shop, missing)
            added += len(missing)
    if added:
        db.commit()
    return added


def seed_demo(db):
    if db.query(User).first():
        ensure_demo_catalog(db)
        return False
    rng = random.Random(42)

    admin = User(name="Platform Admin", email="admin@sellgenius.ai",
                 password_hash=hash_password("Admin@123"), role="platform_admin")
    merchant = User(name="UrbanKart Owner", email="merchant@sellgenius.ai",
                    password_hash=hash_password("Merchant@123"), role="merchant")
    merchant2 = User(name="TechNova Owner", email="merchant2@sellgenius.ai",
                     password_hash=hash_password("Merchant@123"), role="merchant")
    customer_user = User(name="Demo Customer", email="customer@sellgenius.ai",
                         password_hash=hash_password("Customer@123"), role="customer")
    db.add_all([admin, merchant, merchant2, customer_user])
    db.flush()

    fashion_shop = _make_shop(
        db, merchant, "UrbanKart Fashion", "urbankart", "Fashion",
        "/demo/logo-urbankart.svg", "/demo/hero-fashion.jpg", "#7c3aed", "#f59e0b",
        "Free delivery on orders over Rs 5,000 — WELCOME10 for 10% off your first order",
        "UrbanKart Fashion brings everyday Pakistani style to your doorstep: "
        "kurtas, lawn, denim and accessories, quality-checked and delivered nationwide.",
        "friendly", "young shoppers in Pakistan who love value fashion",
        250, 5000, 500, 0)
    tech_shop = _make_shop(
        db, merchant2, "TechNova Gadgets", "technova", "Electronics",
        "/demo/logo-technova.svg", "/demo/hero-tech.jpg", "#0ea5e9", "#22c55e",
        "FLAT500 off orders over Rs 8,000 — genuine gadgets, fast nationwide delivery",
        "TechNova Gadgets stocks tested audio, wearables and gaming gear with "
        "honest specs and quick support on WhatsApp.",
        "professional", "tech lovers and gamers in Pakistan",
        300, 8000, 600, 0)

    fashion_products = _seed_catalog(db, fashion_shop, list(enumerate(FASHION)))
    tech_products = _seed_catalog(db, tech_shop, list(enumerate(TECH)))

    for shop in (fashion_shop, tech_shop):
        db.add(Coupon(shop_id=shop.id, code="WELCOME10", type="percent", value=10,
                      min_order=1000, max_uses=500, is_active=True))
        db.add(Coupon(shop_id=shop.id, code="FLAT500", type="fixed", value=500,
                      min_order=8000, max_uses=200, is_active=True))
    db.flush()

    statuses = ["delivered", "delivered", "delivered", "shipped", "processing",
                "confirmed", "pending", "delivered", "shipped", "cancelled"]
    payments = ["cash_on_delivery", "jazzcash", "easypaisa", "sandbox_card"]
    order_counter = 1001

    for shop, products, owner in ((fashion_shop, fashion_products, merchant),
                                  (tech_shop, tech_products, merchant2)):
        published = [p for p in products if p.status == "published"]
        customers = []
        for name, email, phone, city in CUSTOMERS:
            if email is None:
                name, email = "Demo Customer", "customer@sellgenius.ai"
            c = Customer(shop_id=shop.id, name=name, email=email, phone=phone, city=city)
            db.add(c)
            db.flush()
            db.add(Address(customer_id=c.id, shop_id=shop.id, name=name, phone=phone,
                           address=f"House 12, Street 4, {city}", city=city, is_default=True))
            customers.append(c)

        for i in range(12):  # 24 orders total across both shops
            cust = customers[i % len(customers)]
            chosen = rng.sample(published, k=rng.choice([1, 1, 2]))
            days_ago = rng.randint(0, 29)
            created = utcnow() - timedelta(days=days_ago, hours=rng.randint(0, 20))
            status = statuses[i % len(statuses)]
            subtotal = Decimal("0")
            lines = []
            for p in chosen:
                qty = rng.choice([1, 1, 2])
                unit = Decimal(str(p.price))
                lines.append((p, qty, unit))
                subtotal += unit * qty
            discount = Decimal("0")
            coupon_code = None
            if i % 4 == 0 and subtotal >= 1000:
                discount = (subtotal * Decimal("0.10")).quantize(Decimal("0.01"))
                coupon_code = "WELCOME10"
            shipping = Decimal("0") if (subtotal - discount) >= Decimal(str(shop.free_shipping_threshold)) \
                else Decimal(str(shop.shipping_fee))
            total = subtotal - discount + shipping
            payment_method = payments[i % len(payments)]
            payment_status = "paid" if status == "delivered" or payment_method == "sandbox_card" else "pending"
            if status == "cancelled" and payment_status == "paid":
                payment_status = "refunded"
            order = Order(order_number=f"SG-{order_counter}", shop_id=shop.id,
                          customer_id=cust.id, customer_name=cust.name, email=cust.email,
                          phone=cust.phone, address=f"House 12, Street 4, {cust.city}",
                          city=cust.city, shipping_method="standard",
                          payment_method=payment_method, payment_status=payment_status,
                          status=status, subtotal=subtotal, discount=discount,
                          shipping_fee=shipping, tax=0, total=total,
                          coupon_code=coupon_code, restocked=(status == "cancelled"),
                          created_at=created)
            order_counter += 1
            db.add(order)
            db.flush()
            for p, qty, unit in lines:
                if status != "cancelled":
                    p.stock_quantity = max(0, (p.stock_quantity or 0) - qty)
                    db.add(InventoryMovement(shop_id=shop.id, product_id=p.id, delta=-qty,
                                             reason=f"order {order.order_number}",
                                             created_at=created))
                db.add(OrderItem(order_id=order.id, product_id=p.id, product_title=p.title,
                                 unit_price=unit, quantity=qty, line_total=unit * qty,
                                 image_url=p.images[0].url if p.images else ""))
            db.add(OrderStatusHistory(order_id=order.id, status="pending",
                                      note="Order placed", created_at=created))
            if status != "pending":
                db.add(OrderStatusHistory(order_id=order.id, status=status,
                                          note="Demo status update",
                                          created_at=created + timedelta(hours=5)))
            if coupon_code:
                coupon = db.query(Coupon).filter(Coupon.shop_id == shop.id,
                                                 Coupon.code == coupon_code).first()
                if coupon:
                    coupon.used_count = (coupon.used_count or 0) + 1

        review_data = [
            (published[0], "Ayesha Khan", 5, "Quality is exactly as shown. Delivery was quick too!"),
            (published[1], "Bilal Ahmed", 4, "Good value for money, packaging could be a bit better."),
            (published[2], "Fatima Noor", 5, "Ordered twice now, consistent quality every time."),
            (published[3], "Usman Tariq", 4, "Nice product, size chart was accurate."),
        ]
        for p, name, rating, comment in review_data:
            db.add(Review(shop_id=shop.id, product_id=p.id, name=name,
                          email="", rating=rating, comment=comment, status="approved",
                          created_at=utcnow() - timedelta(days=rng.randint(1, 20))))
        db.add(Review(shop_id=shop.id, product_id=published[4].id, name="Hira Shahid",
                      email="", rating=3, comment="Average experience, delivery took a while.",
                      status="pending", created_at=utcnow() - timedelta(days=2)))

        db.add(Notification(user_id=owner.id, shop_id=shop.id, type="order",
                            title="New order received",
                            message="A customer just placed an order on your storefront.",
                            created_at=utcnow() - timedelta(hours=3)))
        db.add(Notification(user_id=owner.id, shop_id=shop.id, type="stock",
                            title="Low stock alert",
                            message="Some products are running low. Check Inventory.",
                            created_at=utcnow() - timedelta(days=1)))
        db.add(Notification(user_id=owner.id, shop_id=shop.id, type="review",
                            title="New product review",
                            message="A customer left a 5-star review.",
                            is_read=True, created_at=utcnow() - timedelta(days=2)))

    db.commit()
    return True
