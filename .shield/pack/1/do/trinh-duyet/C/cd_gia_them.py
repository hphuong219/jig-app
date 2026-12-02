
# ── Phần thêm của lát C (trinh-duyet) vào bản sao dịch vụ giả: ghi mọi lệnh ghi theo phương thức và đường, công tắc cho ca biên.
import threading as _th
_GHI = []
_MOI = []  # mọi request (phương thức, đường kèm query), cho AC-92
_TOG = {"mr_la": False, "gl_hong": False, "gl_cham": False, "kq": ""}
_mr_json_goc = mr_json
def mr_json(r, i):  # noqa: F811
    d = _mr_json_goc(r, i)
    if _TOG["mr_la"] and (r, i) == ("tool-x", 20):
        d["web_url"] = "javascript:alert(document.domain)"
        d["title"] = "<img src=x onerror=window.__xss=1>C slow approve"
        d["references"] = {"full": "aeh/team/tool-x!20"}
    return d
_G, _P, _U, _D = Handler.do_GET, Handler.do_POST, Handler.do_PUT, Handler.do_DELETE
def _get(self):
    p = urlparse(self.path).path
    if not p.startswith("/e2e/"):
        _MOI.append([self.command, self.path, time.time()])
    if p == "/e2e/C/ghi":
        return self.reply(_GHI)
    if p == "/e2e/C/moi":
        return self.reply(_MOI)
    if p == "/e2e/C/them-mr":  # MR riêng của lát C, chỉ thêm sau luồng gốc để không đổi số MR mà luồng gốc đếm
        MR[("tool-x", 20)] = {"title": "C slow approve", "sha": "ccc2020", "ok": True, "pipeline": "success"}
        return self.reply({"ok": True})
    if p.startswith("/e2e/C/kq/"):
        _TOG["kq"] = p.rsplit("/", 1)[1]
        return self.reply(_TOG)
    # AC-107: kết quả build SIT của api-one do bài đo đặt (SUCCESS, UNSTABLE, FAILURE, ABORTED, RUNNING)
    if _TOG["kq"] and p.endswith("/job/SIT/job/team/job/api-one/api/json"):
        k = _TOG["kq"]
        return self.reply({"property": [{"parameterDefinitions": [{"name": "APP_REPO_URL", "defaultParameterValue": {"value": "x"}}]}],
                           "builds": [{"number": 5, "result": None if k == "RUNNING" else k, "building": k == "RUNNING", "timestamp": 1, "displayName": "#5", "url": "http://127.0.0.1/x/5/",
                                       "actions": [{"parameters": [{"name": "IMAGE_TAG", "value": "abc12345"}]}]}]})
    # AC-99: build theo dõi: 99 có Stage View kèm stage rác, web-two/99 không có Stage View, api-one/98 trả 401
    if "/job/UAT/job/team/job/" in p and ("/99/" in p or "/98/" in p or "/97/" in p):
        if p.endswith("/api-one/98/api/json") or p.endswith("/api-one/98/wfapi/describe"):
            return self.reply({"message": "401"}, 401)
        if p.endswith("/99/api/json") or p.endswith("/97/api/json"):
            return self.reply({"number": int(p.rsplit("/", 3)[-3]), "building": True, "result": None, "timestamp": 5000, "duration": 0, "estimatedDuration": 7000, "url": "u"})
        if p.endswith("/api-one/99/wfapi/describe"):
            return self.reply({"status": "IN_PROGRESS", "stages": [{"name": "Build", "status": "SUCCESS", "durationMillis": 1200}, {"name": "Deploy", "status": "PAUSED_PENDING_INPUT"}, "rac", {"khong": 1}, None]})
        if p.endswith("/api-one/97/wfapi/describe"):
            return self.reply({"message": "Not found"}, 404)
    if p.startswith("/e2e/C/bat/"):
        k = p.rsplit("/", 1)[1]
        _TOG[k] = not _TOG.get(k)
        return self.reply(_TOG)
    if _TOG["gl_hong"] and p == "/api/v4/groups/aeh%2Fteam/merge_requests":
        return self.reply({"message": "500 Internal Server Error"}, 500)
    return _G(self)
def _ghi(goc):
    def f(self):
        _MOI.append([self.command, self.path, time.time()])
        _GHI.append([self.command, urlparse(self.path).path, time.time()])
        if _TOG["gl_cham"] and self.path.startswith("/api/v4/") and self.path.endswith("/approve"):
            time.sleep(40)
        return goc(self)
    return f
Handler.do_GET, Handler.do_POST, Handler.do_PUT, Handler.do_DELETE = _get, _ghi(_P), _ghi(_U), _ghi(_D)
