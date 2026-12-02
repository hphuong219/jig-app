"""Sinh bộ collection CFM cho trang API của Jig (Postman v2.1), từ schema GraphQL của bff-portal và bff-marketplace.

Chỉ có request ĐỌC, cộng hai lượt đăng nhập. Mỗi request lấy id từ request liệt kê phía trên nên chạy được thành luồng;
token do Jig tự lấy bằng request "Sign in" khi luồng cần mà chưa có.

    python3 bo-mau/tao_cfm.py                  # ghi bo-mau/cfm.postman_collection.json
    python3 bo-mau/tao_cfm.py --kiem <schema-portal> <schema-marketplace>
                                               # kiểm từng query với schema (cần graphql-core), không ghi gì

Không gửi request nào. Không có tài khoản hay mật khẩu trong tệp: {{ops_user}}, {{ops_pass}}, {{mkt_email}}, {{mkt_pass}}
là biến người dùng tự điền trong Settings của Jig.
"""
import json
import sys
from pathlib import Path

OUT = Path(__file__).with_name("cfm.postman_collection.json")
P, M = "portal", "marketplace"
PATH_RE = {P: "{{baseUrl}}/bff-portal/graphql", M: "{{baseUrl}}/bff-marketplace/graphql"}
CARD = {P: "ops_token", M: "mkt_token"}

