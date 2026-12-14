"""End-to-end API tests: auth, RBAC, tenant isolation, catalog, checkout,
coupons, orders, AI studio, analytics, admin and suspended shops."""
import uuid

from conftest import API, auth, login


def uniq(prefix):
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


# ---------------- auth ----------------

def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_register_login_me_and_duplicate_email(client):
    email = f"{uniq('user')}@example.com"
    r = client.post(f"{API}/auth/register",
                    json={"name": "Test User", "email": email, "password": "secret123"})
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["user"]["role"] == "merchant"  # register is always merchant
    me = client.get(f"{API}/auth/me", headers=auth(data["access_token"]))
    assert me.status_code == 200 and me.json()["email"] == email
    dup = client.post(f"{API}/auth/register",
                      json={"name": "Copy", "email": email, "password": "secret123"})
    assert dup.status_code == 409
    bad = client.post(f"{API}/auth/login", json={"email": email, "password": "wrong"})
    assert bad.status_code == 401


def test_refresh_and_forgot_reset(client):
    email = f"{uniq('reset')}@example.com"
    r = client.post(f"{API}/auth/register",
                    json={"name": "Reset User", "email": email, "password": "secret123"})
    refresh_token = r.json()["refresh_token"]
    refreshed = client.post(f"{API}/auth/refresh", json={"refresh_token": refresh_token})
    assert refreshed.status_code == 200 and refreshed.json()["access_token"]
    forgot = client.post(f"{API}/auth/forgot-password", json={"email": email})
    assert forgot.status_code == 200 and forgot.json().get("dev_reset_token")
    reset = client.post(f"{API}/auth/reset-password",
                        json={"token": forgot.json()["dev_reset_token"],
                              "new_password": "newsecret123"})
    assert reset.status_code == 200
    login(client, email, "newsecret123")


def test_seed_demo_data_present(client, merchant):
    shop_id = merchant["shop"]["id"]
    products = client.get(f"{API}/shops/{shop_id}/products?page_size=50",
                          headers=merchant["headers"]).json()
    assert products["total"] == 30
    orders = client.get(f"{API}/shops/{shop_id}/orders?page_size=50",
                        headers=merchant["headers"]).json()
    assert orders["total"] >= 12
    store = client.get(f"{API}/store/urbankart/products?page_size=50").json()
    assert store["total"] == 30  # all fashion products published
    tech_store = client.get(f"{API}/store/technova/products?page_size=50").json()
    assert tech_store["total"] == 29  # one tech product is a draft


# ---------------- tenant isolation + RBAC ----------------

def test_tenant_isolation(client, merchant, merchant2):
    a_shop = merchant["shop"]["id"]
    b = merchant2["headers"]
    assert client.get(f"{API}/shops/{a_shop}/products", headers=b).status_code == 403
    assert client.get(f"{API}/shops/{a_shop}/orders", headers=b).status_code == 403
    assert client.get(f"{API}/shops/{a_shop}", headers=b).status_code == 403
    assert client.patch(f"{API}/shops/{a_shop}", json={"name": "Hijacked"},
                        headers=b).status_code == 403
    assert client.get(f"{API}/shops/{a_shop}/analytics/overview",
                      headers=b).status_code == 403
    assert client.get(f"{API}/shops/{a_shop}/customers", headers=b).status_code == 403


def _make_member(client, merchant, role):
    email = f"{uniq(role)}@example.com"
    r = client.post(f"{API}/auth/register",
                    json={"name": f"{role} user", "email": email, "password": "secret123"})
    token = r.json()["access_token"]
    shop_id = merchant["shop"]["id"]
    added = client.post(f"{API}/shops/{shop_id}/members",
                        json={"email": email, "role": role}, headers=merchant["headers"])
    assert added.status_code == 201, added.text
    return {"email": email, "headers": auth(token)}


