import React, { useEffect, useState } from "react";
import {
  Plus,
  Search,
  X,
  Save,
  Download,
  Eye,
  Upload,
  ArrowRight,
  Users,
  Megaphone,
  ScrollText,
  Clock,
  ExternalLink,
} from "lucide-react";
import {
  api,
  roles,
  states,
  fmt,
  localDate,
  iso,
  fileData,
  logModules,
  logActions,
} from "./client";
const cats = [
  "路線資訊",
  "營運公告",
  "活動公告",
  "服務公告",
  "其他",
  "改道資訊",
];
export function Badge({ text }) {
  return (
    <span
      className={
        "badge " +
        (/已發布|啟用|成功/.test(text)
          ? "green"
          : /排程|到期/.test(text)
            ? "orange"
            : "gray")
      }
    >
      {text}
    </span>
  );
}
function Dialog({ title, children, close, footer }) {
  return (
    <div className="modal-backdrop">
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon-button"
            onClick={close}
            aria-label="關閉"
          >
            <X size={21} />
          </button>
        </div>
        {children}
        {footer && <div className="modal-foot">{footer}</div>}
      </section>
    </div>
  );
}
function ErrorBox({ error }) {
  return error ? (
    <div className="error-message" role="alert">
      {error}
    </div>
  ) : null;
}
function Field({ label, children, wide = false }) {
  return (
    <label className={wide ? "wide" : ""}>
      {label}
      {children}
    </label>
  );
}
function PagedTable({ columns, rows, render }) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [rows.length]);
  const count = Math.max(1, Math.ceil(rows.length / 10)),
    p = Math.min(page, count);
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>{rows.slice((p - 1) * 10, p * 10).map(render)}</tbody>
        </table>
        {!rows.length && <div className="empty">目前沒有符合條件的資料</div>}
      </div>
      <div className="pagination">
        <span>共 {rows.length} 筆</span>
        <div>
          <span>每頁 10 筆</span>
          <button
            disabled={p === 1}
            onClick={() => setPage(p - 1)}
            aria-label="上一頁"
          >
            ‹
          </button>
          <button className="current">{p}</button>
          <button
            disabled={p === count}
            onClick={() => setPage(p + 1)}
            aria-label="下一頁"
          >
            ›
          </button>
        </div>
      </div>
    </>
  );
}
export function Login({ onLogin }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="login-screen">
      <div className="login-brand">
        <Megaphone size={32} />
        <h1>港都客運後臺管理系統</h1>
        <p>員工登入</p>
      </div>
      <form
        className="login-card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const f = new FormData(e.currentTarget);
          try {
            const r = await api("/login", {
              method: "POST",
              body: JSON.stringify(Object.fromEntries(f)),
            });
            sessionStorage.setItem("gd_token", r.token);
            onLogin(r.user);
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <Field label="登入帳號" wide>
            <input name="account" required autoComplete="username" autoFocus />
          </Field>
          <Field label="密碼" wide>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
          </Field>
        </div>
        <ErrorBox error={error} />
        <button className="primary" disabled={busy}>
          {busy ? "登入中…" : "登入管理系統"}
          <ArrowRight size={16} />
        </button>
        <a href={location.protocol + "//" + location.hostname + ":5173"}>
          返回前臺網站
        </a>
      </form>
    </div>
  );
}
export function Password({ user, onDone, onCancel }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Dialog
      title={user.pwd_reset ? "首次登入，請設定新密碼" : "修改密碼"}
      close={onCancel || (() => {})}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const b = Object.fromEntries(new FormData(e.currentTarget));
          if (b.password !== b.confirm) return setError("兩次新密碼不一致");
          setBusy(true);
          try {
            await api("/password", { method: "POST", body: JSON.stringify(b) });
            onDone();
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="modal-body">
          <div className="form-grid">
            <Field label="原密碼" wide>
              <input
                name="old"
                type="password"
                required
                autoComplete="current-password"
              />
            </Field>
            <Field label="新密碼" wide>
              <input
                name="password"
                type="password"
                minLength={4}
                required
                autoComplete="new-password"
              />
            </Field>
            <Field label="確認新密碼" wide>
              <input
                name="confirm"
                type="password"
                minLength={4}
                required
                autoComplete="new-password"
              />
            </Field>
          </div>
          <ErrorBox error={error} />
        </div>
        <div className="modal-foot">
          <button className="primary" disabled={busy}>
            儲存密碼
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function StaffPage() {
  const [data, setData] = useState([]),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [edit, setEdit] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = () =>
    api("/staff")
      .then(setData)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  const save = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    f.active = f.active === "1";
    setBusy(true);
    setError("");
    try {
      await api(
        "/staff" + (edit.account ? "/" + encodeURIComponent(edit.account) : ""),
        { method: edit.account ? "PUT" : "POST", body: JSON.stringify(f) },
      );
      setEdit(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const rows = data.filter(
    (r) =>
      (!filter || String(r.active) === filter) &&
      [r.account, r.name, r.dept, roles[r.role]]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">系統管理</div>
          <h1>員工管理</h1>
          <p>以登入帳號識別員工，管理基本資料、角色與啟用狀態。</p>
        </div>
        <button
          className="primary"
          onClick={() => {
            setEdit({});
            setError("");
          }}
        >
          <Plus size={17} />
          新增員工
        </button>
      </div>
      <ErrorBox error={!edit && error} />
      <section className="panel management">
        <div className="toolbar">
          <label className="search">
            <Search size={17} />
            <input
              placeholder="搜尋帳號、姓名或單位"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="帳號狀態"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">全部狀態</option>
            <option value="1">啟用</option>
            <option value="0">停用</option>
          </select>
        </div>
        <PagedTable
          columns={["帳號", "姓名", "單位", "角色", "狀態", "更新時間", "操作"]}
          rows={rows}
          render={(r) => (
            <tr key={r.account}>
              <td>
                <strong>{r.account}</strong>
              </td>
              <td>{r.name}</td>
              <td>{r.dept || "—"}</td>
              <td>{roles[r.role]}</td>
              <td>
                <Badge text={r.active ? "啟用" : "停用"} />
              </td>
              <td>{fmt(r.updated_at)}</td>
              <td>
                <button
                  className="text-button"
                  onClick={() => {
                    setEdit(r);
                    setError("");
                  }}
                >
                  編輯
                </button>
              </td>
            </tr>
          )}
        />
      </section>
      {edit && (
        <Dialog
          title={edit.account ? "修改員工" : "新增員工"}
          close={() => setEdit(null)}
        >
          <form onSubmit={save}>
            <div className="modal-body">
              <div className="form-grid">
                <Field label="登入帳號 *">
                  <input
                    name="account"
                    defaultValue={edit.account || ""}
                    required
                    readOnly={Boolean(edit.account)}
                    maxLength={50}
                    pattern="[a-zA-Z0-9_.-]+"
                    autoComplete="off"
                  />
                  <small>建立後固定，不可修改</small>
                </Field>
                <Field label="姓名 *">
                  <input
                    name="name"
                    defaultValue={edit.name || ""}
                    required
                    maxLength={80}
                  />
                </Field>
                <Field label="單位">
                  <input name="dept" defaultValue={edit.dept || ""} />
                </Field>
                <Field label="Email">
                  <input
                    name="email"
                    type="email"
                    defaultValue={edit.email || ""}
                  />
                </Field>
                <Field label="手機">
                  <input name="phone" defaultValue={edit.phone || ""} />
                </Field>
                <Field label="角色">
                  <select
                    name="role"
                    defaultValue={edit.role || "staff"}
                    disabled={edit.account === "admin"}
                  >
                    {edit.account === "admin" ? (
                      <option value="admin">系統管理者</option>
                    ) : (
                      <>
                        <option value="staff">員工</option>
                        <option value="lead">主管</option>
                      </>
                    )}
                  </select>
                </Field>
                <Field label="帳號狀態">
                  <select
                    name="active"
                    defaultValue={String(edit.active ?? 1)}
                    disabled={edit.account === "admin"}
                  >
                    <option value="1">啟用</option>
                    <option value="0">停用</option>
                  </select>
                </Field>
                <Field
                  label={edit.account ? "重設密碼（留空不變更）" : "初始密碼 *"}
                >
                  <input
                    name="password"
                    type="password"
                    required={!edit.account}
                    minLength={4}
                    autoComplete="new-password"
                  />
                  <small>設定後，下次登入須修改密碼</small>
                </Field>
              </div>
              {edit.account === "admin" && (
                <p className="info-note">
                  admin 是唯一系統管理者，不能停用或變更角色。
                </p>
              )}
              <ErrorBox error={error} />
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="secondary"
                onClick={() => setEdit(null)}
              >
                取消
              </button>
              <button className="primary" disabled={busy}>
                <Save size={16} />
                {busy ? "儲存中…" : "儲存員工"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
export function LogsPage({ user }) {
  const [kind, setKind] = useState("op"),
    [data, setData] = useState([]),
    [filters, setFilters] = useState({}),
    [query, setQuery] = useState(""),
    [error, setError] = useState(""),
    [detail, setDetail] = useState(null);
  function params() {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(filters))
      if (v !== "")
        p.set(
          k,
          k === "start"
            ? iso(v + "T00:00")
            : k === "end"
              ? new Date(
                  new Date(iso(v + "T00:00")).getTime() + 86399999,
                ).toISOString()
              : v,
        );
    if (query.trim()) p.set("q", query.trim());
    return p;
  }
  const load = () =>
    api((kind === "op" ? "/logs" : "/login-logs") + "?" + params())
      .then(setData)
      .catch((e) => setError(e.message));
  useEffect(() => {
    setError("");
    load();
  }, [kind]);
  const field = (k, v) => setFilters({ ...filters, [k]: v });
  const exportRows = async () => {
    try {
      const r = await api(
          (kind === "op" ? "/logs" : "/login-logs") +
            "?" +
            params() +
            "&export=1",
        ),
        keys =
          kind === "op"
            ? [
                "created_at",
                "account",
                "name",
                "role",
                "module",
                "action",
                "target",
                "detail",
                "ok",
                "ip",
              ]
            : ["created_at", "account", "action", "ok", "reason", "ip"];
      const csv =
        "﻿" +
        [
          keys,
          ...r.map((x) =>
            keys.map((k) => {
              const s = String(x[k] ?? "");
              return /^[=+@-]/.test(s) ? "'" + s : s;
            }),
          ),
        ]
          .map((row) =>
            row
              .map((v) => '"' + String(v).replaceAll('"', '""') + '"')
              .join(","),
          )
          .join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      a.download = (kind === "op" ? "操作日誌" : "登入紀錄") + ".csv";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError(e.message);
    }
  };
  const rows = data.filter((r) =>
    Object.values(r).join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">系統管理</div>
          <h1>日誌管理</h1>
          <p>查閱操作異動與登入結果，紀錄僅供查詢。</p>
        </div>
        <button className="secondary" onClick={exportRows}>
          <Download size={16} />
          匯出 CSV
        </button>
      </div>
      <section className="panel management">
        <div className="tabs">
          <button
            className={kind === "op" ? "selected" : ""}
            onClick={() => setKind("op")}
          >
            操作日誌
          </button>
          {user.role === "admin" && (
            <button
              className={kind === "login" ? "selected" : ""}
              onClick={() => setKind("login")}
            >
              登入紀錄
            </button>
          )}
        </div>
        <form
          className="log-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            load();
          }}
        >
          <label>
            開始日期
            <input
              type="date"
              value={filters.start || ""}
              onChange={(e) => field("start", e.target.value)}
            />
          </label>
          <label>
            結束日期
            <input
              type="date"
              value={filters.end || ""}
              onChange={(e) => field("end", e.target.value)}
            />
          </label>
          <label>
            帳號
            <input
              value={filters.account || ""}
              onChange={(e) => field("account", e.target.value)}
              placeholder="全部帳號"
            />
          </label>
          {kind === "op" && (
            <label>
              功能
              <select
                value={filters.module || ""}
                onChange={(e) => field("module", e.target.value)}
              >
                <option value="">全部功能</option>
                <option value="depot">站場管理</option>
                <option value="stop">站牌管理</option>
                <option value="timetable">時刻表範本</option>
                <option value="route">路線管理</option>
                <option value="staff">員工管理</option>
                <option value="notice">公告管理</option>
                <option value="op_log">日誌匯出</option>
                <option value="login_log">登入紀錄匯出</option>
              </select>
            </label>
          )}
          <label>
            結果
            <select
              value={filters.ok || ""}
              onChange={(e) => field("ok", e.target.value)}
            >
              <option value="">全部結果</option>
              <option value="1">成功</option>
              <option value="0">失敗</option>
            </select>
          </label>
          <button className="primary">查詢</button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setFilters({});
              setQuery("");
              api(kind === "op" ? "/logs" : "/login-logs")
                .then(setData)
                .catch((e) => setError(e.message));
            }}
          >
            清除
          </button>
        </form>
        <div className="toolbar">
          <label className="search">
            <Search size={17} />
            <input
              placeholder="搜尋日誌內容"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <span className="list-note">依時間由新到舊，最多查詢 2,000 筆</span>
        </div>
        <ErrorBox error={error} />
        <PagedTable
          columns={
            kind === "op"
              ? ["時間", "帳號", "功能", "動作", "目標", "結果", "操作"]
              : ["時間", "帳號", "動作", "結果", "原因", "IP", "操作"]
          }
          rows={rows}
          render={(r) => (
            <tr key={r.id}>
              <td>{fmt(r.created_at)}</td>
              <td>{r.account}</td>
              {kind === "op" ? (
                <>
                  <td>{logModules[r.module] || r.module}</td>
                  <td>{logActions[r.action] || r.action}</td>
                  <td>{r.target || "—"}</td>
                  <td>
                    <Badge text={r.ok ? "成功" : "失敗"} />
                  </td>
                </>
              ) : (
                <>
                  <td>{r.action === "login" ? "登入" : "登出"}</td>
                  <td>
                    <Badge text={r.ok ? "成功" : "失敗"} />
                  </td>
                  <td>{r.reason || "—"}</td>
                  <td>{r.ip}</td>
                </>
              )}
              <td>
                <button className="text-button" onClick={() => setDetail(r)}>
                  詳情
                </button>
              </td>
            </tr>
          )}
        />
      </section>
      {detail && (
        <Dialog
          title="日誌詳情"
          close={() => setDetail(null)}
          footer={
            <button className="secondary" onClick={() => setDetail(null)}>
              關閉
            </button>
          }
        >
          <div className="modal-body">
            <dl>
              {Object.entries(detail).map(([k, v]) => (
                <div key={k}>
                  <dt>
                    {{
                      id: "編號",
                      created_at: "時間",
                      account: "帳號",
                      name: "姓名",
                      role: "角色",
                      module: "功能",
                      action: "動作",
                      target: "目標",
                      detail: "異動摘要",
                      reason: "原因",
                      ok: "結果",
                      ip: "IP",
                    }[k] || k}
                  </dt>
                  <dd>
                    {k === "created_at"
                      ? fmt(v)
                      : k === "ok"
                        ? v
                          ? "成功"
                          : "失敗"
                        : k === "module"
                          ? logModules[v] || v
                          : k === "action"
                            ? logActions[v] || v
                            : k === "role"
                              ? roles[v] || v
                              : String(v || "—")}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Dialog>
      )}
    </>
  );
}
const emptyNotice = {
  title: "",
  type: "路線資訊",
  summary: "",
  content: "",
  banner: 0,
  sort: 0,
  status: "draft",
  pub_at: "",
  start_at: "",
  end_at: "",
  note: "",
  files: [],
};
export function NoticePage() {
  const [data, setData] = useState([]),
    [edit, setEdit] = useState(null),
    [view, setView] = useState(null),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [image, setImage] = useState(null),
    [uploads, setUploads] = useState([]),
    [preview, setPreview] = useState(false),
    [confirm, setConfirm] = useState(null);
  const load = () =>
    api("/admin/notices")
      .then(setData)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  const open = (n) => {
    setEdit({ ...emptyNotice, ...n });
    setImage(null);
    setUploads([]);
    setPreview(false);
    setError("");
  };
  const change = (k, v) => setEdit({ ...edit, [k]: v });
  const payload = async (n, status) => ({
    ...n,
    status,
    pub_at:
      status === "published"
        ? !n.pub_at || new Date(n.pub_at) > new Date()
          ? new Date().toISOString()
          : n.pub_at
        : n.pub_at || null,
    keep_files: (n.files || []).map((f) => f.id),
  });
  async function save(e, status) {
    e?.preventDefault();
    setBusy(true);
    setError("");
    try {
      const n = {
        ...edit,
        pub_at: iso(localDate(edit.pub_at)),
        start_at: iso(localDate(edit.start_at)),
        end_at: iso(localDate(edit.end_at)),
        imageUpload: image ? await fileData(image) : null,
        uploads: await Promise.all(uploads.map(fileData)),
      };
      await api("/admin/notices" + (edit.id ? "/" + edit.id : ""), {
        method: edit.id ? "PUT" : "POST",
        body: JSON.stringify(await payload(n, status || edit.status)),
      });
      setEdit(null);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function action(n, status) {
    setBusy(true);
    setError("");
    try {
      if (status === "delete")
        await api("/admin/notices/" + n.id, { method: "DELETE" });
      else
        await api("/admin/notices/" + n.id, {
          method: "PUT",
          body: JSON.stringify(await payload(n, status)),
        });
      setConfirm(null);
      setView(null);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const status = (n) =>
    n.end_at &&
    new Date(n.end_at) <= new Date() &&
    ["published", "scheduled"].includes(n.status)
      ? "已到期"
      : states[n.status];
  const rows = data.filter(
    (n) =>
      (!filter || n.status === filter) &&
      [n.title, n.type, n.summary]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">內容與服務</div>
          <h1>公告管理</h1>
          <p>管理最新公告、重要公告輪播與發布排程，發布後同步至前臺。</p>
        </div>
        <button className="primary" onClick={() => open(emptyNotice)}>
          <Plus size={17} />
          新增公告
        </button>
      </div>
      <ErrorBox error={!edit && error} />
      <section className="panel management">
        <div className="tabs">
          {[["", "全部"], ...Object.entries(states)].map(([v, label]) => (
            <button
              key={v}
              className={filter === v ? "selected" : ""}
              onClick={() => setFilter(v)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="toolbar">
          <label className="search">
            <Search size={17} />
            <input
              placeholder="搜尋公告標題、分類或摘要"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <a
            className="secondary export"
            href={
              location.protocol +
              "//" +
              location.hostname +
              ":5173/route-alerts"
            }
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={16} />
            查看前臺公告
          </a>
        </div>
        <PagedTable
          columns={["公告標題", "分類", "狀態", "重要公告", "發布時間", "操作"]}
          rows={rows}
          render={(n) => (
            <tr key={n.id}>
              <td>
                <button className="row-link" onClick={() => setView(n)}>
                  {n.title}
                </button>
              </td>
              <td>{n.type}</td>
              <td>
                <Badge text={status(n)} />
              </td>
              <td>{n.banner ? "是 · " + n.sort : "—"}</td>
              <td>{fmt(n.pub_at)}</td>
              <td>
                <div className="row-actions">
                  {n.status !== "archived" && (
                    <button className="text-button" onClick={() => open(n)}>
                      編輯
                    </button>
                  )}
                  {["draft", "offline"].includes(n.status) && (
                    <button
                      className="text-button"
                      onClick={() =>
                        setConfirm({ n, status: "published", label: "發布" })
                      }
                    >
                      發布
                    </button>
                  )}
                  {["published", "scheduled"].includes(n.status) && (
                    <button
                      className="text-button"
                      onClick={() =>
                        setConfirm({ n, status: "offline", label: "下架" })
                      }
                    >
                      下架
                    </button>
                  )}
                  {n.status === "draft" && (
                    <button
                      className="text-button danger"
                      onClick={() =>
                        setConfirm({ n, status: "delete", label: "刪除草稿" })
                      }
                    >
                      刪除
                    </button>
                  )}
                  {n.status === "offline" && (
                    <button
                      className="text-button"
                      onClick={() =>
                        setConfirm({ n, status: "archived", label: "封存" })
                      }
                    >
                      封存
                    </button>
                  )}
                </div>
              </td>
            </tr>
          )}
        />
      </section>
      {edit && (
        <Dialog
          title={edit.id ? "編輯公告" : "新增公告"}
          close={() => setEdit(null)}
        >
          <form onSubmit={(e) => save(e)}>
            <div className="modal-body">
              <div className="form-grid">
                <Field label="公告標題 *" wide>
                  <input
                    required
                    value={edit.title}
                    onChange={(e) => change("title", e.target.value)}
                    maxLength={200}
                  />
                </Field>
                <Field label="公告分類 *">
                  <select
                    value={edit.type}
                    onChange={(e) => change("type", e.target.value)}
                  >
                    {cats.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="狀態">
                  <select
                    value={edit.status}
                    onChange={(e) => change("status", e.target.value)}
                  >
                    {Object.entries(states)
                      .filter(
                        ([v]) =>
                          edit.id || !["offline", "archived"].includes(v),
                      )
                      .map(([v, l]) => (
                        <option value={v} key={v}>
                          {l}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="摘要" wide>
                  <textarea
                    value={edit.summary}
                    onChange={(e) => change("summary", e.target.value)}
                    rows={2}
                    maxLength={2000}
                  />
                </Field>
                <Field label="正文 *" wide>
                  <textarea
                    required
                    value={edit.content}
                    onChange={(e) => change("content", e.target.value)}
                    rows={7}
                  />
                </Field>
                <Field label="發布時間（臺灣時間）">
                  <input
                    type="datetime-local"
                    value={localDate(edit.pub_at)}
                    onChange={(e) => change("pub_at", iso(e.target.value))}
                  />
                  <small>立即發布可留空；排程發布必填</small>
                </Field>
                <Field label="生效時間（臺灣時間）">
                  <input
                    type="datetime-local"
                    value={localDate(edit.start_at)}
                    onChange={(e) => change("start_at", iso(e.target.value))}
                  />
                  <small>留空表示發布即生效</small>
                </Field>
                <Field label="到期時間（臺灣時間）">
                  <input
                    type="datetime-local"
                    value={localDate(edit.end_at)}
                    onChange={(e) => change("end_at", iso(e.target.value))}
                  />
                  <small>留空表示不設期限</small>
                </Field>
                <Field label="重要公告順序">
                  <input
                    type="number"
                    min="0"
                    value={edit.sort}
                    onChange={(e) => change("sort", Number(e.target.value))}
                  />
                </Field>
                <label className="checkbox-row wide">
                  <input
                    type="checkbox"
                    checked={Boolean(edit.banner)}
                    onChange={(e) => change("banner", Number(e.target.checked))}
                  />
                  顯示於首頁重要公告輪播（最多顯示 5 筆）
                </label>
                <Field label="輪播圖片" wide>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp"
                    onChange={(e) => setImage(e.target.files[0] || null)}
                  />
                  {edit.image && !edit.remove_image && (
                    <div className="file-row">
                      <span>{edit.image}</span>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => change("remove_image", true)}
                      >
                        移除圖片
                      </button>
                    </div>
                  )}
                  <small>PNG、JPG、GIF、WebP，每張最多 5 MB</small>
                </Field>
                <Field label="公告附件" wide>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.gif"
                    onChange={(e) => setUploads(Array.from(e.target.files))}
                  />
                  <small>最多 10 個附件，每個最多 5 MB</small>
                  {edit.files.map((f) => (
                    <div className="file-row" key={f.id}>
                      <span>{f.name}</span>
                      <button
                        type="button"
                        className="text-button danger"
                        onClick={() =>
                          change(
                            "files",
                            edit.files.filter((x) => x.id !== f.id),
                          )
                        }
                      >
                        移除
                      </button>
                    </div>
                  ))}
                  {uploads.map((f, i) => (
                    <div className="file-row" key={i}>
                      <span>{f.name}</span>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          setUploads(uploads.filter((_, j) => j !== i))
                        }
                      >
                        取消上傳
                      </button>
                    </div>
                  ))}
                </Field>
                <Field label="內部備註" wide>
                  <textarea
                    value={edit.note}
                    onChange={(e) => change("note", e.target.value)}
                    rows={2}
                  />
                </Field>
              </div>
              {preview && (
                <div className="notice-preview">
                  <Badge text={edit.type} />
                  <h2>{edit.title || "公告標題"}</h2>
                  <p>{edit.content || "公告正文"}</p>
                  <small>
                    附件：
                    {[
                      ...edit.files.map((f) => f.name),
                      ...uploads.map((f) => f.name),
                    ].join("、") || "無"}
                  </small>
                </div>
              )}
              <ErrorBox error={error} />
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="secondary"
                onClick={() => setPreview(!preview)}
              >
                <Eye size={16} />
                預覽
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setEdit(null)}
              >
                取消
              </button>
              <button type="submit" className="primary" disabled={busy}>
                <Save size={16} />
                {busy
                  ? "儲存中…"
                  : edit.status === "published"
                    ? "儲存並發布"
                    : edit.status === "scheduled"
                      ? "儲存排程"
                      : "儲存公告"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {view && (
        <Dialog
          title="公告詳情"
          close={() => setView(null)}
          footer={
            <>
              <button className="secondary" onClick={() => setView(null)}>
                關閉
              </button>
              {view.status !== "archived" && (
                <button
                  className="primary"
                  onClick={() => {
                    open(view);
                    setView(null);
                  }}
                >
                  編輯公告
                </button>
              )}
            </>
          }
        >
          <div className="modal-body">
            <Badge text={status(view)} />
            <h2 className="detail-title">{view.title}</h2>
            <p className="notice-body">{view.content}</p>
            <dl>
              <div>
                <dt>分類</dt>
                <dd>{view.type}</dd>
              </div>
              <div>
                <dt>發布時間</dt>
                <dd>{fmt(view.pub_at)}</dd>
              </div>
              <div>
                <dt>生效 / 到期</dt>
                <dd>
                  {fmt(view.start_at)} / {fmt(view.end_at)}
                </dd>
              </div>
              <div>
                <dt>內部備註</dt>
                <dd>{view.note || "—"}</dd>
              </div>
              <div>
                <dt>最後修改</dt>
                <dd>
                  {view.updated_by} · {fmt(view.updated_at)}
                </dd>
              </div>
            </dl>
            <div className="file-list">
              {view.files.map((f) => (
                <span key={f.id}>{f.name}</span>
              ))}
            </div>
            {view.status === "published" && (
              <a
                className="text-button"
                target="_blank"
                rel="noreferrer"
                href={
                  location.protocol +
                  "//" +
                  location.hostname +
                  ":5173/announcements/" +
                  view.id
                }
              >
                查看前臺公告 <ExternalLink size={15} />
              </a>
            )}
          </div>
        </Dialog>
      )}
      {confirm && (
        <Dialog
          title={"確認" + confirm.label}
          close={() => setConfirm(null)}
          footer={
            <>
              <button className="secondary" onClick={() => setConfirm(null)}>
                取消
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() => action(confirm.n, confirm.status)}
              >
                確認{confirm.label}
              </button>
            </>
          }
        >
          <div className="modal-body">
            <p>
              確定要{confirm.label}「{confirm.n.title}」？
            </p>
            <ErrorBox error={error} />
          </div>
        </Dialog>
      )}
    </>
  );
}
export function Dashboard({ user, go }) {
  const [notices, setNotices] = useState([]),
    [logs, setLogs] = useState([]),
    [error, setError] = useState("");
  useEffect(() => {
    Promise.all([api("/admin/notices"), api("/logs")])
      .then(([n, l]) => {
        setNotices(n);
        setLogs(l);
      })
      .catch((e) => setError(e.message));
  }, []);
  const current = notices.filter(
    (n) =>
      n.status === "published" &&
      new Date(n.pub_at) <= new Date() &&
      (!n.start_at || new Date(n.start_at) <= new Date()) &&
      (!n.end_at || new Date(n.end_at) > new Date()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">營運管理工作臺</div>
          <h1>港都客運後臺管理系統</h1>
          <p>管理公告與員工資料，掌握團隊操作紀錄。</p>
        </div>
        <div className="date">
          {new Date().toLocaleDateString("zh-TW", {
            timeZone: "Asia/Taipei",
            dateStyle: "long",
          })}
        </div>
      </div>
      <section className="welcome">
        <div>
          <span className="welcome-kicker">您好，{user.name}</span>
          <h2>今天的服務，從這裡開始。</h2>
          <p>
            目前有 <strong>{current.length} 則生效公告</strong>，以及{" "}
            <strong>
              {notices.filter((n) => n.status === "scheduled").length}{" "}
              則排程公告
            </strong>
            。
          </p>
          <button onClick={() => go("announcements")}>
            管理公告
            <ArrowRight size={16} />
          </button>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="orbit one" />
          <div className="orbit two" />
          <div className="art-stop">
            <Megaphone size={36} />
          </div>
          <div className="art-bus">
            <Clock size={74} strokeWidth={1.3} />
          </div>
          <span>GANGDU BUS</span>
        </div>
      </section>
      <ErrorBox error={error} />
      <div className="stats">
        {[
          ["已發布公告", current.length, "announcements", Megaphone],
          [
            "草稿公告",
            notices.filter((n) => n.status === "draft").length,
            "announcements",
            Megaphone,
          ],
          [
            "排程公告",
            notices.filter((n) => n.status === "scheduled").length,
            "announcements",
            Clock,
          ],
          ["操作紀錄", logs.length, "logs", ScrollText],
        ].map(([title, v, p, Icon]) => (
          <button className="stat" key={title} onClick={() => go(p)}>
            <div className="stat-top">
              {title}
              <span className="stat-icon blue">
                <Icon size={20} />
              </span>
            </div>
            <strong>
              {v}
              <small>筆</small>
            </strong>
            <div className="stat-note">
              查看資料
              <ArrowRight size={15} />
            </div>
          </button>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-title">
            <h2>近期公告</h2>
            <button className="text-button" onClick={() => go("announcements")}>
              全部公告
              <ArrowRight size={15} />
            </button>
          </div>
          <div className="announcement-list">
            {notices.slice(0, 5).map((n) => (
              <button key={n.id} onClick={() => go("announcements")}>
                <div>
                  <small>
                    {n.type} · {fmt(n.updated_at)}
                  </small>
                  <strong>{n.title}</strong>
                </div>
                <Badge text={states[n.status]} />
              </button>
            ))}
            {!notices.length && <div className="empty">尚無公告</div>}
          </div>
        </section>
        <section className="panel">
          <div className="panel-title">
            <h2>最近操作</h2>
            <button className="text-button" onClick={() => go("logs")}>
              日誌管理
              <ArrowRight size={15} />
            </button>
          </div>
          <div className="timeline">
            {logs.slice(0, 5).map((l) => (
              <div className="activity" key={l.id}>
                <span className="activity-icon">
                  <ScrollText size={16} />
                </span>
                <div>
                  <strong>
                    {logModules[l.module] || l.module} ·{" "}
                    {logActions[l.action] || l.action}
                  </strong>
                  <p>{l.detail || l.target}</p>
                  <small>
                    {l.name} · {fmt(l.created_at)}
                  </small>
                </div>
              </div>
            ))}
            {!logs.length && <div className="empty">尚無操作紀錄</div>}
          </div>
        </section>
      </div>
    </>
  );
}