# (thư mục, tên, bff, query, biến GraphQL, [(biến Jig, đường JSON)], cần đăng nhập)
CASES = [
    # ------------------------------------------------------------ Portal (ops.sit.classforme.vn)
    ("Portal/Session", "Who am I", P, "query Me { me { accountId email displayName roles } }", {}, [], True),
    ("Portal/Stores", "Store approval queue", P,
     "query StoreQueue($limit: Int) { storeApprovalQueue(limit: $limit) { total countPending countApproved countRejected "
     "items { storePageId slug storeName channelId moderationStatus submittedAt provisionState } } }",
     {"limit": 5}, [("ops_store_page_id", "data.storeApprovalQueue.items[0].storePageId")], True),
    ("Portal/Stores", "Store detail", P,
     "query StoreDetail($id: ID!) { storeDetail(id: $id) { domainTaken "
     "page { id slug name moderationStatus publicationStatus email phone address } "
     "approval { id status reason decidedAt } licenses { id name licenseNumber yearFrom yearTo } "
     "activity { id kindLabel fromStatusLabel toStatusLabel actorName occurredAt } } }",
     {"id": "{{ops_store_page_id}}"}, [], True),
    ("Portal/Stores", "Teachers of the store", P,
     "query StoreTeachers($id: ID!) { storeTeachers(storePageId: $id) { teacherPageId fullName slug relationshipStatus "
     "moderationStatus publicationStatus openReviews lastReviewAt } }",
     {"id": "{{ops_store_page_id}}"}, [], True),
    ("Portal/Stores", "Ratings of the store", P,
     "query StoreRatings($id: ID!) { ratingsOfStore(storePageId: $id, limit: 5) { total } }",
     {"id": "{{ops_store_page_id}}"}, [], True),
    ("Portal/Stores", "Store directory", P,
     "query StoreDirectory { storeDirectory(limit: 5) { total countPublished countPending countUnfinished "
     "items { storePageId slug name moderationStatus publicationStatus teacherCount productCount updatedAt } } }",
     {}, [], True),
    ("Portal/Products", "Product queue", P,
     "query ProductQueue { productQueue(filter: {limit: 5}) { total countPending countApproved countRejected "
     "items { storeName listingCount displayPrice priceUnit hasPrice product { id title productType approvalStatus stage enabled version updatedAt } } } }",
     {}, [("ops_product_id", "data.productQueue.items[0].product.id")], True),
    ("Portal/Products", "Product detail", P,
     "query Product($id: ID!) { product(id: $id) { storeName storeSlug storePageId languageLabel "
     "product { id title productType approvalStatus stage enabled version } "
     "listings { productName finalPrice priceUnit listing { id title stage } status { onMarketplace blockLabels } } "
     "teachers { fullName roleLabel moderationStatus relationshipStatus } "
     "history { id kindLabel fromStatusLabel toStatusLabel actorName occurredAt } } }",
     {"id": "{{ops_product_id}}"}, [], True),
    ("Portal/Products", "Ratings of the product", P,
     "query ProductRatings($id: ID!) { ratingsOfProduct(productId: $id, limit: 5) { total } }",
     {"id": "{{ops_product_id}}"}, [], True),
    ("Portal/Listings", "Listing queue", P,
     "query ListingQueue { listingQueue(filter: {limit: 5}) { total countOnMarket countSuspended countRevoked "
     "items { productName storeName finalPrice priceUnit listing { id productId title stage version } status { onMarketplace blockLabels } } } }",
     {}, [("ops_listing_id", "data.listingQueue.items[0].listing.id")], True),
    ("Portal/Listings", "Listing detail", P,
     "query Listing($id: ID!) { listing(id: $id) { "
     "row { productName storeName finalPrice priceUnit listing { id title stage } status { onMarketplace blockLabels } } "
     "teachers { fullName roleLabel moderationStatus } changes { id changeKind actorName occurredAt } } }",
     {"id": "{{ops_listing_id}}"}, [], True),
    ("Portal/Listings", "Classes of the listing", P,
     "query ListingClasses($id: ID!) { lopHocCuaHang(listingId: $id) { listingId sourceOfferId productTypeCode applicable "
     "classroom { reference name statusLabel learnerCount maxLearners } learners { learnerName orderCode statusCode changedAt } } }",
     {"id": "{{ops_listing_id}}"}, [], True),
    ("Portal/Teachers", "Teacher review queue", P,
     "query TeacherQueue { teacherReviewQueue(limit: 5) { total openCountProfile openCountCapability "
     "items { id teacherPageId kind teacherName storeName status receivedAt } } }",
     {}, [("ops_teacher_review_id", "data.teacherReviewQueue.items[0].id")], True),
    ("Portal/Teachers", "Teacher review detail", P,
     "query TeacherReview($id: ID!) { teacherReview(id: $id) { reason decidedBy version suggestedSlug "
     "item { id teacherName kind status storeName } history { id kindLabel actorName occurredAt } } }",
     {"id": "{{ops_teacher_review_id}}"}, [], True),
    ("Portal/Teachers", "Competency queue", P,
     "query CompetencyQueue { teacherCompetencyQueue(limit: 5) { total openCount items { teacherPageId teacherName storeName receivedAt } } }",
     {}, [], True),
    ("Portal/Orders", "Order counters", P,
     "query OrderCounters { demDonHang { canXuLy choThanhToan daTraHomNay tienThu7Ngay donThu7Ngay } }", {}, [], True),
    ("Portal/Orders", "Orders", P,
     "query Orders { donHang(limit: 5) { total items { code status channel buyerName amountTotal payableTotal currency paymentStatus createdAt } } }",
     {}, [("ops_ma_don", "data.donHang.items[0].code")], True),
    ("Portal/Orders", "Order detail", P,
     "query Order($maDon: String!) { chiTietDonHang(maDon: $maDon) { pendingRefundAmount "
     "order { code status paymentStatus buyerName amountTotal payableTotal createdAt } history { kind actor text at } "
     "payments { code method status amount paidAt } storeDelivery { storeId status attempts } "
     "transactions { transactionCode typeLabel statusLabel amount occurredAt } } }",
     {"maDon": "{{ops_ma_don}}"}, [], True),
    ("Portal/Orders", "Ratings of the order", P,
     "query OrderRatings($maDon: String!) { ratingsOfOrder(maDon: $maDon) { enrolled lines { lineId title count score scoreText } } }",
     {"maDon": "{{ops_ma_don}}"}, [], True),
    ("Portal/Accounts", "Account directory", P,
     "query Accounts { danhBaTaiKhoan(limit: 5) { total items { accountId email fullName status roles updatedAt } } }",
     {}, [("ops_account_id", "data.danhBaTaiKhoan.items[0].accountId")], True),
    ("Portal/Accounts", "Account detail", P,
     "query Account($id: ID!) { chiTietTaiKhoan(accountId: $id) { accountId email fullName status createdAt lastLoginReadable "
     "roles { role scope grantedAt revokedAt } statusChanges { from to reason occurredAt } } }",
     {"id": "{{ops_account_id}}"}, [], True),
    ("Portal/Catalog", "Taxonomy tree", P,
     "query Taxonomy { taxonomyTree { nodes { id code parentId name depth status serviceCount } audiences { code name active } } }",
     {}, [], True),
    ("Portal/Catalog", "Services", P,
     "query Services { services(limit: 5) { total items { id code name status lifecycleStatus usageCount } } }",
     {}, [("ops_service_id", "data.services.items[0].id")], True),
    ("Portal/Catalog", "Service detail", P,
     "query Service($id: ID!) { service(id: $id) { id code name status version publishedVersion "
     "channels { channelId status lastError lastSyncedAt } } }",
     {"id": "{{ops_service_id}}"}, [], True),
    ("Portal/Catalog", "Pricing models", P,
     "query PricingModels { pricingModels { id name kind enabled isDefault storePricePercent platformFeePercent } }",
     {}, [("ops_pricing_model_id", "data.pricingModels[0].id")], True),
    ("Portal/Catalog", "Pricing model detail", P,
     "query PricingModel($id: ID!) { pricingModel(id: $id) { id name kind validFrom validTo enabled isDefault version updatedAt } }",
     {"id": "{{ops_pricing_model_id}}"}, [], True),
    ("Portal/Promotions", "Promotions", P,
     "query Promotions { khuyenMai(limit: 5) { total totalStoreCost items { id code name storeName status startsAt endsAt used usageLimit } } }",
     {}, [("ops_khuyen_mai_id", "data.khuyenMai.items[0].id")], True),
    ("Portal/Promotions", "Promotion detail", P,
     "query Promotion($id: ID!) { chiTietKhuyenMai(id: $id) { promotion { id code name status } "
     "history { version changeKind changeSummary changedAt } } }",
     {"id": "{{ops_khuyen_mai_id}}"}, [], True),
    ("Portal/Change requests", "Change requests", P,
     "query ChangeRequests { yeuCauThayDoiOps(filter: {limit: 5}) { total items { requestId requestCode orderId statusCode createdAt } } }",
     {}, [("ops_yeu_cau_id", "data.yeuCauThayDoiOps.items[0].requestId")], True),
    ("Portal/Change requests", "Change request detail", P,
     "query ChangeRequest($id: ID!) { chiTietYeuCauOps(id: $id) { financialStatus request { requestId requestCode statusCode updatedAt } } }",
     {"id": "{{ops_yeu_cau_id}}"}, [], True),
    ("Portal/Integration", "Integration stats", P,
     "query IntegrationStats { integrationStats { activeChannels escalated retryPending } channels { channelId status createdAt } }",
     {}, [], True),
    ("Portal/Integration", "Deliveries", P,
     "query Deliveries { deliveries(limit: 5) { total items { id code channelId direction messageType status attempts lastErrorCode updatedAt } } }",
     {}, [("ops_delivery_id", "data.deliveries.items[0].id")], True),
    ("Portal/Integration", "Delivery detail", P,
     "query Delivery($id: ID!) { delivery(id: $id) { delivery { id code status attempts } "
     "attempts { attemptNo kind result errorCode occurredAt } } }",
     {"id": "{{ops_delivery_id}}"}, [], True),
    ("Portal/Notifications", "Admin notifications", P,
     "query AdminNotifications { soThongBaoQuanTriChuaDoc thongBaoQuanTri(limit: 10) { total unread items { id eventType title createdAt readAt } } }",
     {}, [], True),
    ("Portal/Notifications", "Rating overview", P,
     "query RatingOverview { ratingOverview { teacherCount storeCount productCount ratingCount stats { score count newCount lowCount } } }",
     {}, [], True),
    # ------------------------------------------------------------ Marketplace (sit.classforme.vn)
    ("Marketplace/Stores", "Published stores", M,
     "query PublishedStores { publishedStores(limit: 5) { slug name listingCount teacherCount rating { score count } } }",
     {}, [("mkt_store_slug", "data.publishedStores[0].slug")], False),
    ("Marketplace/Stores", "Store page", M,
     "query Store($slug: String!) { store(slug: $slug) { slug name domain address teacherCount courseCount "
     "services { code name } teachers { slug fullName storeSlug } rating { score count } } }",
     {"slug": "{{mkt_store_slug}}"}, [], False),
    ("Marketplace/Stores", "Store ratings", M,
     "query StoreRatings($slug: String!) { storeRatings(storeSlug: $slug) { total scoreCounts { score count } items { score comment ratedAt } } }",
     {"slug": "{{mkt_store_slug}}"}, [], False),
    ("Marketplace/Stores", "Store directory", M,
     "query StoreDirectory { storeDirectory(filter: {limit: 5}) { total } }", {}, [], False),
    ("Marketplace/Teachers", "Teacher directory", M,
     "query Teachers { teacherDirectory(filter: {limit: 5}) { total items { slug fullName storeSlug storeName courseCount } } }",
     {}, [("mkt_teacher_slug", "data.teacherDirectory.items[0].slug"), ("mkt_teacher_store_slug", "data.teacherDirectory.items[0].storeSlug")], False),
    ("Marketplace/Teachers", "Teacher page", M,
     "query Teacher($store: String!, $teacher: String!) { teacher(storeSlug: $store, teacherSlug: $teacher) { slug fullName headline storeName "
     "subjects courseCount competencies { subject topic levels } rating { score count } } }",
     {"store": "{{mkt_teacher_store_slug}}", "teacher": "{{mkt_teacher_slug}}"}, [], False),
    ("Marketplace/Teachers", "Teacher ratings", M,
     "query TeacherRatings($store: String!, $teacher: String!) { teacherRatings(storeSlug: $store, teacherSlug: $teacher, limit: 5) { total } }",
     {"store": "{{mkt_teacher_store_slug}}", "teacher": "{{mkt_teacher_slug}}"}, [], False),
    ("Marketplace/Listings", "Search listings", M,
     "query Search { searchListings(filter: {}) { total items { id title productType storeName displayPrice priceUnit hasPrice coTheMua } } }",
     {}, [("mkt_listing_id", "data.searchListings.items[0].id")], False),
    ("Marketplace/Listings", "Listing page", M,
     "query Listing($id: ID!) { listing(id: $id) { sourceListingId sourceProductId "
     "card { id title storeName displayPrice priceUnit coTheMua lyDoKhongMua } } }",
     {"id": "{{mkt_listing_id}}"}, [], False),
    ("Marketplace/Listings", "Listing ratings", M,
     "query ListingRatings($id: ID!) { listingRatings(id: $id, limit: 5) { total scoreCounts { score count } } }",
     {"id": "{{mkt_listing_id}}"}, [], False),
    ("Marketplace/Listings", "Featured listings", M,
     "query Featured { featuredListings { id title storeName displayPrice } featuredTeachers(limit: 5) { slug fullName storeSlug } }",
     {}, [], False),
    ("Marketplace/Listings", "Provinces", M,
     "query Provinces { donViHanhChinh { code name level } }", {}, [], False),
    ("Marketplace/My account", "Who am I", M,
     "query Me { toiLaAi { accountId email fullName status roles } soThongBaoChuaDoc }", {}, [], True),
    ("Marketplace/My account", "My profile and children", M,
     "query Profile { hoSoCuaToi { accountId email fullName phone status address { provinceName districtName wardName } } "
     "dsConCuaToi { id fullName email } }", {}, [], True),
    ("Marketplace/My account", "My notifications", M,
     "query Notifications { thongBaoCuaToi(limit: 10) { total unread items { id eventType title createdAt readAt } } }", {}, [], True),
    ("Marketplace/My account", "My orders", M,
     "query MyOrders { donHangCuaToi(page: 1) { total page pageSize items { code status paymentStatus payableTotal createdAt } } }",
     {}, [("mkt_ma_don", "data.donHangCuaToi.items[0].code")], True),
    ("Marketplace/My account", "My order detail", M,
     "query MyOrder($maDon: String!) { chiTietDonCuaToi(maDon: $maDon) { code status paymentStatus payableTotal "
     "lines { lineId title storeName learnerName amount } } }",
     {"maDon": "{{mkt_ma_don}}"}, [], True),
    ("Marketplace/My account", "My change requests", M,
     "query MyChangeRequests { yeuCauThayDoiCuaToi(filter: {limit: 5}) { total items { requestId requestCode statusCode createdAt } } }",
     {}, [], True),
]