def test_rbac_staff_restrictions(client, merchant):
    shop_id = merchant["shop"]["id"]
    staff = _make_member(client, merchant, "staff")
    h = staff["headers"]
    # staff can view
    assert client.get(f"{API}/shops/{shop_id}/products", headers=h).status_code == 200
    assert client.get(f"{API}/shops/{shop_id}/orders", headers=h).status_code == 200
    # staff cannot write catalog / settings / team / coupons / AI
    assert client.post(f"{API}/shops/{shop_id}/products",
                       json={"title": "Staff Product", "price": 100},
                       headers=h).status_code == 403
    assert client.patch(f"{API}/shops/{shop_id}", json={"name": "Nope"},
                        headers=h).status_code == 403
    assert client.post(f"{API}/shops/{shop_id}/members",
                       json={"email": "x@example.com", "role": "staff"},
                       headers=h).status_code == 403
    assert client.post(f"{API}/shops/{shop_id}/coupons",
                       json={"code": "STAFF10", "type": "percent", "value": 10},
                       headers=h).status_code == 403
    assert client.post(f"{API}/shops/{shop_id}/ai/generate",
                       json={"name": "Thing"}, headers=h).status_code == 403
    # staff can update order status only, not payment
    orders = client.get(f"{API}/shops/{shop_id}/orders", headers=h).json()["items"]
    oid = orders[0]["id"]
    assert client.patch(f"{API}/shops/{shop_id}/orders/{oid}",
                        json={"payment_status": "paid"}, headers=h).status_code == 403


def test_rbac_manager_can_manage_but_not_team(client, merchant):
    shop_id = merchant["shop"]["id"]
    manager = _make_member(client, merchant, "manager")
    h = manager["headers"]
    created = client.post(f"{API}/shops/{shop_id}/products",
                          json={"title": uniq("Manager Product"), "price": 999,
                                "status": "draft", "stock_quantity": 5}, headers=h)
    assert created.status_code == 201, created.text
    assert client.post(f"{API}/shops/{shop_id}/members",
                       json={"email": "y@example.com", "role": "staff"},
                       headers=h).status_code == 403


# ---------------- catalog ----------------

def test_product_crud_and_draft_hidden_from_storefront(client, merchant):
    shop_id = merchant["shop"]["id"]
    h = merchant["headers"]
    title = uniq("Draft Widget")
    r = client.post(f"{API}/shops/{shop_id}/products",
                    json={"title": title, "price": 1500, "status": "draft",
                          "stock_quantity": 10, "images": ["/demo/fashion-1.svg"],
                          "variants": [{"name": "Red", "sku": "DW-RED",
                                        "price_delta": 100, "stock_quantity": 4}]},
                    headers=h)
    assert r.status_code == 201, r.text
    product = r.json()
    assert product["images"][0]["url"] == "/demo/fashion-1.svg"
    assert product["variants"][0]["name"] == "Red"
    # draft is invisible on the storefront
    assert client.get(f"{API}/store/urbankart/products/{product['slug']}").status_code == 404
    listing = client.get("/api/v1/store/urbankart/products?search=" + title).json()
    assert listing["total"] == 0
    # publish -> visible
    patched = client.patch(f"{API}/shops/{shop_id}/products/{product['id']}",
                           json={"status": "published", "price": 1600}, headers=h)
    assert patched.status_code == 200 and patched.json()["price"] == 1600
    assert client.get(f"{API}/store/urbankart/products/{product['slug']}").status_code == 200
    # delete
    assert client.delete(f"{API}/shops/{shop_id}/products/{product['id']}",
                         headers=h).status_code == 200
    assert client.get(f"{API}/shops/{shop_id}/products/{product['id']}",
                      headers=h).status_code == 404