LOGIN = [
    {"name": "Portal/Session", "item": {
        "name": "Sign in", "event": [{"listen": "test", "script": {"type": "text/javascript", "exec": [
            "pm.test(\"Signed in\", function () { pm.response.to.have.status(200); });",
            "var jsonData = pm.response.json();",
            "pm.expect(jsonData.access_token).to.exist;",
            "pm.environment.set(\"ops_token\", jsonData.access_token);"]}}],
        "request": {"method": "POST", "header": [{"key": "Origin", "value": "{{ops_origin}}"}, {"key": "Content-Type", "value": "application/json"}],
                    "body": {"mode": "raw", "raw": "{\"ten_dang_nhap\": \"{{ops_user}}\", \"mat_khau\": \"{{ops_pass}}\", \"ghi_nho\": false}"},
                    "url": {"raw": "{{baseUrl}}/bff-portal/auth/dang-nhap"},
                    "description": "REST sign-in of bff-portal. Origin must be the admin web (WEB_ORIGIN), or the BFF answers 403 NGUON_KHONG_HOP_LE. 5 wrong passwords in 15 minutes lock the name for a while."}}},
    {"name": "Marketplace/Session", "item": {
        "name": "Sign in", "event": [{"listen": "test", "script": {"type": "text/javascript", "exec": [
            "pm.test(\"Signed in\", function () { pm.response.to.have.status(200); });",
            "var jsonData = pm.response.json();",
            "pm.expect(jsonData.errors).to.not.exist;",
            "pm.expect(jsonData.data.dangNhap.accessToken).to.exist;",
            "pm.environment.set(\"mkt_token\", jsonData.data.dangNhap.accessToken);"]}}],
        "request": {"method": "POST", "header": [{"key": "Content-Type", "value": "application/json"}],
                    "body": {"mode": "graphql", "graphql": {
                        "query": "mutation SignIn($email: String!, $password: String!) { dangNhap(email: $email, password: $password) { accessToken expiresIn } }",
                        "variables": json.dumps({"email": "{{mkt_email}}", "password": "{{mkt_pass}}"})}},
                    "url": {"raw": "{{baseUrl}}/bff-marketplace/graphql"},
                    "description": "Buyer sign-in through the dangNhap mutation of bff-marketplace (the BFF does the Keycloak password grant)."}}},
]


def root(x):
    return x.split(".")[0] if "." in x else x


def item(directory, name, bff, q, var, fetch, need_card):
    orig_query = q.split("{", 2)[1].split("(")[0].split("{")[0].strip()
    exec_ = ["pm.test(\"Status 200\", function () { pm.response.to.have.status(200); });",
             "var jsonData = pm.response.json();",
             "pm.expect(jsonData.errors).to.not.exist;",
             f"pm.expect(jsonData.data.{orig_query}).to.exist;"]
    for b, d in fetch:
        exec_.append(f"pm.environment.set(\"{b}\", jsonData.{d});")
    head = [{"key": "Content-Type", "value": "application/json"}]
    if need_card:
        head.append({"key": "Authorization", "value": "Bearer {{" + CARD[bff] + "}}"})
    return {"name": name, "event": [{"listen": "test", "script": {"type": "text/javascript", "exec": exec_}}],
            "request": {"method": "POST", "header": head,
                        "body": {"mode": "graphql", "graphql": {"query": q, "variables": json.dumps(var, ensure_ascii=False)}},
                        "url": {"raw": PATH_RE[bff]}}}


def create() -> dict:
    tree: dict = {}
    order: list = []

    def add(directory, it):
        if directory not in tree:
            tree[directory] = []
            order.append(directory)
        tree[directory].append(it)
    add(LOGIN[0]["name"], LOGIN[0]["item"])
    for x in CASES:
        if x[0] == "Marketplace/Stores" and "Marketplace/Session" not in tree:
            add(LOGIN[1]["name"], LOGIN[1]["item"])
        add(x[0], item(*x))
    group: dict = {}
    for tm in order:
        parent, child = tm.split("/", 1)
        group.setdefault(parent, []).append({"name": child, "item": tree[tm]})
    return {
        "info": {"name": "CFM", "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
                 "description": "ClassForMe through bff-portal and bff-marketplace. Read-only requests plus the two sign-ins. Generated by bo-mau/tao_cfm.py from the GraphQL schemas."},
        "item": [{"name": parent, "item": items} for parent, items in group.items()],
    }


def check(schema_portal: str, schema_mkt: str) -> int:
    from graphql import build_schema, parse, validate
    sc = {P: build_schema(Path(schema_portal).read_text(), assume_valid=True), M: build_schema(Path(schema_mkt).read_text(), assume_valid=True)}
    error = 0
    jobs = [(x[1], x[2], x[3]) for x in CASES] + [("Marketplace sign in", M, LOGIN[1]["item"]["request"]["body"]["graphql"]["query"])]
    for name, bff, q in jobs:
        e = validate(sc[bff], parse(q))
        if e:
            error += 1
            print(f"SAI  {bff:11} {name}: " + "; ".join(str(x.message) for x in e))
    print(f"{len(jobs) - error}/{len(jobs)} query khớp schema")
    return 1 if error else 0


if __name__ == "__main__":
    if sys.argv[1:2] == ["--kiem"]:
        sys.exit(check(sys.argv[2], sys.argv[3]))
    d = create()
    OUT.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{OUT.name}: {sum(len(t['item']) for c in d['item'] for t in c['item'])} request")