def test_categories_coupons_inventory_csv_upload(client, merchant):
    shop_id = merchant["shop"]["id"]
    h = merchant["headers"]
    cat = client.post(f"{API}/shops/{shop_id}/categories",
                      json={"name": uniq("Cat")}, headers=h)
    assert cat.status_code == 201
    coupon = client.post(f"{API}/shops/{shop_id}/coupons",
                         json={"code": uniq("SAVE").upper(), "type": "percent",
                               "value": 15, "min_order": 500}, headers=h)
    assert coupon.status_code == 201, coupon.text
    inv = client.get(f"{API}/shops/{shop_id}/inventory?status=low", headers=h).json()
    assert all(i["status"] == "low" for i in inv)
    products = client.get(f"{API}/shops/{shop_id}/products", headers=h).json()["items"]
    pid = products[0]["id"]
    before = products[0]["stock_quantity"]
    adjusted = client.post(f"{API}/shops/{shop_id}/inventory/{pid}/adjust",
                           json={"delta": 5, "reason": "restock"}, headers=h)
    assert adjusted.status_code == 200
    assert adjusted.json()["stock_quantity"] == before + 5
    export = client.get(f"{API}/shops/{shop_id}/products/export.csv", headers=h)
    assert export.status_code == 200 and "title,price" in export.text
    csv_data = ("title,price,compare_at_price,sku,stock_quantity,category,status,"
                "short_description,tags\n"
                f"{uniq('Imported')},2000,,IMP-1,7,Men,published,Imported item,tag1;tag2\n")
    imported = client.post(f"{API}/shops/{shop_id}/products/import",
                           files={"file": ("p.csv", csv_data, "text/csv")}, headers=h)
    assert imported.status_code == 200 and imported.json()["created"] == 1
    upload = client.post(f"{API}/shops/{shop_id}/uploads/image",
                         files={"file": ("x.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
                         headers=h)
    assert upload.status_code == 200 and upload.json()["url"].startswith("/uploads/")
    bad = client.post(f"{API}/shops/{shop_id}/uploads/image",
                      files={"file": ("x.exe", b"MZ", "application/octet-stream")}, headers=h)
    assert bad.status_code == 422


# ---------------- checkout / orders ----------------

def _checkout_payload(product_id, key=None, **overrides):
    payload = {"customer_name": "Test Buyer", "email": f"{uniq('buyer')}@example.com",
               "phone": "0300-1112233", "address": "House 1, Street 2",
               "city": "Bahawalpur", "shipping_method": "standard",
               "payment_method": "cash_on_delivery",
               "idempotency_key": key or uniq("idem"),
               "items": [{"product_id": product_id, "quantity": 2}]}
    payload.update(overrides)
    return payload


def _create_published(client, merchant, price=2000, stock=10, variants=None):
    shop_id = merchant["shop"]["id"]
    body = {"title": uniq("Checkout Item"), "price": price, "status": "published",
            "stock_quantity": stock, "images": ["/demo/fashion-2.svg"]}
    if variants:
        body["variants"] = variants
    r = client.post(f"{API}/shops/{shop_id}/products", json=body,
                    headers=merchant["headers"])
    assert r.status_code == 201, r.text
    return r.json()


def test_checkout_success_stock_decrement_and_snapshot(client, merchant):
    shop_id = merchant["shop"]["id"]
    product = _create_published(client, merchant, price=2000, stock=10)
    r = client.post(f"{API}/store/urbankart/checkout",
                    json=_checkout_payload(product["id"]))
    assert r.status_code == 201, r.text
    order = r.json()
    assert order["order_number"].startswith("SG-")
    assert order["subtotal"] == 4000 and order["shipping_fee"] == 250
    assert order["total"] == 4250
    assert order["items"][0]["product_title"] == product["title"]
    assert order["items"][0]["unit_price"] == 2000
    after = client.get(f"{API}/shops/{shop_id}/products/{product['id']}",
                       headers=merchant["headers"]).json()
    assert after["stock_quantity"] == 8
    # price change afterwards does not rewrite the snapshot
    client.patch(f"{API}/shops/{shop_id}/products/{product['id']}",
                 json={"price": 9999}, headers=merchant["headers"])
    saved = client.get(f"{API}/shops/{shop_id}/orders/{order['id']}",
                       headers=merchant["headers"]).json()
    assert saved["items"][0]["unit_price"] == 2000
    # merchant got a notification
    notes = client.get(f"{API}/notifications", headers=merchant["headers"]).json()
    assert notes["unread"] >= 1
    # tracking works with matching contact
    tracked = client.get(f"{API}/store/urbankart/track",
                         params={"order_number": order["order_number"],
                                 "contact": order["email"]})
    assert tracked.status_code == 200


def test_checkout_insufficient_stock_409(client, merchant):
    product = _create_published(client, merchant, price=1000, stock=1)
    r = client.post(f"{API}/store/urbankart/checkout",
                    json=_checkout_payload(product["id"]))  # quantity 2 > stock 1
    assert r.status_code == 409


def test_checkout_idempotent_duplicate(client, merchant):
    shop_id = merchant["shop"]["id"]
    product = _create_published(client, merchant, price=1000, stock=10)
    key = uniq("same-key")
    first = client.post(f"{API}/store/urbankart/checkout",
                        json=_checkout_payload(product["id"], key=key))
    second = client.post(f"{API}/store/urbankart/checkout",
                         json=_checkout_payload(product["id"], key=key))
    assert first.status_code == 201 and second.status_code == 201
    assert first.json()["id"] == second.json()["id"]
    assert first.json()["order_number"] == second.json()["order_number"]
    after = client.get(f"{API}/shops/{shop_id}/products/{product['id']}",
                       headers=merchant["headers"]).json()
    assert after["stock_quantity"] == 8  # decremented once only


def test_coupon_validate_and_apply_at_checkout(client, merchant):
    product = _create_published(client, merchant, price=2000, stock=10)
    valid = client.post(f"{API}/store/urbankart/coupon/validate",
                        json={"code": "WELCOME10", "subtotal": 4000})
    assert valid.json() == {"valid": True, "discount": 400.0, "message": "coupon applied"}
    invalid = client.post(f"{API}/store/urbankart/coupon/validate",
                          json={"code": "NOPE123", "subtotal": 4000})
    assert invalid.json()["valid"] is False
    r = client.post(f"{API}/store/urbankart/checkout",
                    json=_checkout_payload(product["id"], coupon_code="WELCOME10"))
    assert r.status_code == 201, r.text
    order = r.json()
    assert order["discount"] == 400 and order["coupon_code"] == "WELCOME10"
    assert order["total"] == 4000 - 400 + 250


def test_order_status_flow_and_cancel_restock_once(client, merchant):
    shop_id = merchant["shop"]["id"]
    product = _create_published(client, merchant, price=1000, stock=5)
    order = client.post(f"{API}/store/urbankart/checkout",
                        json=_checkout_payload(product["id"],
                                               items=[{"product_id": product["id"],
                                                       "quantity": 3}])).json()
    assert client.get(f"{API}/shops/{shop_id}/products/{product['id']}",
                      headers=merchant["headers"]).json()["stock_quantity"] == 2
    confirmed = client.patch(f"{API}/shops/{shop_id}/orders/{order['id']}",
                             json={"status": "confirmed"}, headers=merchant["headers"])
    assert confirmed.json()["status"] == "confirmed"
    cancelled = client.patch(f"{API}/shops/{shop_id}/orders/{order['id']}",
                             json={"status": "cancelled"}, headers=merchant["headers"])
    assert cancelled.json()["status"] == "cancelled"
    assert client.get(f"{API}/shops/{shop_id}/products/{product['id']}",
                      headers=merchant["headers"]).json()["stock_quantity"] == 5
    # cancelling again must not restock twice
    client.patch(f"{API}/shops/{shop_id}/orders/{order['id']}",
                 json={"status": "pending"}, headers=merchant["headers"])
    client.patch(f"{API}/shops/{shop_id}/orders/{order['id']}",
                 json={"status": "cancelled"}, headers=merchant["headers"])
    assert client.get(f"{API}/shops/{shop_id}/products/{product['id']}",
                      headers=merchant["headers"]).json()["stock_quantity"] == 5
    history = client.get(f"{API}/shops/{shop_id}/orders/{order['id']}",
                         headers=merchant["headers"]).json()["status_history"]
    assert len(history) >= 3


# ---------------- AI studio ----------------

def test_ai_local_generate_history_and_apply(client, merchant):
    shop_id = merchant["shop"]["id"]
    h = merchant["headers"]
    product = _create_published(client, merchant, price=2500, stock=10)
    r = client.post(f"{API}/shops/{shop_id}/ai/generate",
                    json={"product_id": product["id"], "name": product["title"],
                          "category": "Fashion",
                          "features": ["soft cotton fabric", "neat stitching"],
                          "language": "Roman Urdu", "tone": "friendly",
                          "keywords": ["kurta", "cotton"]}, headers=h)
    assert r.status_code == 201, r.text
    gen = r.json()
    assert gen["mode"] == "local" and gen["status"] == "draft"
    assert gen["output"]["title"] and gen["output"]["bullets"]
    assert "soft cotton fabric" in gen["output"]["description"] or \
        "soft cotton fabric" in " ".join(gen["output"]["bullets"])
    history = client.get(f"{API}/shops/{shop_id}/ai/generations", headers=h).json()
    assert any(g["id"] == gen["id"] for g in history)
    applied = client.post(f"{API}/shops/{shop_id}/ai/generations/{gen['id']}/apply",
                          json={"product_id": product["id"],
                                "fields": ["seo_title", "seo_description", "tags"]},
                          headers=h)
    assert applied.status_code == 200, applied.text
    assert applied.json()["seo_title"] == gen["output"]["seo_title"]
    assert applied.json()["price"] == 2500  # AI never changes price/stock/status
    insights = client.get(f"{API}/shops/{shop_id}/ai/insights", headers=h).json()
    assert "revenue_30d" in insights["summary"] and insights["insights"]
    ask = client.post(f"{API}/shops/{shop_id}/ai/ask",
                      json={"question": "How is my revenue this month?"}, headers=h)
    assert ask.status_code == 200 and ask.json()["mode"] == "local"
    bulk = client.post(f"{API}/shops/{shop_id}/ai/bulk",
                       json={"product_ids": [product["id"]],
                             "language": "English", "tone": "professional"}, headers=h)
    assert bulk.status_code == 200 and len(bulk.json()["generations"]) == 1


# ---------------- analytics / admin / suspension ----------------

def test_analytics_aggregates(client, merchant):
    shop_id = merchant["shop"]["id"]
    data = client.get(f"{API}/shops/{shop_id}/analytics/overview?days=30",
                      headers=merchant["headers"]).json()
    assert data["revenue"] > 0 and data["orders"] >= 10
    assert len(data["sales_by_day"]) == 30
    assert data["top_products"] and data["recent_orders"]
    assert data["avg_order_value"] > 0
    assert data["status_breakdown"]


def test_admin_access_control(client, merchant, admin):
    assert client.get(f"{API}/admin/stats", headers=merchant["headers"]).status_code == 403
    assert client.get(f"{API}/admin/users", headers=merchant["headers"]).status_code == 403
    stats = client.get(f"{API}/admin/stats", headers=admin["headers"])
    assert stats.status_code == 200
    body = stats.json()
    assert body["shops"] >= 2 and body["users"] >= 4 and body["revenue"] > 0
    shops = client.get(f"{API}/admin/shops", headers=admin["headers"]).json()
    assert any(s["slug"] == "urbankart" and s["owner_name"] for s in shops)


def test_suspended_shop_blocked(client, merchant, admin):
    # create a fresh shop so we don't suspend the shared demo shop
    created = client.post(f"{API}/shops", json={"name": uniq("Suspend Me")},
                          headers=merchant["headers"])
    assert created.status_code == 201
    shop = created.json()
    suspended = client.patch(f"{API}/admin/shops/{shop['id']}",
                             json={"is_active": False}, headers=admin["headers"])
    assert suspended.status_code == 200 and suspended.json()["is_active"] is False
    blocked = client.get(f"{API}/shops/{shop['id']}/products",
                         headers=merchant["headers"])
    assert blocked.status_code == 403
    assert "suspended" in blocked.json()["detail"]
    assert client.get(f"{API}/store/{shop['slug']}").status_code == 404
    # restore
    client.patch(f"{API}/admin/shops/{shop['id']}", json={"is_active": True},
                 headers=admin["headers"])
    assert client.get(f"{API}/shops/{shop['id']}/products",
                      headers=merchant["headers"]).status_code == 200


def test_storefront_review_and_orders_mine(client, merchant):
    store = client.get(f"{API}/store/urbankart").json()
    assert store["slug"] == "urbankart" and store["categories"]
    products = client.get(f"{API}/store/urbankart/products").json()["items"]
    slug = products[0]["slug"]
    review = client.post(f"{API}/store/urbankart/products/{slug}/reviews",
                         json={"name": "Happy Buyer", "rating": 5,
                               "comment": "Great quality!"})
    assert review.status_code == 201 and review.json()["status"] == "approved"
    reviews = client.get(f"{API}/store/urbankart/products/{slug}/reviews").json()
    assert any(r["name"] == "Happy Buyer" for r in reviews)
    customer = login(client, "customer@sellgenius.ai", "Customer@123")
    mine = client.get(f"{API}/orders/mine", headers=auth(customer["access_token"]))
    assert mine.status_code == 200 and len(mine.json()) >= 1


def test_checkout_variant_stock_and_price_delta(client, merchant):
    shop_id = merchant["shop"]["id"]
    product = _create_published(
        client, merchant, price=1000, stock=10,
        variants=[{"name": "Large", "sku": "CV-L", "price_delta": 500,
                   "stock_quantity": 3}])
    variant_id = product["variants"][0]["id"]
    r = client.post(f"{API}/store/urbankart/checkout",
                    json=_checkout_payload(
                        product["id"],
                        items=[{"product_id": product["id"],
                                "variant_id": variant_id, "quantity": 2}]))
    assert r.status_code == 201, r.text
    assert r.json()["items"][0]["unit_price"] == 1500
    assert r.json()["items"][0]["variant_name"] == "Large"
    after = client.get(f"{API}/shops/{shop_id}/products/{product['id']}",
                       headers=merchant["headers"]).json()
    assert after["stock_quantity"] == 8
    assert after["variants"][0]["stock_quantity"] == 1
    # variant stock exhausted -> 409 even though product stock remains
    r2 = client.post(f"{API}/store/urbankart/checkout",
                     json=_checkout_payload(
                         product["id"],
                         items=[{"product_id": product["id"],
                                 "variant_id": variant_id, "quantity": 2}]))
    assert r2.status_code == 409
