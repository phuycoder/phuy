var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server.ts
var server_exports = {};
__export(server_exports, {
  createApp: () => createApp
});
module.exports = __toCommonJS(server_exports);
var import_express5 = __toESM(require("express"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);

// server/db.ts
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path = __toESM(require("node:path"), 1);
var import_node_sqlite = require("node:sqlite");

// server/security.ts
var import_node_crypto = __toESM(require("node:crypto"), 1);
var ALL_MODULES = [
  "dashboard",
  "accounts",
  "school_years",
  "teams",
  "members",
  "violations",
  "violations_individual",
  "emulation",
  "good_deeds",
  "training",
  "contests",
  "jury_scoring",
  "congress",
  "draw_tools",
  "tests",
  "forms",
  "events",
  "clubs",
  "duty_tasks",
  "plans_reports",
  "documents",
  "achievements",
  "cms_publish",
  "notifications",
  "equipment",
  "finance",
  "suggestions",
  "reports_stats",
  "system_config",
  "backup_logs"
];
var FULL_ACTIONS = [
  "view",
  "create",
  "edit",
  "delete",
  "approve",
  "score",
  "publish",
  "export"
];
function allModulesFull() {
  const matrix = {};
  for (const mod of ALL_MODULES) {
    matrix[mod] = [...FULL_ACTIONS];
  }
  return matrix;
}
var SYSTEM_ROLE_DEFINITIONS = [
  {
    code: "admin",
    name: "Admin / T\u1ED5ng ph\u1EE5 tr\xE1ch \u0110\u1ED9i",
    description: "To\xE0n quy\u1EC1n s\u1EED d\u1EE5ng, qu\u1EA3n l\xFD v\xE0 c\u1EA5u h\xECnh h\u1EC7 th\u1ED1ng.",
    permissions: allModulesFull()
  },
  {
    code: "bgh",
    name: "Ban gi\xE1m hi\u1EC7u",
    description: "Xem th\u1ED1ng k\xEA to\xE0n Li\xEAn \u0111\u1ED9i, k\u1EBFt qu\u1EA3 thi \u0111ua, b\u1EA3ng x\u1EBFp h\u1EA1ng, b\xE1o c\xE1o, h\u1ED9i thi v\xE0 phong tr\xE0o (ch\u1EC9 xem).",
    permissions: {
      dashboard: ["view"],
      emulation: ["view", "export"],
      contests: ["view"],
      good_deeds: ["view"],
      reports_stats: ["view", "export"],
      plans_reports: ["view"],
      achievements: ["view"],
      notifications: ["view"]
    }
  },
  {
    code: "gvcn",
    name: "Gi\xE1o vi\xEAn ch\u1EE7 nhi\u1EC7m",
    description: "Ch\u1EC9 xem \u0111i\u1EC3m thi \u0111ua, chi ti\u1EBFt \u0111i\u1EC3m c\u1ED9ng/tr\u1EEB c\u1EE7a Chi \u0111\u1ED9i m\xECnh v\xE0 b\u1EA3ng x\u1EBFp h\u1EA1ng tu\u1EA7n.",
    permissions: {
      emulation: ["view"],
      notifications: ["view"]
    }
  },
  {
    code: "chidoitruong",
    name: "Chi \u0111\u1ED9i tr\u01B0\u1EDFng",
    description: "Ch\u1EC9 xem \u0111i\u1EC3m thi \u0111ua, chi ti\u1EBFt c\u1ED9ng/tr\u1EEB t\u1EADp th\u1EC3 c\u1EE7a Chi \u0111\u1ED9i m\xECnh v\xE0 b\u1EA3ng x\u1EBFp h\u1EA1ng tu\u1EA7n (kh\xF4ng xem vi ph\u1EA1m c\xE1 nh\xE2n).",
    permissions: {
      emulation: ["view"],
      notifications: ["view"]
    }
  },
  {
    code: "giamthi",
    name: "Gi\xE1m th\u1ECB",
    description: "Ghi nh\u1EADn vi ph\u1EA1m c\xE1 nh\xE2n/t\u1EADp th\u1EC3, ch\u1ECDn Chi \u0111\u1ED9i v\xE0 \u0111\u1ED9i vi\xEAn vi ph\u1EA1m, xem nh\u1EADt k\xFD \u0111\xE3 ghi nh\u1EADn.",
    permissions: {
      dashboard: ["view"],
      violations: ["view", "create", "edit", "export"],
      violations_individual: ["view", "create", "edit"],
      notifications: ["view"]
    }
  },
  {
    code: "bch_liendoi",
    name: "Ban Ch\u1EC9 huy Li\xEAn \u0111\u1ED9i",
    description: "Nh\u1EADp \u0111i\u1EC3m thi \u0111ua, ch\u1EA5m \u0111i\u1EC3m s\u1ED5 \u0111\u1EA7u b\xE0i, theo d\xF5i k\u1EBFt qu\u1EA3, xem l\u1ECBch tr\u1EF1c v\xE0 nhi\u1EC7m v\u1EE5.",
    permissions: {
      dashboard: ["view"],
      emulation: ["view", "create", "edit", "score"],
      good_deeds: ["view", "create"],
      duty_tasks: ["view", "edit"],
      notifications: ["view"]
    }
  },
  {
    code: "bgk",
    name: "Ban gi\xE1m kh\u1EA3o",
    description: "Xem h\u1ED9i thi \u0111\u01B0\u1EE3c ph\xE2n c\xF4ng, danh s\xE1ch th\xED sinh, ch\u1EA5m \u0111i\u1EC3m theo ti\xEAu ch\xED, nh\u1EADn x\xE9t v\xE0 n\u1ED9p b\u1EA3ng \u0111i\u1EC3m.",
    permissions: {
      jury_scoring: ["view", "score"],
      notifications: ["view"]
    }
  },
  {
    code: "btc",
    name: "Ban t\u1ED5 ch\u1EE9c",
    description: "Qu\u1EA3n l\xFD h\u1ED9i thi/s\u1EF1 ki\u1EC7n \u0111\u01B0\u1EE3c ph\xE2n c\xF4ng, danh s\xE1ch tham gia, \u0111i\u1EC3m danh QR v\xE0 ti\u1EBFn \u0111\u1ED9 t\u1ED5 ch\u1EE9c.",
    permissions: {
      dashboard: ["view"],
      contests: ["view", "create", "edit", "approve", "export"],
      events: ["view", "create", "edit", "approve", "export"],
      draw_tools: ["view", "create", "edit"],
      congress: ["view", "edit", "approve", "export"],
      notifications: ["view"]
    }
  }
];
function hashPassword(password) {
  const salt = import_node_crypto.default.randomBytes(16).toString("hex");
  const derived = import_node_crypto.default.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.startsWith("scrypt:")) {
    return false;
  }
  const parts = storedHash.split(":");
  if (parts.length !== 3) return false;
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  const expected = Buffer.from(hexKey, "hex");
  const actual = import_node_crypto.default.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return import_node_crypto.default.timingSafeEqual(expected, actual);
}
function generateSessionToken() {
  return import_node_crypto.default.randomBytes(32).toString("hex");
}
function hashToken(token) {
  return import_node_crypto.default.createHash("sha256").update(token).digest("hex");
}
function generateQrToken(prefix = "HG") {
  const safePrefix = prefix.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 4) || "HG";
  return `${safePrefix}-${import_node_crypto.default.randomBytes(8).toString("hex").toUpperCase()}`;
}
function mergePermissionMatrices(matrices) {
  const merged = {};
  for (const matrix of matrices) {
    for (const [mod, actions] of Object.entries(matrix)) {
      const m = mod;
      const existing = new Set(merged[m] ?? []);
      if (Array.isArray(actions)) {
        for (const a of actions) {
          existing.add(a);
        }
      }
      merged[m] = Array.from(existing);
    }
  }
  return merged;
}
function hasPermission(user, moduleKey, action = "view") {
  if (!user) return false;
  if (user.primaryRoleCode === "admin" || user.extraRoleCodes.includes("admin")) {
    return true;
  }
  if (moduleKey === "violations_individual" && user.primaryRoleCode === "chidoitruong" && !user.extraRoleCodes.includes("giamthi") && !user.extraRoleCodes.includes("admin")) {
    return false;
  }
  const allowed = user.permissions[moduleKey];
  if (!allowed) return false;
  return allowed.includes(action);
}

// server/db.ts
var DATA_DIR = import_node_path.default.resolve(process.cwd(), "data");
var DB_PATH = import_node_path.default.join(DATA_DIR, "liendoi_haugiang.db");
var MIGRATION_PATH = import_node_path.default.resolve(process.cwd(), "server", "migrations", "001_init.sql");
var _db = null;
function getDb() {
  if (_db) return _db;
  if (!import_node_fs.default.existsSync(DATA_DIR)) {
    import_node_fs.default.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new import_node_sqlite.DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  runMigrations(db);
  seedInitialData(db);
  _db = db;
  return _db;
}
function runMigrations(db) {
  const sql = import_node_fs.default.readFileSync(MIGRATION_PATH, "utf8");
  db.exec(sql);
  const exists = db.prepare("SELECT version FROM schema_migrations WHERE version = ?").get("001_init");
  if (!exists) {
    db.prepare("INSERT INTO schema_migrations (version) VALUES (?)").run("001_init");
  }
}
function seedInitialData(db) {
  const upsertRole = db.prepare(`
    INSERT INTO roles (code, name, description, is_system, permissions_json)
    VALUES (?, ?, ?, 1, ?)
    ON CONFLICT(code) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      permissions_json = excluded.permissions_json
  `);
  for (const role of SYSTEM_ROLE_DEFINITIONS) {
    upsertRole.run(role.code, role.name, role.description, JSON.stringify(role.permissions));
  }
  const userCount = db.prepare("SELECT COUNT(*) as c FROM users").get().c;
  if (userCount > 0) {
    return;
  }
  const defaultSettings = {
    site_name: "H\u1EC6 TH\u1ED0NG QU\u1EA2N L\xDD LI\xCAN \u0110\u1ED8I TR\u01AF\u1EDCNG THCS H\u1EACU GIANG",
    unit_name: "Li\xEAn \u0111\u1ED9i Tr\u01B0\u1EDDng THCS H\u1EADu Giang",
    school_name: "Tr\u01B0\u1EDDng THCS H\u1EADu Giang",
    address: "Ph\u01B0\u1EDDng 11, Qu\u1EADn 6, TP. H\u1ED3 Ch\xED Minh",
    email: "liendoi.thcshaugiang@edu.vn",
    phone: "(028) 3875 1234",
    primary_color: "#C8102E",
    accent_color: "#D97706",
    logo_url: "/icon.svg",
    banner_url: "/src/assets/images/hero_liendoi_banner_1796967643392.jpg",
    school_year_theme: "Thi\u1EBFu nhi H\u1EADu Giang \u2013 V\u1EEFng b\u01B0\u1EDBc ti\u1EBFn v\xE0o k\u1EF7 nguy\xEAn m\u1EDBi",
    maintenance_mode: "false",
    public_portal_enabled: "true",
    emulation_config_json: JSON.stringify({
      baseScore: 0,
      soDauBaiWeight: 1,
      violationWeight: 1,
      goodDeedWeight: 1,
      movementWeight: 1,
      flagCount: 3,
      thresholds: { xuatSac: 9, tot: 7, dat: 5 }
    }),
    homepage_sections_json: JSON.stringify([
      { key: "announcements", label: "Th\xF4ng b\xE1o quan tr\u1ECDng", enabled: true },
      { key: "emulation", label: "K\u1EBFt qu\u1EA3 thi \u0111ua tu\u1EA7n & th\xE1ng", enabled: true },
      { key: "contests", label: "C\xE1c h\u1ED9i thi \u0111ang di\u1EC5n ra", enabled: true },
      { key: "news", label: "Tin t\u1EE9c ho\u1EA1t \u0111\u1ED9ng", enabled: true },
      { key: "schedule", label: "L\u1ECBch ho\u1EA1t \u0111\u1ED9ng s\u1EAFp t\u1EDBi", enabled: true },
      { key: "gallery", label: "Th\u01B0 vi\u1EC7n h\xECnh \u1EA3nh", enabled: true }
    ])
  };
  const insertSetting = db.prepare("INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)");
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }
  const initialSecret = process.env.ADMIN_INIT_PASSWORD?.trim() || "admin";
  db.prepare(`
    INSERT INTO users (username, password_hash, full_name, title, email, primary_role_code, must_change_password)
    VALUES (?, ?, ?, ?, ?, 'admin', 1)
  `).run(
    "admin",
    hashPassword(initialSecret),
    "T\u1ED5ng ph\u1EE5 tr\xE1ch \u0110\u1ED9i",
    "Gi\xE1o vi\xEAn T\u1ED5ng ph\u1EE5 tr\xE1ch \u0110\u1ED9i",
    "tpt.haugiang@edu.vn"
  );
  const syRes = db.prepare(`
      INSERT INTO school_years (name, theme, start_date, end_date, is_current, is_archived)
      VALUES (?, ?, ?, ?, 1, 0)
    `).run(
    "2026 - 2027",
    "Thi\u1EBFu nhi H\u1EADu Giang \u2013 V\u1EEFng b\u01B0\u1EDBc ti\u1EBFn v\xE0o k\u1EF7 nguy\xEAn m\u1EDBi",
    "2026-09-05",
    "2027-05-31"
  );
  const schoolYearId = Number(syRes.lastInsertRowid);
  const insertWeek = db.prepare(`
    INSERT INTO school_weeks (school_year_id, semester, week_number, name, start_date, end_date, is_holiday, is_locked)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const baseDate = /* @__PURE__ */ new Date("2026-09-07T00:00:00Z");
  const weekIds = [];
  for (let w = 1; w <= 16; w++) {
    const start = new Date(baseDate.getTime() + (w - 1) * 7 * 864e5);
    const end = new Date(start.getTime() + 5 * 864e5);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = end.toISOString().slice(0, 10);
    const isLocked = w <= 3 ? 1 : 0;
    const isHoliday = w === 10 ? 1 : 0;
    const res = insertWeek.run(
      schoolYearId,
      w <= 18 ? 1 : 2,
      w,
      `Tu\u1EA7n ${w}`,
      startStr,
      endStr,
      isHoliday,
      isLocked
    );
    weekIds.push(Number(res.lastInsertRowid));
  }
  const teamsSeed = [
    { name: "6A1", grade: 6, group: "T\u0103ng c\u01B0\u1EDDng", classType: "T\u0103ng c\u01B0\u1EDDng", gvcn: "C\xF4 Nguy\u1EC5n Th\u1ECB Minh Ch\xE2u", leader: "Tr\u1EA7n B\u1EA3o An" },
    { name: "6A2", grade: 6, group: "\u0110\u1EA1i tr\xE0", classType: "\u0110\u1EA1i tr\xE0", gvcn: "Th\u1EA7y L\xEA Ho\xE0ng Nam", leader: "Nguy\u1EC5n Ng\u1ECDc H\xE2n" },
    { name: "7A1", grade: 7, group: "T\u0103ng c\u01B0\u1EDDng", classType: "T\u0103ng c\u01B0\u1EDDng", gvcn: "C\xF4 Ph\u1EA1m Thu H\xE0", leader: "L\xEA Minh Kh\xF4i" },
    { name: "7A2", grade: 7, group: "\u0110\u1EA1i tr\xE0", classType: "\u0110\u1EA1i tr\xE0", gvcn: "C\xF4 V\xF5 Ng\u1ECDc B\xEDch", leader: "\u0110\u1ED7 Gia H\xE2n" },
    { name: "8A1", grade: 8, group: "T\u0103ng c\u01B0\u1EDDng", classType: "T\u0103ng c\u01B0\u1EDDng", gvcn: "Th\u1EA7y Tr\u1EA7n Qu\u1ED1c B\u1EA3o", leader: "Hu\u1EF3nh T\u1EA5n Ph\xE1t" },
    { name: "8A2", grade: 8, group: "\u0110\u1EA1i tr\xE0", classType: "\u0110\u1EA1i tr\xE0", gvcn: "C\xF4 \u0110\u1EB7ng Thanh Th\u1EA3o", leader: "B\xF9i Ph\u01B0\u01A1ng Linh" },
    { name: "9A1", grade: 9, group: "T\u0103ng c\u01B0\u1EDDng", classType: "T\u0103ng c\u01B0\u1EDDng", gvcn: "C\xF4 L\xFD Kim Tuy\u1EBFn", leader: "Ph\u1EA1m Ho\xE0ng Qu\xE2n" },
    { name: "9A2", grade: 9, group: "\u0110\u1EA1i tr\xE0", classType: "\u0110\u1EA1i tr\xE0", gvcn: "Th\u1EA7y Ng\xF4 V\u0103n H\xF9ng", leader: "V\xF5 Th\u1ECB Thu Trang" }
  ];
  const insertTeam = db.prepare(`
    INSERT INTO teams (school_year_id, name, grade, emulation_group, class_type, gvcn_name, leader_name, target_size)
    VALUES (?, ?, ?, ?, ?, ?, ?, 40)
  `);
  const teamIds = [];
  for (const t of teamsSeed) {
    const r = insertTeam.run(schoolYearId, t.name, t.grade, t.group, t.classType, t.gvcn, t.leader);
    teamIds.push(Number(r.lastInsertRowid));
  }
  const insertMember = db.prepare(`
    INSERT INTO members (school_year_id, team_id, student_code, full_name, dob, gender, position, join_date, status, qr_token)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, '\u0110ang sinh ho\u1EA1t', ?)
  `);
  const sampleFirstNames = [
    ["Tr\u1EA7n B\u1EA3o An", "N\u1EEF", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["Nguy\u1EC5n Minh Tr\xED", "Nam", "Chi \u0111\u1ED9i ph\xF3"],
    ["L\xEA Th\u1EA3o Vy", "N\u1EEF", "\u0110\u1ED9i vi\xEAn"],
    ["Nguy\u1EC5n Ng\u1ECDc H\xE2n", "N\u1EEF", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["Ph\u1EA1m Qu\u1ED1c \u0110\u1EA1t", "Nam", "\u0110\u1ED9i vi\xEAn"],
    ["Tr\u1EA7n Kh\xE1nh Linh", "N\u1EEF", "\u0110\u1ED9i vi\xEAn"],
    ["L\xEA Minh Kh\xF4i", "Nam", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["V\xF5 Ng\u1ECDc Di\u1EC7p", "N\u1EEF", "Li\xEAn \u0111\u1ED9i ph\xF3"],
    ["Ho\xE0ng Gia B\u1EA3o", "Nam", "\u0110\u1ED9i vi\xEAn"],
    ["\u0110\u1ED7 Gia H\xE2n", "N\u1EEF", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["B\xF9i \u0110\u1EE9c Th\u1ECBnh", "Nam", "\u0110\u1ED9i vi\xEAn"],
    ["Tr\u01B0\u01A1ng M\u1EF9 Anh", "N\u1EEF", "\u0110\u1ED9i vi\xEAn"],
    ["Hu\u1EF3nh T\u1EA5n Ph\xE1t", "Nam", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["Nguy\u1EC5n Thanh Tr\xFAc", "N\u1EEF", "Li\xEAn \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["Phan Nh\u1EADt Minh", "Nam", "\u0110\u1ED9i vi\xEAn"],
    ["B\xF9i Ph\u01B0\u01A1ng Linh", "N\u1EEF", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["\u0110o\xE0n Gia Huy", "Nam", "\u0110\u1ED9i vi\xEAn"],
    ["L\xE2m B\u1EA3o Ng\u1ECDc", "N\u1EEF", "\u0110\u1ED9i vi\xEAn"],
    ["Ph\u1EA1m Ho\xE0ng Qu\xE2n", "Nam", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["Tr\u1EA7n Y\u1EBFn Nhi", "N\u1EEF", "\u1EE6y vi\xEAn BCH"],
    ["Ng\xF4 Anh Khoa", "Nam", "\u0110\u1ED9i vi\xEAn"],
    ["V\xF5 Th\u1ECB Thu Trang", "N\u1EEF", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng"],
    ["\u0110inh H\u1EEFu Ph\u01B0\u1EDBc", "Nam", "\u0110\u1ED9i vi\xEAn"],
    ["Mai Ph\u01B0\u01A1ng Th\u1EA3o", "N\u1EEF", "\u0110\u1ED9i vi\xEAn"]
  ];
  const memberIds = [];
  sampleFirstNames.forEach(([fullName, gender, position], idx) => {
    const teamIdx = Math.floor(idx / 3);
    const grade = teamsSeed[teamIdx].grade;
    const birthYear = 2026 - (grade + 5);
    const code = `HG26${String(idx + 1).padStart(4, "0")}`;
    const res = insertMember.run(
      schoolYearId,
      teamIds[teamIdx],
      code,
      fullName,
      `${birthYear}-0${idx % 9 + 1}-15`,
      gender,
      position,
      "2023-05-19",
      generateQrToken("DV")
    );
    memberIds.push(Number(res.lastInsertRowid));
  });
  const vTypes = [
    ["VP01", "\u0110i h\u1ECDc tr\u1EC5 gi\u1EDD truy b\xE0i", "N\u1EC1 n\u1EBFp", 0.5, "C\xE1 nh\xE2n"],
    ["VP02", "Kh\xF4ng \u0111eo kh\u0103n qu\xE0ng \u0111\u1ECF", "\u0110\u1ED3ng ph\u1EE5c", 0.5, "C\xE1 nh\xE2n"],
    ["VP03", "M\u1EA5t tr\u1EADt t\u1EF1 gi\u1EDD sinh ho\u1EA1t \u0111\u1EA7u tu\u1EA7n", "K\u1EF7 lu\u1EADt", 1, "T\u1EADp th\u1EC3"],
    ["VP04", "Ch\u01B0a gi\u1EEF g\xECn v\u1EC7 sinh l\u1EDBp h\u1ECDc", "V\u1EC7 sinh", 1, "T\u1EADp th\u1EC3"],
    ["VP05", "Vi ph\u1EA1m \u0111\u1ED3ng ph\u1EE5c th\u1EC3 d\u1EE5c", "\u0110\u1ED3ng ph\u1EE5c", 0.5, "C\xE1 nh\xE2n"]
  ];
  const insertVType = db.prepare(`
    INSERT INTO violation_types (code, name, category, deduction_points, target_scope)
    VALUES (?, ?, ?, ?, ?)
  `);
  const vTypeIds = [];
  for (const vt of vTypes) {
    const r = insertVType.run(vt[0], vt[1], vt[2], vt[3], vt[4]);
    vTypeIds.push(Number(r.lastInsertRowid));
  }
  const gdCats = [
    ["Nh\u1EB7t \u0111\u01B0\u1EE3c c\u1EE7a r\u01A1i tr\u1EA3 l\u1EA1i ng\u01B0\u1EDDi m\u1EA5t", 1.5],
    ["Gi\xFAp \u0111\u1EE1 b\u1EA1n h\u1ECDc t\u1EADp ti\u1EBFn b\u1ED9", 1],
    ["Tham gia \u0111\u1ED9i h\xECnh t\xECnh nguy\u1EC7n gi\u1EEF g\xECn v\u1EC7 sinh tr\u01B0\u1EDDng", 1],
    ["B\u1EA3o v\u1EC7 t\xE0i s\u1EA3n chung c\u1EE7a nh\xE0 tr\u01B0\u1EDDng", 1]
  ];
  const insertGdCat = db.prepare("INSERT INTO good_deed_categories (name, bonus_points) VALUES (?, ?)");
  const gdCatIds = [];
  for (const [name, pts] of gdCats) {
    const r = insertGdCat.run(name, pts);
    gdCatIds.push(Number(r.lastInsertRowid));
  }
  const m1 = db.prepare(`
      INSERT INTO movements (school_year_id, title, description, start_date, end_date, target_metric, bonus_points, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, '\u0110ang di\u1EC5n ra')
    `).run(
    schoolYearId,
    "K\u1EBF ho\u1EA1ch nh\u1ECF \u2013 Thu gom gi\u1EA5y v\u1EE5n n\u0103m h\u1ECDc 2026 - 2027",
    "M\u1ED7i \u0111\u1ED9i vi\xEAn \u0111\xF3ng g\xF3p t\u1ED1i thi\u1EC3u 2kg gi\u1EA5y v\u1EE5n g\xE2y qu\u1EF9 h\u1ECDc b\u1ED5ng N\u1EE5 c\u01B0\u1EDDi h\u1ED3ng.",
    "2026-09-15",
    "2026-12-30",
    "2 kg / \u0111\u1ED9i vi\xEAn",
    2
  );
  db.prepare(`
    INSERT INTO movements (school_year_id, title, description, start_date, end_date, target_metric, bonus_points, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, '\u0110ang di\u1EC5n ra')
  `).run(
    schoolYearId,
    "Nu\xF4i heo \u0111\u1EA5t \u2013 Chia s\u1EBB y\xEAu th\u01B0\u01A1ng",
    "Phong tr\xE0o ti\u1EBFt ki\u1EC7m v\xEC b\u1EA1n ngh\xE8o v\u01B0\u1EE3t kh\xF3 nh\xE2n d\u1ECBp T\u1EBFt thi\u1EBFu nhi.",
    "2026-10-01",
    "2027-01-20",
    "100% Chi \u0111\u1ED9i tham gia",
    1.5
  );
  db.prepare(`
    INSERT INTO movement_participations (movement_id, team_id, week_id, result_summary, awarded_points, status)
    VALUES (?, ?, ?, ?, 2.0, '\u0110\xE3 duy\u1EC7t')
  `).run(Number(m1.lastInsertRowid), teamIds[0], weekIds[2], "\u0110\u1EA1t 98kg gi\u1EA5y v\u1EE5n (115% ch\u1EC9 ti\xEAu)");
  db.prepare(`
    INSERT INTO movement_participations (movement_id, team_id, week_id, result_summary, awarded_points, status)
    VALUES (?, ?, ?, ?, 1.5, '\u0110\xE3 duy\u1EC7t')
  `).run(Number(m1.lastInsertRowid), teamIds[4], weekIds[2], "\u0110\u1EA1t 85kg gi\u1EA5y v\u1EE5n (102% ch\u1EC9 ti\xEAu)");
  db.prepare(`
    INSERT INTO violations (school_year_id, week_id, team_id, member_id, violation_type_id, scope, occurred_date, occurrences, deducted_points, note, recorded_by, recorded_by_name)
    VALUES (?, ?, ?, ?, ?, 'C\xE1 nh\xE2n', '2026-09-21', 1, 0.5, 'Qu\xEAn kh\u0103n qu\xE0ng bu\u1ED5i s\xE1ng', 1, 'T\u1ED5ng ph\u1EE5 tr\xE1ch \u0110\u1ED9i')
  `).run(schoolYearId, weekIds[2], teamIds[1], memberIds[4], vTypeIds[1]);
  db.prepare(`
    INSERT INTO violations (school_year_id, week_id, team_id, member_id, violation_type_id, scope, occurred_date, occurrences, deducted_points, note, recorded_by, recorded_by_name)
    VALUES (?, ?, ?, NULL, ?, 'T\u1EADp th\u1EC3', '2026-09-28', 1, 1.0, 'Khu v\u1EF1c h\xE0nh lang l\u1EDBp c\xF2n gi\u1EA5y r\xE1c sau gi\u1EDD ra ch\u01A1i', 1, 'T\u1ED5ng ph\u1EE5 tr\xE1ch \u0110\u1ED9i')
  `).run(schoolYearId, weekIds[3], teamIds[3], vTypeIds[3]);
  db.prepare(`
    INSERT INTO good_deeds (school_year_id, week_id, team_id, member_id, category_id, scope, title, bonus_points, recorded_date, status, recorded_by)
    VALUES (?, ?, ?, ?, ?, 'C\xE1 nh\xE2n', 'Nh\u1EB7t \u0111\u01B0\u1EE3c v\xED ti\u1EC1n v\xE0 giao n\u1ED9p ph\xF2ng Gi\xE1m th\u1ECB', 1.5, '2026-09-22', '\u0110\xE3 duy\u1EC7t', 1)
  `).run(schoolYearId, weekIds[2], teamIds[4], memberIds[13], gdCatIds[0]);
  db.prepare(`
    INSERT INTO good_deeds (school_year_id, week_id, team_id, member_id, category_id, scope, title, bonus_points, recorded_date, status, recorded_by)
    VALUES (?, ?, ?, ?, ?, 'T\u1EADp th\u1EC3', 'Chi \u0111\u1ED9i 8A1 tr\u1EF1c nh\u1EADt khu v\u1EF1c s\xE2n c\u1EDD s\u1EA1ch \u0111\u1EB9p', 1.0, '2026-09-29', '\u0110\xE3 duy\u1EC7t', 1)
  `).run(schoolYearId, weekIds[3], teamIds[4], null, gdCatIds[2]);
  const insertEmu = db.prepare(`
    INSERT INTO emulation_entries (school_year_id, week_id, team_id, so_dau_bai_score, total_periods, manual_bonus, manual_deduction, note, updated_by)
    VALUES (?, ?, ?, ?, 28, ?, 0, ?, 1)
  `);
  const baseScores = [9.8, 8.9, 9.4, 8.5, 9.7, 8.8, 9.5, 9];
  for (let w = 0; w < 4; w++) {
    teamIds.forEach((tid, tIdx) => {
      const sdb = Math.min(10, Math.max(7.5, Math.round((baseScores[tIdx] - w % 2 * 0.2) * 10) / 10));
      const bonus = tIdx % 3 === 0 ? 0.5 : 0;
      insertEmu.run(schoolYearId, weekIds[w], tid, sdb, bonus, "Ch\u1EA5m \u0111i\u1EC3m n\u1EC1 n\u1EBFp & s\u1ED5 \u0111\u1EA7u b\xE0i \u0111\u1EA7y \u0111\u1EE7");
    });
  }
  const w3Snapshot = teamIds.map((tid, idx) => ({
    teamId: tid,
    teamName: teamsSeed[idx].name,
    grade: teamsSeed[idx].grade,
    emulationGroup: teamsSeed[idx].group,
    soDauBaiScore: baseScores[idx],
    totalPeriods: 28,
    violationDeduction: idx === 1 ? 0.5 : 0,
    goodDeedBonus: idx === 4 ? 1.5 : 0,
    movementBonus: idx === 0 ? 2 : idx === 4 ? 1.5 : 0,
    manualBonus: idx % 3 === 0 ? 0.5 : 0,
    manualDeduction: 0,
    totalScore: Math.round(
      (baseScores[idx] + (idx === 4 ? 1.5 : 0) + (idx === 0 ? 2 : idx === 4 ? 1.5 : 0) + (idx % 3 === 0 ? 0.5 : 0) - (idx === 1 ? 0.5 : 0)) * 100
    ) / 100,
    classification: "Xu\u1EA5t s\u1EAFc",
    rank: 1,
    rankDelta: idx === 4 ? 2 : idx === 0 ? 0 : -1,
    hasFlag: false
  })).sort((a, b) => b.totalScore - a.totalScore).map((r, i) => ({ ...r, rank: i + 1, hasFlag: i < 3 }));
  db.prepare(`
    INSERT INTO emulation_publications (school_year_id, scope_type, scope_ref, title, status, published_at, rankings_json, published_by)
    VALUES (?, 'Tu\u1EA7n', 'Tu\u1EA7n 3', 'B\u1EA3ng x\u1EBFp h\u1EA1ng thi \u0111ua Tu\u1EA7n 3 \u2013 N\u0103m h\u1ECDc 2026 - 2027', '\u0110\xE3 c\xF4ng b\u1ED1', datetime('now'), ?, 1)
  `).run(schoolYearId, JSON.stringify(w3Snapshot));
  const badges = [
    ["Ch\u0103m h\u1ECDc", "H\u1EA1ng Nh\u1EA5t", "Ho\xE0n th\xE0nh t\u1ED1t nhi\u1EC7m v\u1EE5 h\u1ECDc t\u1EADp, gi\xFAp \u0111\u1EE1 b\u1EA1n c\xF9ng ti\u1EBFn"],
    ["Nghi th\u1EE9c \u0110\u1ED9i", "H\u1EA1ng Nh\u1EA5t", "Th\u1EF1c hi\u1EC7n thu\u1EA7n th\u1EE5c 7 y\xEAu c\u1EA7u \u0111\u1ED9i vi\xEAn v\xE0 nghi th\u1EE9c \u0110\u1ED9i"],
    ["An to\xE0n giao th\xF4ng", "H\u1EA1ng Nh\xEC", "N\u1EAFm v\u1EEFng lu\u1EADt giao th\xF4ng \u0111\u01B0\u1EDDng b\u1ED9 v\xE0 th\u1EF1c hi\u1EC7n \u0111\u1ED9i m\u0169 b\u1EA3o hi\u1EC3m"],
    ["Nh\xE0 s\u1EED h\u1ECDc nh\u1ECF tu\u1ED5i", "H\u1EA1ng Ba", "T\xECm hi\u1EC3u truy\u1EC1n th\u1ED1ng \u0110\u1ED9i TNTP H\u1ED3 Ch\xED Minh v\xE0 l\u1ECBch s\u1EED \u0111\u1ECBa ph\u01B0\u01A1ng"]
  ];
  const insertBadge = db.prepare("INSERT INTO specialist_badges (name, level, criteria) VALUES (?, ?, ?)");
  const badgeIds = [];
  for (const [n, lvl, cr] of badges) {
    const r = insertBadge.run(n, lvl, cr);
    badgeIds.push(Number(r.lastInsertRowid));
  }
  db.prepare(`
    INSERT INTO member_training_records (member_id, badge_id, school_year_id, score, status, completed_at)
    VALUES (?, ?, ?, 9.5, 'Ho\xE0n th\xE0nh', datetime('now'))
  `).run(memberIds[0], badgeIds[1], schoolYearId);
  const c1 = db.prepare(`
      INSERT INTO contests (school_year_id, title, category, description, rules, target_audience, mode, start_date, end_date, reg_open_at, reg_close_at, location, banner_url, rounds_json, status, results_published, lookup_open)
      VALUES (?, ?, ?, ?, ?, ?, 'C\xE1 nh\xE2n', '2026-10-15', '2026-10-25', '2026-09-20', '2026-10-10', 'S\xE2n tr\u01B0\u1EDDng & H\u1ED9i tr\u01B0\u1EDDng A', '/src/assets/images/contest_chihuy_doi_1796967644538.jpg', '["V\xF2ng s\u01A1 kh\u1EA3o", "V\xF2ng chung k\u1EBFt"]', '\u0110ang m\u1EDF', 1, 1)
    `).run(
    schoolYearId,
    "H\u1ED9i thi Ch\u1EC9 huy \u0110\u1ED9i gi\u1ECFi c\u1EA5p Li\xEAn \u0111\u1ED9i 2026",
    "Ch\u1EC9 huy \u0110\u1ED9i gi\u1ECFi",
    "T\xECm ki\u1EBFm v\xE0 b\u1ED3i d\u01B0\u1EE1ng \u0111\u1ED9i ng\u0169 Ch\u1EC9 huy \u0110\u1ED9i t\xE0i n\u0103ng, b\u1EA3n l\u0129nh, n\u1EAFm v\u1EEFng k\u1EF9 n\u0103ng Nghi th\u1EE9c \u0110\u1ED9i v\xE0 x\u1EED l\xFD t\xECnh hu\u1ED1ng.",
    "M\u1ED7i Chi \u0111\u1ED9i c\u1EED \xEDt nh\u1EA5t 01 Chi \u0111\u1ED9i tr\u01B0\u1EDFng/ph\xF3 d\u1EF1 thi 3 ph\u1EA7n: Ki\u1EBFn th\u1EE9c \u0110\u1ED9i, Th\u1EF1c h\xE0nh Nghi th\u1EE9c, K\u1EF9 n\u0103ng tr\u1EA1i & n\xFAt d\xE2y.",
    "Ban Ch\u1EC9 huy c\xE1c Chi \u0111\u1ED9i kh\u1ED1i 6, 7, 8, 9"
  );
  const contest1Id = Number(c1.lastInsertRowid);
  db.prepare(`
    INSERT INTO contests (school_year_id, title, category, description, rules, target_audience, mode, start_date, end_date, reg_open_at, reg_close_at, location, banner_url, rounds_json, status, results_published, lookup_open)
    VALUES (?, ?, ?, ?, ?, ?, 'T\u1EADp th\u1EC3', '2026-11-12', '2026-11-18', '2026-10-20', '2026-11-08', 'S\xE2n tr\u01B0\u1EDDng THCS H\u1EADu Giang', '/src/assets/images/hero_liendoi_banner_1796967643392.jpg', '["V\xF2ng thi kh\u1ED1i", "Chung k\u1EBFt to\xE0n tr\u01B0\u1EDDng"]', '\u0110ang m\u1EDF', 0, 1)
  `).run(
    schoolYearId,
    "H\u1ED9i thi Nghi th\u1EE9c \u0110\u1ED9i v\xE0 Tr\u1ED1ng k\xE8n ch\xE0o m\u1EEBng 20/11",
    "Nghi th\u1EE9c \u0110\u1ED9i",
    "N\xE2ng cao ch\u1EA5t l\u01B0\u1EE3ng th\u1EF1c h\xE0nh Nghi th\u1EE9c \u0110\u1ED9i v\xE0 phong tr\xE0o v\u0103n ngh\u1EC7 truy\u1EC1n th\u1ED1ng ch\xE0o m\u1EEBng Ng\xE0y Nh\xE0 gi\xE1o Vi\u1EC7t Nam.",
    "M\u1ED7i Chi \u0111\u1ED9i th\xE0nh l\u1EADp 1 \u0111\u1ED9i h\xECnh 24 \u0111\u1ED9i vi\xEAn th\u1EF1c hi\u1EC7n \u0111\u1EE7 b\xE0i tr\u1ED1ng ch\xE0o c\u1EDD, h\xE0nh ti\u1EBFn v\xE0 ch\u1EC9nh \u0111\u1ED1n \u0111\u1ED9i ng\u0169.",
    "T\u1EA5t c\u1EA3 c\xE1c Chi \u0111\u1ED9i kh\u1ED1i 6, 7, 8, 9"
  );
  const insertCrit = db.prepare("INSERT INTO contest_criteria (contest_id, name, max_score, weight, sort_order) VALUES (?, ?, ?, ?, ?)");
  insertCrit.run(contest1Id, "Ki\u1EBFn th\u1EE9c l\u1ECBch s\u1EED \u0110\u1ED9i & \u0110i\u1EC1u l\u1EC7", 10, 1, 1);
  insertCrit.run(contest1Id, "Th\u1EF1c h\xE0nh kh\u1EA9u l\u1EC7nh & Nghi th\u1EE9c \u0110\u1ED9i", 10, 2, 2);
  insertCrit.run(contest1Id, "K\u1EF9 n\u0103ng truy\u1EC1n tin & N\xFAt d\xE2y", 10, 1, 3);
  const insertCand = db.prepare(`
    INSERT INTO contest_candidates (contest_id, member_id, team_id, sbd, lookup_code, full_name, unit_name, group_name, room_name, qr_token, approval_status, prize, final_rank, final_score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '\u0110\xE3 duy\u1EC7t', ?, ?, ?)
  `);
  insertCand.run(contest1Id, memberIds[0], teamIds[0], "CHD001", "HG1001", "Tr\u1EA7n B\u1EA3o An", "Chi \u0111\u1ED9i 6A1", "B\u1EA3ng A", "Ph\xF2ng 1", generateQrToken("TS"), "Gi\u1EA3i Nh\u1EA5t", 1, 28.5);
  insertCand.run(contest1Id, memberIds[6], teamIds[2], "CHD002", "HG1002", "L\xEA Minh Kh\xF4i", "Chi \u0111\u1ED9i 7A1", "B\u1EA3ng A", "Ph\xF2ng 1", generateQrToken("TS"), "Gi\u1EA3i Nh\xEC", 2, 27);
  insertCand.run(contest1Id, memberIds[12], teamIds[4], "CHD003", "HG1003", "Hu\u1EF3nh T\u1EA5n Ph\xE1t", "Chi \u0111\u1ED9i 8A1", "B\u1EA3ng B", "Ph\xF2ng 2", generateQrToken("TS"), "Gi\u1EA3i Ba", 3, 26.2);
  insertCand.run(contest1Id, memberIds[18], teamIds[6], "CHD004", "HG1004", "Ph\u1EA1m Ho\xE0ng Qu\xE2n", "Chi \u0111\u1ED9i 9A1", "B\u1EA3ng B", "Ph\xF2ng 2", generateQrToken("TS"), "Khuy\u1EBFn kh\xEDch", 4, 24.8);
  const congRes = db.prepare(`
      INSERT INTO congresses (school_year_id, title, term, theme, event_date, location, banner_url, program_text, summary_report, direction_text, resolution_text, election_results_json, is_active)
      VALUES (?, ?, ?, ?, ?, ?, '/src/assets/images/congress_daihoi_hall_1796967644400.jpg', ?, ?, ?, ?, ?, 1)
    `).run(
    schoolYearId,
    "\u0110\u1EA1i h\u1ED9i Li\xEAn \u0111\u1ED9i Tr\u01B0\u1EDDng THCS H\u1EADu Giang",
    "Nhi\u1EC7m k\u1EF3 2026 - 2027",
    "Thi\u1EBFu nhi H\u1EADu Giang \u2013 Ch\u0103m ngoan, h\u1ECDc gi\u1ECFi, ti\u1EBFp b\u01B0\u1EDBc cha anh",
    "2026-10-10",
    "H\u1ED9i tr\u01B0\u1EDDng Tr\u01B0\u1EDDng THCS H\u1EADu Giang",
    "07:30 \u0110\xF3n \u0111\u1EA1i bi\u1EC3u & \u0110i\u1EC3m danh QR\n08:00 Ch\xE0o c\u1EDD theo Nghi th\u1EE9c \u0110\u1ED9i\n08:20 B\xE1o c\xE1o t\u1ED5ng k\u1EBFt nhi\u1EC7m k\u1EF3 c\u0169\n09:00 B\u1EA7u Ban Ch\u1EC9 huy Li\xEAn \u0111\u1ED9i nhi\u1EC7m k\u1EF3 m\u1EDBi",
    "Trong nhi\u1EC7m k\u1EF3 v\u1EEBa qua, Li\xEAn \u0111\u1ED9i \u0111\u1EA1t danh hi\u1EC7u Li\xEAn \u0111\u1ED9i Xu\u1EA5t s\u1EAFc c\u1EA5p Qu\u1EADn, 100% Chi \u0111\u1ED9i \u0111\u1EA1t danh hi\u1EC7u Chi \u0111\u1ED9i 3 t\u1ED1t.",
    "Ph\u1EA5n \u0111\u1EA5u 100% \u0111\u1ED9i vi\xEAn ho\xE0n th\xE0nh ch\u01B0\u01A1ng tr\xECnh R\xE8n luy\u1EC7n \u0111\u1ED9i vi\xEAn, t\u1ED5 ch\u1EE9c t\u1ED1i thi\u1EC3u 6 s\xE2n ch\u01A1i k\u1EF9 n\u0103ng s\u1ED1.",
    "\u0110\u1EA1i h\u1ED9i nh\u1EA5t tr\xED th\xF4ng qua Ngh\u1ECB quy\u1EBFt nhi\u1EC7m k\u1EF3 2026 - 2027 v\u1EDBi 100% \u0111\u1EA1i bi\u1EC3u bi\u1EC3u quy\u1EBFt t\xE1n th\xE0nh.",
    JSON.stringify([
      { name: "Nguy\u1EC5n Thanh Tr\xFAc", unit: "8A1", role: "Li\xEAn \u0111\u1ED9i tr\u01B0\u1EDFng", votes: "98%" },
      { name: "V\xF5 Ng\u1ECDc Di\u1EC7p", unit: "7A1", role: "Li\xEAn \u0111\u1ED9i ph\xF3", votes: "94%" },
      { name: "Tr\u1EA7n Y\u1EBFn Nhi", unit: "9A1", role: "\u1EE6y vi\xEAn BCH", votes: "91%" }
    ])
  );
  const congressId = Number(congRes.lastInsertRowid);
  const insertDel = db.prepare(`
    INSERT INTO congress_delegates (congress_id, member_id, team_id, delegate_code, full_name, unit_name, category, position, qr_token)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const del1 = insertDel.run(congressId, memberIds[13], teamIds[4], "DB001", "Nguy\u1EC5n Thanh Tr\xFAc", "Chi \u0111\u1ED9i 8A1", "Ban t\u1ED5 ch\u1EE9c", "Li\xEAn \u0111\u1ED9i tr\u01B0\u1EDFng", generateQrToken("DH"));
  const del2 = insertDel.run(congressId, memberIds[7], teamIds[2], "DB002", "V\xF5 Ng\u1ECDc Di\u1EC7p", "Chi \u0111\u1ED9i 7A1", "\u0110\u1EA1i bi\u1EC3u ch\xEDnh th\u1EE9c", "Li\xEAn \u0111\u1ED9i ph\xF3", generateQrToken("DH"));
  insertDel.run(congressId, memberIds[0], teamIds[0], "DB003", "Tr\u1EA7n B\u1EA3o An", "Chi \u0111\u1ED9i 6A1", "\u0110\u1EA1i bi\u1EC3u ch\xEDnh th\u1EE9c", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng", generateQrToken("DH"));
  insertDel.run(congressId, memberIds[18], teamIds[6], "DB004", "Ph\u1EA1m Ho\xE0ng Qu\xE2n", "Chi \u0111\u1ED9i 9A1", "\u0110\u1EA1i bi\u1EC3u ch\xEDnh th\u1EE9c", "Chi \u0111\u1ED9i tr\u01B0\u1EDFng", generateQrToken("DH"));
  insertDel.run(congressId, null, null, "KM001", "C\xF4 Nguy\u1EC5n Th\u1ECB Lan Anh", "Ban Gi\xE1m hi\u1EC7u", "Kh\xE1ch m\u1EDDi", "Hi\u1EC7u tr\u01B0\u1EDFng", generateQrToken("KM"));
  const del1Row = db.prepare("SELECT qr_token FROM congress_delegates WHERE id = ?").get(Number(del1.lastInsertRowid));
  const del2Row = db.prepare("SELECT qr_token FROM congress_delegates WHERE id = ?").get(Number(del2.lastInsertRowid));
  db.prepare(`
    INSERT INTO qr_attendance (entity_type, entity_id, session_label, target_id, qr_token, status, method, checked_by)
    VALUES ('congress', ?, 'Phi\xEAn ch\xEDnh', ?, ?, 'C\xF3 m\u1EB7t', 'QR', 1)
  `).run(congressId, Number(del1.lastInsertRowid), del1Row.qr_token);
  db.prepare(`
    INSERT INTO qr_attendance (entity_type, entity_id, session_label, target_id, qr_token, status, method, checked_by)
    VALUES ('congress', ?, 'Phi\xEAn ch\xEDnh', ?, ?, 'C\xF3 m\u1EB7t', 'QR', 1)
  `).run(congressId, Number(del2.lastInsertRowid), del2Row.qr_token);
  db.prepare(`
    INSERT INTO congress_wishes (congress_id, sender_name, sender_unit, message, status)
    VALUES (?, 'T\u1EADp th\u1EC3 Chi \u0111\u1ED9i 6A1', 'Kh\u1ED1i 6', 'Ch\xFAc \u0110\u1EA1i h\u1ED9i Li\xEAn \u0111\u1ED9i Tr\u01B0\u1EDDng THCS H\u1EADu Giang nhi\u1EC7m k\u1EF3 2026 - 2027 th\xE0nh c\xF4ng r\u1EF1c r\u1EE1!', '\u0110\xE3 duy\u1EC7t')
  `).run(congressId);
  db.prepare(`
    INSERT INTO congress_wishes (congress_id, sender_name, sender_unit, message, status)
    VALUES (?, 'Th\u1EA7y Tr\u1EA7n Qu\u1ED1c B\u1EA3o', 'GVCN 8A1', 'Ch\xFAc c\xE1c em Ban Ch\u1EC9 huy nhi\u1EC7m k\u1EF3 m\u1EDBi lu\xF4n \u0111o\xE0n k\u1EBFt, s\xE1ng t\u1EA1o v\xE0 d\u1EABn d\u1EAFt phong tr\xE0o \u0110\u1ED9i ng\xE0y c\xE0ng v\u1EEFng m\u1EA1nh.', '\u0110\xE3 duy\u1EC7t')
  `).run(congressId);
  const insertPost = db.prepare(`
    INSERT INTO posts (post_type, category, title, summary, content, cover_url, is_pinned, status, published_at, views, author_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, '\u0110\xE3 c\xF4ng b\u1ED1', datetime('now'), ?, ?)
  `);
  insertPost.run(
    "Th\xF4ng b\xE1o",
    "Th\xF4ng b\xE1o h\u1ED9i thi",
    "K\u1EBF ho\u1EA1ch t\u1ED5 ch\u1EE9c H\u1ED9i thi Ch\u1EC9 huy \u0110\u1ED9i gi\u1ECFi n\u0103m h\u1ECDc 2026 - 2027",
    "C\xE1c Chi \u0111\u1ED9i ho\xE0n t\u1EA5t \u0111\u0103ng k\xFD th\xED sinh tr\u01B0\u1EDBc ng\xE0y 10/10/2026 \u0111\u1EC3 Ban T\u1ED5 ch\u1EE9c c\u1EA5p S\u1ED1 b\xE1o danh v\xE0 m\xE3 QR d\u1EF1 thi.",
    "Li\xEAn \u0111\u1ED9i Tr\u01B0\u1EDDng THCS H\u1EADu Giang tri\u1EC3n khai k\u1EBF ho\u1EA1ch H\u1ED9i thi Ch\u1EC9 huy \u0110\u1ED9i gi\u1ECFi c\u1EA5p Li\xEAn \u0111\u1ED9i nh\u1EB1m \u0111\xE1nh gi\xE1 n\u0103ng l\u1EF1c th\u1EF1c h\xE0nh nghi th\u1EE9c \u0110\u1ED9i v\xE0 k\u1EF9 n\u0103ng sinh ho\u1EA1t t\u1EADp th\u1EC3 c\u1EE7a Ban Ch\u1EC9 huy c\xE1c Chi \u0111\u1ED9i.",
    "/src/assets/images/contest_chihuy_doi_1796967644538.jpg",
    1,
    248,
    "T\u1ED5ng ph\u1EE5 tr\xE1ch \u0110\u1ED9i"
  );
  insertPost.run(
    "Th\xF4ng b\xE1o",
    "Th\xF4ng b\xE1o k\u1EBFt qu\u1EA3",
    "C\xF4ng b\u1ED1 b\u1EA3ng x\u1EBFp h\u1EA1ng thi \u0111ua Tu\u1EA7n 3 v\xE0 danh s\xE1ch Chi \u0111\u1ED9i \u0111\u1EA1t c\u1EDD thi \u0111ua",
    "Ch\xFAc m\u1EEBng c\xE1c Chi \u0111\u1ED9i 8A1, 6A1 v\xE0 9A1 \u0111\xE3 xu\u1EA5t s\u1EAFc d\u1EABn \u0111\u1EA7u b\u1EA3ng x\u1EBFp h\u1EA1ng thi \u0111ua Tu\u1EA7n 3.",
    "Ban Thi \u0111ua Li\xEAn \u0111\u1ED9i c\xF4ng b\u1ED1 k\u1EBFt qu\u1EA3 t\u1ED5ng h\u1EE3p \u0111i\u1EC3m s\u1ED5 \u0111\u1EA7u b\xE0i, n\u1EC1 n\u1EBFp, vi\u1EC7c t\u1ED1t v\xE0 phong tr\xE0o K\u1EBF ho\u1EA1ch nh\u1ECF Tu\u1EA7n 3. \u0110\u1EC1 ngh\u1ECB c\xE1c Chi \u0111\u1ED9i ti\u1EBFp t\u1EE5c ph\xE1t huy tinh th\u1EA7n t\u1EF1 qu\u1EA3n.",
    "",
    1,
    194,
    "Ban Thi \u0111ua Li\xEAn \u0111\u1ED9i"
  );
  insertPost.run(
    "Tin t\u1EE9c",
    "Ho\u1EA1t \u0111\u1ED9ng Li\xEAn \u0111\u1ED9i",
    "Li\xEAn \u0111\u1ED9i THCS H\u1EADu Giang ph\xE1t \u0111\u1ED9ng ch\u1EE7 \u0111i\u1EC3m n\u0103m h\u1ECDc m\u1EDBi v\xE0 phong tr\xE0o K\u1EBF ho\u1EA1ch nh\u1ECF",
    "H\u01A1n 1.200 \u0111\u1ED9i vi\xEAn h\xE0o h\u1EE9ng tham gia l\u1EC5 ph\xE1t \u0111\u1ED9ng phong tr\xE0o K\u1EBF ho\u1EA1ch nh\u1ECF v\xE0 Ngh\xECn vi\u1EC7c t\u1ED1t ngay trong th\xE1ng 9.",
    "S\xE1ng th\u1EE9 Hai \u0111\u1EA7u tu\u1EA7n, d\u01B0\u1EDBi s\xE2n c\u1EDD Tr\u01B0\u1EDDng THCS H\u1EADu Giang, Li\xEAn \u0111\u1ED9i \u0111\xE3 t\u1ED5 ch\u1EE9c l\u1EC5 ph\xE1t \u0111\u1ED9ng ch\u1EE7 \u0111i\u1EC3m n\u0103m h\u1ECDc 2026 - 2027 v\u1EDBi nhi\u1EC1u ho\u1EA1t \u0111\u1ED9ng thi\u1EBFt th\u1EF1c g\u1EAFn li\u1EC1n v\u1EDBi chuy\u1EC3n \u0111\u1ED5i s\u1ED1 c\xF4ng t\xE1c \u0110\u1ED9i.",
    "/src/assets/images/hero_liendoi_banner_1796967643392.jpg",
    0,
    312,
    "CLB Nhi\u1EBFp \u1EA3nh & Truy\u1EC1n th\xF4ng"
  );
  insertPost.run(
    "Tin t\u1EE9c",
    "G\u01B0\u01A1ng ng\u01B0\u1EDDi t\u1ED1t, vi\u1EC7c t\u1ED1t",
    "Tuy\xEAn d\u01B0\u01A1ng \u0111\u1ED9i vi\xEAn Nguy\u1EC5n Thanh Tr\xFAc (8A1) nh\u1EB7t \u0111\u01B0\u1EE3c c\u1EE7a r\u01A1i tr\u1EA3 ng\u01B0\u1EDDi \u0111\xE1nh m\u1EA5t",
    "H\xE0nh \u0111\u1ED9ng \u0111\u1EB9p c\u1EE7a em Nguy\u1EC5n Thanh Tr\xFAc \u0111\xE3 lan t\u1ECFa tinh th\u1EA7n trung th\u1EF1c, nh\xE2n \xE1i trong to\xE0n Li\xEAn \u0111\u1ED9i.",
    "Trong gi\u1EDD ra ch\u01A1i ng\xE0y 22/09, em Nguy\u1EC5n Thanh Tr\xFAc \u2013 Chi \u0111\u1ED9i 8A1 \u0111\xE3 nh\u1EB7t \u0111\u01B0\u1EE3c m\u1ED9t chi\u1EBFc v\xED t\u1EA1i khu v\u1EF1c c\u1EA7u thang d\xE3y B v\xE0 nhanh ch\xF3ng b\xE0n giao cho ph\xF2ng Gi\xE1m th\u1ECB \u0111\u1EC3 t\xECm ng\u01B0\u1EDDi tr\u1EA3 l\u1EA1i.",
    "/src/assets/images/congress_daihoi_hall_1796967644400.jpg",
    0,
    165,
    "Ban Bi\xEAn t\u1EADp Li\xEAn \u0111\u1ED9i"
  );
  const insertEvent = db.prepare(`
    INSERT INTO events (school_year_id, title, event_type, description, start_at, end_at, location, organizer, max_participants, is_public, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 120, 1, 'S\u1EAFp di\u1EC5n ra')
  `);
  insertEvent.run(
    schoolYearId,
    "T\u1EADp hu\u1EA5n Ban Ch\u1EC9 huy Chi \u0111\u1ED9i v\u1EC1 chuy\u1EC3n \u0111\u1ED5i s\u1ED1 & k\u1EF9 n\u0103ng Nghi th\u1EE9c",
    "L\u1ECBch t\u1EADp hu\u1EA5n",
    "H\u01B0\u1EDBng d\u1EABn Chi \u0111\u1ED9i tr\u01B0\u1EDFng s\u1EED d\u1EE5ng h\u1EC7 th\u1ED1ng theo d\xF5i thi \u0111ua v\xE0 th\u1EF1c h\xE0nh chu\u1EA9n Nghi th\u1EE9c \u0110\u1ED9i.",
    "2026-10-18 14:00",
    "2026-10-18 16:30",
    "Ph\xF2ng \u0110a n\u0103ng B1",
    "T\u1ED5ng ph\u1EE5 tr\xE1ch \u0110\u1ED9i"
  );
  insertEvent.run(
    schoolYearId,
    "Sinh ho\u1EA1t truy\u1EC1n th\u1ED1ng k\u1EF7 ni\u1EC7m Ng\xE0y th\xE0nh l\u1EADp H\u1ED9i LHTN Vi\u1EC7t Nam",
    "Sinh ho\u1EA1t \u0110\u1ED9i",
    "Giao l\u01B0u nh\xE2n ch\u1EE9ng l\u1ECBch s\u1EED v\xE0 thi rung chu\xF4ng v\xE0ng t\xECm hi\u1EC3u truy\u1EC1n th\u1ED1ng.",
    "2026-10-15 07:15",
    "2026-10-15 08:30",
    "S\xE2n tr\u01B0\u1EDDng THCS H\u1EADu Giang",
    "Ban Ch\u1EC9 huy Li\xEAn \u0111\u1ED9i"
  );
  const clubsSeed = [
    ["C\xE2u l\u1EA1c b\u1ED9 Ch\u1EC9 huy \u0110\u1ED9i", "B\u1ED3i d\u01B0\u1EE1ng k\u1EF9 n\u0103ng l\xE3nh \u0111\u1EA1o, t\u1ED5 ch\u1EE9c sinh ho\u1EA1t t\u1EADp th\u1EC3 v\xE0 Nghi th\u1EE9c \u0110\u1ED9i.", "Th\u1EE9 B\u1EA3y h\xE0ng tu\u1EA7n \xB7 14:00 - 15:30", "Nguy\u1EC5n Thanh Tr\xFAc"],
    ["C\xE2u l\u1EA1c b\u1ED9 Tr\u1ED1ng K\xE8n", "Luy\u1EC7n t\u1EADp nghi l\u1EC5 ch\xE0o c\u1EDD, h\xE0nh ti\u1EBFn v\xE0 bi\u1EC3u di\u1EC5n ngh\u1EC7 thu\u1EADt tr\u1ED1ng k\xE8n.", "Th\u1EE9 T\u01B0 & Th\u1EE9 S\xE1u \xB7 16:30 - 17:30", "L\xEA Minh Kh\xF4i"],
    ["\u0110\u1ED9i Sao \u0111\u1ECF", "Ki\u1EC3m tra n\u1EC1 n\u1EBFp \u0111\u1EA7u gi\u1EDD, \u0111\u1ED3ng ph\u1EE5c v\xE0 v\u1EC7 sinh c\xE1c Chi \u0111\u1ED9i.", "Th\u1EE9 Hai \u0111\u1EBFn Th\u1EE9 S\xE1u \xB7 06:45 - 07:10", "V\xF5 Ng\u1ECDc Di\u1EC7p"],
    ["C\xE2u l\u1EA1c b\u1ED9 Nhi\u1EBFp \u1EA3nh & Truy\u1EC1n th\xF4ng", "Ghi h\xECnh ho\u1EA1t \u0111\u1ED9ng Li\xEAn \u0111\u1ED9i v\xE0 bi\xEAn t\u1EADp tin b\xE0i c\u1ED5ng th\xF4ng tin.", "Th\u1EE9 N\u0103m h\xE0ng tu\u1EA7n \xB7 16:30 - 17:30", "Tr\u1EA7n Y\u1EBFn Nhi"]
  ];
  const insertClub = db.prepare("INSERT INTO clubs (name, description, schedule_text, lead_name) VALUES (?, ?, ?, ?)");
  for (const [n, d, s, l] of clubsSeed) {
    const cr = insertClub.run(n, d, s, l);
    db.prepare(`
      INSERT INTO club_members (club_id, member_id, full_name, unit_name, role, qr_token, evaluation)
      VALUES (?, ?, ?, '8A1', 'Ch\u1EE7 nhi\u1EC7m CLB', ?, 'Xu\u1EA5t s\u1EAFc')
    `).run(Number(cr.lastInsertRowid), memberIds[13], l, generateQrToken("CLB"));
  }
  db.prepare(`
    INSERT INTO documents (folder, title, doc_type, file_url, description, visibility, uploaded_by)
    VALUES ('T\xE0i li\u1EC7u Nghi th\u1EE9c \u0110\u1ED9i', 'H\u01B0\u1EDBng d\u1EABn th\u1EF1c h\xE0nh Nghi th\u1EE9c \u0110\u1ED9i TNTP H\u1ED3 Ch\xED Minh (S\u1EEDa \u0111\u1ED5i)', 'PDF', '/api/documents/sample/nghi-thuc-doi', 'T\xE0i li\u1EC7u chu\u1EA9n h\xF3a \u0111\u1ED9i h\xECnh, \u0111\u1ED9i ng\u0169 v\xE0 7 y\xEAu c\u1EA7u \u0111\u1ED1i v\u1EDBi \u0111\u1ED9i vi\xEAn.', 'C\xF4ng khai', 1)
  `).run();
  db.prepare(`
    INSERT INTO documents (folder, title, doc_type, file_url, description, visibility, uploaded_by)
    VALUES ('V\u0103n b\u1EA3n, k\u1EBF ho\u1EA1ch', 'Bi\u1EC3u m\u1EABu S\u1ED5 theo d\xF5i thi \u0111ua Chi \u0111\u1ED9i h\xE0ng tu\u1EA7n', 'XLSX', '/api/documents/sample/so-thi-dua', 'M\u1EABu b\u1EA3ng \u0111i\u1EC3m thi \u0111ua \xE1p d\u1EE5ng cho Ban Ch\u1EC9 huy v\xE0 Sao \u0111\u1ECF.', 'C\xF4ng khai', 1)
  `).run();
  db.prepare(`
    INSERT INTO media_items (album_name, media_type, title, url)
    VALUES ('L\u1EC5 ch\xE0o c\u1EDD \u0111\u1EA7u tu\u1EA7n', 'image', 'To\xE0n Li\xEAn \u0111\u1ED9i d\u1EF1 l\u1EC5 ch\xE0o c\u1EDD \u0111\u1EA7u n\u0103m h\u1ECDc 2026 - 2027', '/src/assets/images/hero_liendoi_banner_1796967643392.jpg')
  `).run();
  db.prepare(`
    INSERT INTO media_items (album_name, media_type, title, url)
    VALUES ('H\u1ED9i thi Ch\u1EC9 huy \u0110\u1ED9i', 'image', '\u0110\u1ED9i h\xECnh tr\u1ED1ng k\xE8n & nghi th\u1EE9c bi\u1EC3u di\u1EC5n s\xE2n tr\u01B0\u1EDDng', '/src/assets/images/contest_chihuy_doi_1796967644538.jpg')
  `).run();
  db.prepare(`
    INSERT INTO media_items (album_name, media_type, title, url)
    VALUES ('\u0110\u1EA1i h\u1ED9i Li\xEAn \u0111\u1ED9i', 'image', 'Quang c\u1EA3nh \u0110\u1EA1i h\u1ED9i Li\xEAn \u0111\u1ED9i t\u1EA1i H\u1ED9i tr\u01B0\u1EDDng nh\xE0 tr\u01B0\u1EDDng', '/src/assets/images/congress_daihoi_hall_1796967644400.jpg')
  `).run();
  db.prepare(`
    INSERT INTO forms (title, form_type, description, fields_json, is_anonymous, target_scope, is_active, share_code)
    VALUES (?, '\u0110\u0103ng k\xFD c\xE2u l\u1EA1c b\u1ED9', ?, ?, 0, 'Kh\u1ED1i 6 - 9', 1, 'DK-CLB-2026')
  `).run(
    "Phi\u1EBFu \u0111\u0103ng k\xFD tham gia C\xE2u l\u1EA1c b\u1ED9 \u0110\u1ED9i n\u0103m h\u1ECDc 2026 - 2027",
    "D\xE0nh cho c\xE1c b\u1EA1n \u0111\u1ED9i vi\xEAn y\xEAu th\xEDch ho\u1EA1t \u0111\u1ED9ng k\u1EF9 n\u0103ng, tr\u1ED1ng k\xE8n, truy\u1EC1n th\xF4ng v\xE0 Sao \u0111\u1ECF.",
    JSON.stringify([
      { id: "f1", label: "H\u1ECD v\xE0 t\xEAn \u0111\u1ED9i vi\xEAn", type: "short_text", required: true },
      { id: "f2", label: "Chi \u0111\u1ED9i", type: "dropdown", required: true, options: ["6A1", "6A2", "7A1", "7A2", "8A1", "8A2", "9A1", "9A2"] },
      { id: "f3", label: "C\xE2u l\u1EA1c b\u1ED9 mu\u1ED1n \u0111\u0103ng k\xFD", type: "multiple_choice", required: true, options: ["CLB Ch\u1EC9 huy \u0110\u1ED9i", "CLB Tr\u1ED1ng K\xE8n", "\u0110\u1ED9i Sao \u0111\u1ECF", "CLB Nhi\u1EBFp \u1EA3nh & Truy\u1EC1n th\xF4ng"] },
      { id: "f4", label: "N\u0103ng khi\u1EBFu ho\u1EB7c l\xFD do tham gia", type: "long_text", required: false }
    ])
  );
  db.prepare(`
    INSERT INTO online_tests (title, topic, badge_id, test_code, duration_minutes, max_attempts, shuffle_questions, questions_json, is_published)
    VALUES (?, 'Ki\u1EBFn th\u1EE9c \u0110\u1ED9i', ?, 'KT-DOI-2026', 10, 3, 1, ?, 1)
  `).run(
    "Ki\u1EC3m tra ki\u1EBFn th\u1EE9c L\u1ECBch s\u1EED \u0110\u1ED9i TNTP H\u1ED3 Ch\xED Minh & Chuy\xEAn hi\u1EC7u Nghi th\u1EE9c",
    badgeIds[1],
    JSON.stringify([
      {
        id: "q1",
        type: "mcq",
        prompt: "\u0110\u1ED9i Thi\u1EBFu ni\xEAn Ti\u1EC1n phong H\u1ED3 Ch\xED Minh \u0111\u01B0\u1EE3c th\xE0nh l\u1EADp v\xE0o ng\xE0y th\xE1ng n\u0103m n\xE0o?",
        options: ["15/05/1941", "26/03/1931", "19/05/1945", "02/09/1945"],
        answer: "15/05/1941",
        points: 4
      },
      {
        id: "q2",
        type: "tf",
        prompt: "M\xE0u \u0111\u1ECF c\u1EE7a kh\u0103n qu\xE0ng \u0111\u1ECF t\u01B0\u1EE3ng tr\u01B0ng cho l\xFD t\u01B0\u1EDFng c\xE1ch m\u1EA1ng v\xE0 m\xE1u c\u1EE7a c\xE1c anh h\xF9ng li\u1EC7t s\u0129.",
        options: ["\u0110\xFAng", "Sai"],
        answer: "\u0110\xFAng",
        points: 3
      },
      {
        id: "q3",
        type: "mcq",
        prompt: "Ng\u01B0\u1EDDi \u0110\u1ED9i tr\u01B0\u1EDFng \u0111\u1EA7u ti\xEAn c\u1EE7a \u0110\u1ED9i Nhi \u0111\u1ED3ng C\u1EE9u qu\u1ED1c l\xE0 ai?",
        options: ["Kim \u0110\u1ED3ng (N\xF4ng V\u0103n D\u1EC1n)", "V\xF5 Th\u1ECB S\xE1u", "L\xEA V\u0103n T\xE1m", "Nguy\u1EC5n B\xE1 Ng\u1ECDc"],
        answer: "Kim \u0110\u1ED3ng (N\xF4ng V\u0103n D\u1EC1n)",
        points: 3
      }
    ])
  );
  db.prepare(`
    INSERT INTO duty_schedules (school_year_id, week_id, duty_date, duty_type, area, target_teams, assigned_to, note)
    VALUES (?, ?, '2026-09-28', 'Tr\u1EF1c Sao \u0111\u1ECF', 'C\u1ED5ng tr\u01B0\u1EDDng & D\xE3y A', '6A1, 6A2, 7A1, 7A2', '\u0110\u1ED9i Sao \u0111\u1ECF Ca 1', 'Ki\u1EC3m tra kh\u0103n qu\xE0ng v\xE0 \u0111i tr\u1EC5 t\u1EEB 06:45')
  `).run(schoolYearId, weekIds[3]);
  db.prepare(`
    INSERT INTO tasks (title, description, assigned_role_code, due_date, status, created_by)
    VALUES ('Ho\xE0n t\u1EA5t t\u1ED5ng h\u1EE3p s\u1ED1 li\u1EC7u K\u1EBF ho\u1EA1ch nh\u1ECF \u0111\u1EE3t 1', 'T\u1ED5ng h\u1EE3p kh\u1ED1i l\u01B0\u1EE3ng gi\u1EA5y v\u1EE5n c\xE1c Chi \u0111\u1ED9i g\u1EEDi v\u1EC1 v\u0103n ph\xF2ng \u0110\u1ED9i.', 'bch_liendoi', '2026-10-12', 'Ch\u01B0a ho\xE0n th\xE0nh', 1)
  `).run();
  db.prepare(`
    INSERT INTO plans_reports (school_year_id, plan_type, title, target_value, progress_pct, due_date, status)
    VALUES (?, 'Ch\u1EC9 ti\xEAu n\u0103m h\u1ECDc', '100% Chi \u0111\u1ED9i ho\xE0n th\xE0nh c\xF4ng tr\xECnh m\u0103ng non c\u1EA5p Chi \u0111\u1ED9i', '8/8 Chi \u0111\u1ED9i', 75, '2027-04-30', '\u0110ang th\u1EF1c hi\u1EC7n')
  `).run(schoolYearId);
  db.prepare(`
    INSERT INTO certificates (school_year_id, cert_type, recipient_name, recipient_unit, member_id, achievement_title, issued_date, verify_code)
    VALUES (?, 'Gi\u1EA5y ch\u1EE9ng nh\u1EADn', 'Tr\u1EA7n B\u1EA3o An', 'Chi \u0111\u1ED9i 6A1', ?, '\u0110\u1EA1t Gi\u1EA3i Nh\u1EA5t H\u1ED9i thi Ch\u1EC9 huy \u0110\u1ED9i gi\u1ECFi c\u1EA5p Li\xEAn \u0111\u1ED9i 2026', '2026-10-26', 'CN-HG-2026-001')
  `).run(schoolYearId, memberIds[0]);
  db.prepare(`
    INSERT INTO equipment (name, category, quantity, condition_status, borrow_status, custodian)
    VALUES ('B\u1ED9 tr\u1ED1ng c\xE1i & tr\u1ED1ng con Nghi th\u1EE9c', 'Tr\u1ED1ng - K\xE8n', 12, 'T\u1ED1t', 'Trong kho', 'CLB Tr\u1ED1ng K\xE8n')
  `).run();
  db.prepare(`
    INSERT INTO equipment (name, category, quantity, condition_status, borrow_status, custodian)
    VALUES ('C\u1EDD \u0110\u1ED9i & c\xE1n c\u1EDD inox nghi l\u1EC5', 'C\u1EDD \u0110\u1ED9i', 10, 'T\u1ED1t', 'Trong kho', '\u0110\u1ED9i Nghi l\u1EC5')
  `).run();
  db.prepare(`
    INSERT INTO finance_entries (school_year_id, entry_type, category, title, amount, entry_date, activity_name, voucher_ref, status, created_by)
    VALUES (?, 'Thu', 'Qu\u1EF9 K\u1EBF ho\u1EA1ch nh\u1ECF', 'Thu qu\u1EF9 K\u1EBF ho\u1EA1ch nh\u1ECF \u0111\u1EE3t 1 n\u0103m h\u1ECDc 2026 - 2027', 4500000, '2026-09-25', 'K\u1EBF ho\u1EA1ch nh\u1ECF', 'PT-001', '\u0110\xE3 duy\u1EC7t', 1)
  `).run(schoolYearId);
  db.prepare(`
    INSERT INTO finance_entries (school_year_id, entry_type, category, title, amount, entry_date, activity_name, voucher_ref, status, created_by)
    VALUES (?, 'Chi', 'Khen th\u01B0\u1EDFng & H\u1ED9i thi', 'Mua c\u1EDD thi \u0111ua v\xE0 ph\u1EA7n th\u01B0\u1EDFng Tu\u1EA7n 1-3', 1250000, '2026-09-27', 'Thi \u0111ua h\xE0ng tu\u1EA7n', 'PC-001', '\u0110\xE3 duy\u1EC7t', 1)
  `).run(schoolYearId);
  db.prepare(`
    INSERT INTO suggestions (category, sender_name, sender_unit, is_anonymous, content, assigned_to, status)
    VALUES ('\u0110\u1EC1 xu\u1EA5t ho\u1EA1t \u0111\u1ED9ng', '\u1EA8n danh', 'Kh\u1ED1i 7', 1, 'Mong Li\xEAn \u0111\u1ED9i t\u1ED5 ch\u1EE9c th\xEAm gi\u1EA3i b\xF3ng \u0111\xE1 mini gi\u1EEFa c\xE1c Chi \u0111\u1ED9i v\xE0o chi\u1EC1u th\u1EE9 B\u1EA3y.', 'Ban T\u1ED5 ch\u1EE9c phong tr\xE0o', 'M\u1EDBi ti\u1EBFp nh\u1EADn')
  `).run();
  db.prepare(`
    INSERT INTO notifications (title, body, target_scope, target_value, is_important, created_by)
    VALUES ('Ch\xE0o m\u1EEBng n\u0103m h\u1ECDc m\u1EDBi 2026 - 2027', '\u0110\u1EC1 ngh\u1ECB c\xE1c Chi \u0111\u1ED9i v\xE0 c\xE1n b\u1ED9 \u0110\u1ED9i c\u1EADp nh\u1EADt \u0111\u1EA7y \u0111\u1EE7 d\u1EEF li\u1EC7u thi \u0111ua Tu\u1EA7n 4 tr\u01B0\u1EDBc 17:00 th\u1EE9 S\xE1u.', 'all', '', 1, 1)
  `).run();
  db.prepare(`
    INSERT INTO audit_logs (user_id, username, action, module, target_id, detail)
    VALUES (1, 'admin', 'INIT', 'system', 'bootstrap', 'Kh\u1EDFi t\u1EA1o h\u1EC7 th\u1ED1ng Qu\u1EA3n l\xFD Li\xEAn \u0111\u1ED9i Tr\u01B0\u1EDDng THCS H\u1EADu Giang')
  `).run();
}
function resolveUserAccess(db, userId) {
  const row = db.prepare(`
      SELECT id, username, primary_role_code, extra_roles_json, custom_permissions_json,
             assigned_team_id, assigned_contest_ids_json, is_locked
      FROM users WHERE id = ?
    `).get(userId);
  if (!row || row.is_locked === 1) return null;
  let extraRoles = [];
  let customPerms = {};
  let assignedContestIds = [];
  try {
    extraRoles = JSON.parse(row.extra_roles_json || "[]");
  } catch {
    extraRoles = [];
  }
  try {
    customPerms = JSON.parse(row.custom_permissions_json || "{}");
  } catch {
    customPerms = {};
  }
  try {
    assignedContestIds = JSON.parse(row.assigned_contest_ids_json || "[]");
  } catch {
    assignedContestIds = [];
  }
  const allRoleCodes = [row.primary_role_code, ...extraRoles];
  const matrices = [];
  const getRoleStmt = db.prepare("SELECT permissions_json FROM roles WHERE code = ?");
  for (const code of allRoleCodes) {
    const r = getRoleStmt.get(code);
    if (r) {
      try {
        matrices.push(JSON.parse(r.permissions_json));
      } catch {
      }
    }
  }
  matrices.push(customPerms);
  return {
    id: row.id,
    username: row.username,
    primaryRoleCode: row.primary_role_code,
    extraRoleCodes: extraRoles,
    permissions: mergePermissionMatrices(matrices),
    assignedTeamId: row.assigned_team_id,
    assignedContestIds
  };
}
function logAudit(db, userId, username, action, moduleName, targetId, detail) {
  db.prepare(`
    INSERT INTO audit_logs (user_id, username, action, module, target_id, detail)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, username, action, moduleName, String(targetId), detail);
}

// server/routes/publicAndAuth.ts
var import_node_crypto2 = __toESM(require("node:crypto"), 1);
var import_express = require("express");

// server/middleware.ts
var SESSION_COOKIE_NAME = "hg_liendoi_session";
function parseCookieHeader(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const k = part.slice(0, eqIdx).trim();
    const v = decodeURIComponent(part.slice(eqIdx + 1).trim());
    if (k) out[k] = v;
  }
  return out;
}
function extractSessionToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice("Bearer ".length).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}
function setSessionCookie(res, token, isHttps) {
  const flags = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "Max-Age=604800"
  ];
  if (isHttps) {
    flags.push("Secure", "SameSite=None", "Partitioned");
  } else {
    flags.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", flags.join("; "));
}
function clearSessionCookie(res, isHttps) {
  const flags = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0"
  ];
  if (isHttps) {
    flags.push("Secure", "SameSite=None", "Partitioned");
  } else {
    flags.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", flags.join("; "));
}
function requireAuth(req, res, next) {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: "Vui l\xF2ng \u0111\u0103ng nh\u1EADp \u0111\u1EC3 ti\u1EBFp t\u1EE5c." });
    return;
  }
  const method = req.method.toUpperCase();
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(method);
  const usingBearer = Boolean(req.headers.authorization?.startsWith("Bearer "));
  if (isMutation && !usingBearer) {
    const origin = req.headers.origin;
    const host = req.headers["x-forwarded-host"] || req.headers.host || "";
    const hasCustomHeader = req.headers["x-requested-with"] === "XMLHttpRequest";
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        if (host && originHost !== host && !hasCustomHeader) {
          res.status(403).json({ error: "Y\xEAu c\u1EA7u kh\xF4ng h\u1EE3p l\u1EC7 (CSRF)." });
          return;
        }
      } catch {
        res.status(403).json({ error: "Origin kh\xF4ng h\u1EE3p l\u1EC7." });
        return;
      }
    }
  }
  const db = getDb();
  const tokenHash = hashToken(token);
  const session = db.prepare(`
      SELECT s.id, s.user_id, s.revoked, s.expires_at, u.must_change_password, u.is_locked
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `).get(tokenHash);
  if (!session || session.revoked === 1 || session.is_locked === 1) {
    res.status(401).json({ error: "Phi\xEAn \u0111\u0103ng nh\u1EADp \u0111\xE3 h\u1EBFt h\u1EA1n, b\u1ECB thu h\u1ED3i ho\u1EB7c t\xE0i kho\u1EA3n \u0111ang b\u1ECB kh\xF3a." });
    return;
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    res.status(401).json({ error: "Phi\xEAn \u0111\u0103ng nh\u1EADp \u0111\xE3 h\u1EBFt h\u1EA1n." });
    return;
  }
  const access = resolveUserAccess(db, session.user_id);
  if (!access) {
    res.status(401).json({ error: "T\xE0i kho\u1EA3n kh\xF4ng kh\u1EA3 d\u1EE5ng ho\u1EB7c \u0111\xE3 b\u1ECB kh\xF3a." });
    return;
  }
  req.authUser = access;
  req.sessionId = session.id;
  req.mustChangePassword = session.must_change_password === 1;
  next();
}
function requirePermission(moduleKey, action = "view") {
  return (req, res, next) => {
    if (!req.authUser) {
      res.status(401).json({ error: "Ch\u01B0a x\xE1c th\u1EF1c." });
      return;
    }
    if (req.mustChangePassword) {
      res.status(403).json({
        code: "MUST_CHANGE_PASSWORD",
        error: "B\u1EAFt bu\u1ED9c \u0111\u1ED5i m\u1EADt kh\u1EA9u trong l\u1EA7n \u0111\u0103ng nh\u1EADp \u0111\u1EA7u ti\xEAn."
      });
      return;
    }
    if (!hasPermission(req.authUser, moduleKey, action)) {
      res.status(403).json({ error: "T\xE0i kho\u1EA3n kh\xF4ng c\xF3 quy\u1EC1n th\u1EF1c hi\u1EC7n thao t\xE1c n\xE0y." });
      return;
    }
    next();
  };
}

// server/routes/publicAndAuth.ts
var publicAndAuthRouter = (0, import_express.Router)();
function isHttpsRequest(req) {
  return req.secure || req.headers["x-forwarded-proto"] === "https";
}
publicAndAuthRouter.post("/auth/login", (req, res) => {
  const { username, password } = req.body;
  const uname = (username || "").trim();
  const pwd = password || "";
  if (!uname || !pwd) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp \u0111\u1EA7y \u0111\u1EE7 t\xEAn \u0111\u0103ng nh\u1EADp v\xE0 m\u1EADt kh\u1EA9u." });
    return;
  }
  const db = getDb();
  const userAgent = String(req.headers["user-agent"] || "").slice(0, 200);
  const user = db.prepare(`
      SELECT id, username, password_hash, full_name, title, email, primary_role_code,
             is_locked, must_change_password, assigned_team_id
      FROM users WHERE username = ?
    `).get(uname);
  if (!user) {
    db.prepare("INSERT INTO login_logs (user_id, username, success, reason, user_agent) VALUES (NULL, ?, 0, ?, ?)").run(
      uname,
      "Sai t\xEAn \u0111\u0103ng nh\u1EADp",
      userAgent
    );
    res.status(401).json({ error: "T\xEAn \u0111\u0103ng nh\u1EADp ho\u1EB7c m\u1EADt kh\u1EA9u kh\xF4ng ch\xEDnh x\xE1c." });
    return;
  }
  if (user.is_locked === 1) {
    db.prepare("INSERT INTO login_logs (user_id, username, success, reason, user_agent) VALUES (?, ?, 0, ?, ?)").run(
      user.id,
      uname,
      "T\xE0i kho\u1EA3n \u0111ang b\u1ECB kh\xF3a",
      userAgent
    );
    res.status(403).json({ error: "T\xE0i kho\u1EA3n n\xE0y \u0111\xE3 b\u1ECB kh\xF3a. Vui l\xF2ng li\xEAn h\u1EC7 Admin Li\xEAn \u0111\u1ED9i." });
    return;
  }
  if (!verifyPassword(pwd, user.password_hash)) {
    db.prepare("INSERT INTO login_logs (user_id, username, success, reason, user_agent) VALUES (?, ?, 0, ?, ?)").run(
      user.id,
      uname,
      "Sai m\u1EADt kh\u1EA9u",
      userAgent
    );
    res.status(401).json({ error: "T\xEAn \u0111\u0103ng nh\u1EADp ho\u1EB7c m\u1EADt kh\u1EA9u kh\xF4ng ch\xEDnh x\xE1c." });
    return;
  }
  const token = generateSessionToken();
  const sessionId = import_node_crypto2.default.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 864e5).toISOString();
  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, user_agent, revoked, expires_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(sessionId, user.id, hashToken(token), userAgent, expiresAt);
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
  db.prepare("INSERT INTO login_logs (user_id, username, success, reason, user_agent) VALUES (?, ?, 1, ?, ?)").run(
    user.id,
    uname,
    "\u0110\u0103ng nh\u1EADp th\xE0nh c\xF4ng",
    userAgent
  );
  logAudit(db, user.id, user.username, "LOGIN", "auth", sessionId, "\u0110\u0103ng nh\u1EADp h\u1EC7 th\u1ED1ng");
  const access = resolveUserAccess(db, user.id);
  setSessionCookie(res, token, isHttpsRequest(req));
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      title: user.title,
      email: user.email,
      primaryRoleCode: user.primary_role_code,
      extraRoleCodes: access?.extraRoleCodes ?? [],
      permissions: access?.permissions ?? {},
      assignedTeamId: user.assigned_team_id,
      assignedContestIds: access?.assignedContestIds ?? [],
      mustChangePassword: user.must_change_password === 1
    }
  });
});
publicAndAuthRouter.get("/auth/session", (req, res) => {
  const token = extractSessionToken(req);
  if (!token) {
    res.json({ authenticated: false, user: null });
    return;
  }
  const db = getDb();
  const session = db.prepare(`
      SELECT s.user_id, s.revoked, s.expires_at, u.must_change_password, u.is_locked
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `).get(hashToken(token));
  if (!session || session.revoked === 1 || session.is_locked === 1 || new Date(session.expires_at).getTime() <= Date.now()) {
    res.json({ authenticated: false, user: null });
    return;
  }
  const access = resolveUserAccess(db, session.user_id);
  if (!access) {
    res.json({ authenticated: false, user: null });
    return;
  }
  const u = db.prepare(`
      SELECT u.id, u.username, u.full_name, u.title, u.email, u.primary_role_code,
             u.assigned_team_id, u.must_change_password, r.name as role_name, t.name as assigned_team_name
      FROM users u
      LEFT JOIN roles r ON r.code = u.primary_role_code
      LEFT JOIN teams t ON t.id = u.assigned_team_id
      WHERE u.id = ?
    `).get(session.user_id);
  res.json({
    authenticated: true,
    user: {
      id: u.id,
      username: u.username,
      fullName: u.full_name,
      title: u.title,
      email: u.email,
      primaryRoleCode: u.primary_role_code,
      roleName: u.role_name,
      extraRoleCodes: access.extraRoleCodes,
      permissions: access.permissions,
      assignedTeamId: u.assigned_team_id,
      assignedTeamName: u.assigned_team_name,
      assignedContestIds: access.assignedContestIds,
      mustChangePassword: u.must_change_password === 1
    }
  });
});
publicAndAuthRouter.get("/auth/me", requireAuth, (req, res) => {
  const db = getDb();
  const u = db.prepare(`
      SELECT u.id, u.username, u.full_name, u.title, u.email, u.primary_role_code,
             u.assigned_team_id, u.must_change_password, r.name as role_name, t.name as assigned_team_name
      FROM users u
      LEFT JOIN roles r ON r.code = u.primary_role_code
      LEFT JOIN teams t ON t.id = u.assigned_team_id
      WHERE u.id = ?
    `).get(req.authUser.id);
  res.json({
    user: {
      id: u.id,
      username: u.username,
      fullName: u.full_name,
      title: u.title,
      email: u.email,
      primaryRoleCode: u.primary_role_code,
      roleName: u.role_name,
      extraRoleCodes: req.authUser.extraRoleCodes,
      permissions: req.authUser.permissions,
      assignedTeamId: u.assigned_team_id,
      assignedTeamName: u.assigned_team_name,
      assignedContestIds: req.authUser.assignedContestIds,
      mustChangePassword: u.must_change_password === 1
    }
  });
});
publicAndAuthRouter.post("/auth/change-password", requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    res.status(400).json({ error: "M\u1EADt kh\u1EA9u m\u1EDBi ph\u1EA3i c\xF3 \xEDt nh\u1EA5t 6 k\xFD t\u1EF1." });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: "M\u1EADt kh\u1EA9u m\u1EDBi ph\u1EA3i kh\xE1c m\u1EADt kh\u1EA9u hi\u1EC7n t\u1EA1i." });
    return;
  }
  const db = getDb();
  const row = db.prepare("SELECT id, username, password_hash FROM users WHERE id = ?").get(req.authUser.id);
  if (!verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: "M\u1EADt kh\u1EA9u hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\xFAng." });
    return;
  }
  db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(
    hashPassword(newPassword),
    row.id
  );
  logAudit(db, row.id, row.username, "CHANGE_PASSWORD", "auth", row.id, "\u0110\u1ED5i m\u1EADt kh\u1EA9u c\xE1 nh\xE2n");
  res.json({ ok: true, message: "\u0110\u1ED5i m\u1EADt kh\u1EA9u th\xE0nh c\xF4ng." });
});
publicAndAuthRouter.post("/auth/logout", requireAuth, (req, res) => {
  const db = getDb();
  if (req.sessionId) {
    db.prepare("UPDATE sessions SET revoked = 1 WHERE id = ?").run(req.sessionId);
  }
  clearSessionCookie(res, isHttpsRequest(req));
  res.json({ ok: true });
});
publicAndAuthRouter.get("/public/portal", (_req, res) => {
  const db = getDb();
  const settingsRows = db.prepare("SELECT key, value FROM system_settings").all();
  const settings = {};
  for (const r of settingsRows) settings[r.key] = r.value;
  const currentYear = db.prepare("SELECT * FROM school_years WHERE is_current = 1 LIMIT 1").get();
  const publications = db.prepare(`
      SELECT id, scope_type, scope_ref, title, published_at, rankings_json
      FROM emulation_publications
      WHERE status = '\u0110\xE3 c\xF4ng b\u1ED1'
         OR (status = '\u0110\xE3 l\xEAn l\u1ECBch' AND datetime(scheduled_at) <= datetime('now'))
      ORDER BY id DESC LIMIT 10
    `).all();
  const posts = db.prepare(`
      SELECT id, post_type, category, title, summary, content, cover_url, attachment_url,
             is_pinned, published_at, views, author_name
      FROM posts
      WHERE status = '\u0110\xE3 c\xF4ng b\u1ED1'
         OR (status = '\u0110\xE3 l\xEAn l\u1ECBch' AND datetime(scheduled_at) <= datetime('now'))
      ORDER BY is_pinned DESC, id DESC LIMIT 40
    `).all();
  const events = db.prepare(`
      SELECT id, title, event_type, description, start_at, end_at, location, organizer, status, max_participants
      FROM events WHERE is_public = 1 ORDER BY start_at ASC LIMIT 30
    `).all();
  const contests = db.prepare(`
      SELECT id, title, category, description, rules, target_audience, mode, start_date, end_date,
             reg_open_at, reg_close_at, location, banner_url, status, results_published, lookup_open
      FROM contests ORDER BY id DESC LIMIT 20
    `).all();
  const clubs = db.prepare("SELECT id, name, description, schedule_text, lead_name FROM clubs WHERE is_active = 1").all();
  const documents = db.prepare(`
      SELECT id, folder, title, doc_type, file_url, description, created_at
      FROM documents WHERE visibility = 'C\xF4ng khai' ORDER BY id DESC LIMIT 40
    `).all();
  const media = db.prepare("SELECT id, album_name, media_type, title, url, created_at FROM media_items ORDER BY id DESC LIMIT 30").all();
  const forms = db.prepare(`
      SELECT id, title, form_type, description, share_code, target_scope, open_at, close_at
      FROM forms WHERE is_active = 1 ORDER BY id DESC LIMIT 20
    `).all();
  const tests = db.prepare(`
      SELECT id, title, topic, test_code, duration_minutes, max_attempts
      FROM online_tests WHERE is_published = 1 ORDER BY id DESC LIMIT 20
    `).all();
  const activeCongress = db.prepare("SELECT id, title, term, theme, event_date, location, banner_url, program_text, election_results_json FROM congresses WHERE is_active = 1 ORDER BY id DESC LIMIT 1").get();
  const memberCount = db.prepare("SELECT COUNT(*) as c FROM members WHERE status = '\u0110ang sinh ho\u1EA1t'").get().c;
  const teamCount = db.prepare("SELECT COUNT(*) as c FROM teams WHERE is_archived = 0").get().c;
  const achievements = db.prepare(`
      SELECT cert_type, recipient_name, recipient_unit, achievement_title, issued_date
      FROM certificates WHERE is_revoked = 0 ORDER BY id DESC LIMIT 12
    `).all();
  const bchMembers = db.prepare(`
      SELECT m.full_name, m.position, t.name as team_name
      FROM members m
      LEFT JOIN teams t ON t.id = m.team_id
      WHERE m.position IN ('Li\xEAn \u0111\u1ED9i tr\u01B0\u1EDFng', 'Li\xEAn \u0111\u1ED9i ph\xF3', '\u1EE6y vi\xEAn BCH')
      ORDER BY m.id ASC
    `).all();
  res.json({
    settings,
    currentYear,
    stats: { memberCount, teamCount },
    publications: publications.map((p) => ({
      ...p,
      rankings: JSON.parse(p.rankings_json || "[]")
    })),
    posts,
    events,
    contests,
    clubs,
    documents,
    media,
    forms,
    tests,
    activeCongress,
    achievements,
    bchMembers
  });
});
publicAndAuthRouter.get("/public/posts/:id", (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const post = db.prepare(`
      SELECT id, post_type, category, title, summary, content, cover_url, attachment_url,
             is_pinned, published_at, views, author_name
      FROM posts
      WHERE id = ? AND (status = '\u0110\xE3 c\xF4ng b\u1ED1' OR (status = '\u0110\xE3 l\xEAn l\u1ECBch' AND datetime(scheduled_at) <= datetime('now')))
    `).get(id);
  if (!post) {
    res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y b\xE0i vi\u1EBFt." });
    return;
  }
  db.prepare("UPDATE posts SET views = views + 1 WHERE id = ?").run(id);
  const related = db.prepare(`
      SELECT id, post_type, category, title, summary, cover_url, published_at, views
      FROM posts
      WHERE id != ? AND status = '\u0110\xE3 c\xF4ng b\u1ED1' AND category = ?
      ORDER BY id DESC LIMIT 3
    `).all(id, post.category);
  res.json({ post: { ...post, views: Number(post.views) + 1 }, related });
});
publicAndAuthRouter.get("/public/contests/lookup", (req, res) => {
  const contestId = Number(req.query.contestId);
  const sbd = String(req.query.sbd || "").trim().toUpperCase();
  const lookupCode = String(req.query.lookupCode || "").trim().toUpperCase();
  if (!contestId || !sbd || !lookupCode) {
    res.status(400).json({
      error: "Vui l\xF2ng ch\u1ECDn h\u1ED9i thi v\xE0 nh\u1EADp \u0111\u1EA7y \u0111\u1EE7 S\u1ED1 b\xE1o danh c\xF9ng M\xE3 tra c\u1EE9u ri\xEAng."
    });
    return;
  }
  const db = getDb();
  const contest = db.prepare("SELECT id, title, results_published, lookup_open, results_scheduled_at FROM contests WHERE id = ?").get(contestId);
  if (!contest) {
    res.status(404).json({ error: "H\u1ED9i thi kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const scheduledReady = contest.results_scheduled_at && new Date(contest.results_scheduled_at).getTime() <= Date.now();
  if (contest.results_published !== 1 && !scheduledReady || contest.lookup_open !== 1) {
    res.status(403).json({ error: "C\u1ED5ng tra c\u1EE9u k\u1EBFt qu\u1EA3 h\u1ED9i thi n\xE0y hi\u1EC7n \u0111ang \u0111\xF3ng ho\u1EB7c ch\u01B0a c\xF4ng b\u1ED1." });
    return;
  }
  const candidate = db.prepare(`
      SELECT id, sbd, full_name, unit_name, group_name, room_name, prize, final_rank, final_score, appeal_note
      FROM contest_candidates
      WHERE contest_id = ? AND UPPER(sbd) = ? AND UPPER(lookup_code) = ?
    `).get(contestId, sbd, lookupCode);
  if (!candidate) {
    res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y th\xED sinh kh\u1EDBp v\u1EDBi S\u1ED1 b\xE1o danh v\xE0 M\xE3 tra c\u1EE9u." });
    return;
  }
  const criteria = db.prepare("SELECT id, name, max_score, weight FROM contest_criteria WHERE contest_id = ? ORDER BY sort_order ASC").all(contestId);
  const scores = db.prepare(`
      SELECT round_name, criteria_scores_json, total_score, comment
      FROM contest_scores
      WHERE contest_id = ? AND candidate_id = ? AND is_submitted = 1
    `).all(contestId, candidate.id);
  res.json({
    contestTitle: contest.title,
    candidate,
    criteria,
    roundScores: scores.map((s) => ({
      roundName: s.round_name,
      criteriaScores: JSON.parse(s.criteria_scores_json || "{}"),
      totalScore: s.total_score,
      comment: s.comment
    }))
  });
});
publicAndAuthRouter.get("/public/contests/:id/prizes", (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const contest = db.prepare("SELECT id, title, results_published FROM contests WHERE id = ?").get(contestId);
  if (!contest || contest.results_published !== 1) {
    res.json({ winners: [] });
    return;
  }
  const winners = db.prepare(`
      SELECT sbd, full_name, unit_name, prize, final_rank, final_score
      FROM contest_candidates
      WHERE contest_id = ? AND prize != ''
      ORDER BY final_rank ASC, final_score DESC
    `).all(contestId);
  res.json({ contestTitle: contest.title, winners });
});
publicAndAuthRouter.post("/public/contests/:id/register", (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { fullName, unitName, studentCode } = req.body;
  if (!fullName?.trim() || !unitName?.trim()) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp \u0111\u1EA7y \u0111\u1EE7 h\u1ECD t\xEAn v\xE0 Chi \u0111\u1ED9i/\u0111\u01A1n v\u1ECB." });
    return;
  }
  const contest = db.prepare("SELECT id, status FROM contests WHERE id = ?").get(contestId);
  if (!contest || contest.status === "\u0110\xE3 k\u1EBFt th\xFAc") {
    res.status(400).json({ error: "H\u1ED9i thi kh\xF4ng m\u1EDF \u0111\u0103ng k\xFD." });
    return;
  }
  let memberId = null;
  if (studentCode?.trim()) {
    const m = db.prepare("SELECT id FROM members WHERE student_code = ?").get(studentCode.trim());
    if (m) memberId = m.id;
  }
  const count = db.prepare("SELECT COUNT(*) as c FROM contest_candidates WHERE contest_id = ?").get(contestId).c;
  const sbd = `DK${String(count + 1).padStart(3, "0")}`;
  const lookupCode = `HG${import_node_crypto2.default.randomBytes(2).toString("hex").toUpperCase()}`;
  const qrToken = generateQrToken("TS");
  db.prepare(`
    INSERT INTO contest_candidates (contest_id, member_id, sbd, lookup_code, full_name, unit_name, qr_token, approval_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Ch\u1EDD duy\u1EC7t')
  `).run(contestId, memberId, sbd, lookupCode, fullName.trim(), unitName.trim(), qrToken);
  res.json({
    ok: true,
    sbd,
    lookupCode,
    message: "\u0110\u0103ng k\xFD d\u1EF1 thi th\xE0nh c\xF4ng. Vui l\xF2ng l\u01B0u l\u1EA1i S\u1ED1 b\xE1o danh v\xE0 M\xE3 tra c\u1EE9u."
  });
});
publicAndAuthRouter.get("/public/congress/:id/wishes", (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const wishes = db.prepare(`
      SELECT id, sender_name, sender_unit, message, created_at
      FROM congress_wishes
      WHERE congress_id = ? AND status = '\u0110\xE3 duy\u1EC7t'
      ORDER BY id DESC LIMIT 50
    `).all(congressId);
  res.json({ wishes });
});
publicAndAuthRouter.post("/public/congress/:id/wishes", (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const { senderName, senderUnit, message } = req.body;
  if (!senderName?.trim() || !message?.trim()) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp t\xEAn ng\u01B0\u1EDDi g\u1EEDi v\xE0 n\u1ED9i dung l\u1EDDi ch\xFAc." });
    return;
  }
  const cong = db.prepare("SELECT id FROM congresses WHERE id = ?").get(congressId);
  if (!cong) {
    res.status(404).json({ error: "K\u1EF3 \u0110\u1EA1i h\u1ED9i kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  db.prepare(`
    INSERT INTO congress_wishes (congress_id, sender_name, sender_unit, message, status)
    VALUES (?, ?, ?, ?, 'Ch\u1EDD duy\u1EC7t')
  `).run(congressId, senderName.trim(), (senderUnit || "").trim(), message.trim().slice(0, 500));
  res.json({ ok: true, message: "\u0110\xE3 g\u1EEDi l\u1EDDi ch\xFAc \u0110\u1EA1i h\u1ED9i! L\u1EDDi ch\xFAc s\u1EBD hi\u1EC3n th\u1ECB sau khi Ban T\u1ED5 ch\u1EE9c duy\u1EC7t." });
});
publicAndAuthRouter.get("/public/forms/:shareCode", (req, res) => {
  const db = getDb();
  const form = db.prepare("SELECT * FROM forms WHERE share_code = ? AND is_active = 1").get(req.params.shareCode);
  if (!form) {
    res.status(404).json({ error: "Bi\u1EC3u m\u1EABu kh\xF4ng t\u1ED3n t\u1EA1i ho\u1EB7c \u0111\xE3 \u0111\xF3ng." });
    return;
  }
  res.json({
    form: {
      ...form,
      fields: JSON.parse(String(form.fields_json || "[]"))
    }
  });
});
publicAndAuthRouter.post("/public/forms/:shareCode/submit", (req, res) => {
  const db = getDb();
  const form = db.prepare("SELECT id, is_active, is_anonymous, fields_json FROM forms WHERE share_code = ?").get(req.params.shareCode);
  if (!form || form.is_active !== 1) {
    res.status(404).json({ error: "Bi\u1EC3u m\u1EABu \u0111\xE3 \u0111\xF3ng ho\u1EB7c kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const { respondentName, respondentUnit, answers, fingerprint } = req.body;
  const fp = (fingerprint || "").trim();
  if (fp) {
    const dup = db.prepare("SELECT id FROM form_responses WHERE form_id = ? AND client_fingerprint = ?").get(form.id, fp);
    if (dup) {
      res.status(409).json({ error: "B\u1EA1n \u0111\xE3 g\u1EEDi ph\u1EA3n h\u1ED3i cho bi\u1EC3u m\u1EABu n\xE0y r\u1ED3i." });
      return;
    }
  }
  const fields = JSON.parse(form.fields_json || "[]");
  const ans = answers || {};
  for (const f of fields) {
    if (f.required) {
      const val = ans[f.id];
      const empty = val === void 0 || val === null || val === "" || Array.isArray(val) && val.length === 0;
      if (empty) {
        res.status(400).json({ error: `Vui l\xF2ng tr\u1EA3 l\u1EDDi c\xE2u h\u1ECFi b\u1EAFt bu\u1ED9c: "${f.label}"` });
        return;
      }
    }
  }
  db.prepare(`
    INSERT INTO form_responses (form_id, respondent_name, respondent_unit, client_fingerprint, answers_json)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    form.id,
    form.is_anonymous ? "\u1EA8n danh" : (respondentName || "\u0110\u1ED9i vi\xEAn").trim(),
    (respondentUnit || "").trim(),
    fp,
    JSON.stringify(ans)
  );
  res.json({ ok: true, message: "\u0110\xE3 g\u1EEDi ph\u1EA3n h\u1ED3i th\xE0nh c\xF4ng!" });
});
publicAndAuthRouter.get("/public/tests/:testCode", (req, res) => {
  const db = getDb();
  const test = db.prepare("SELECT id, title, topic, badge_id, test_code, duration_minutes, max_attempts, shuffle_questions, questions_json, is_published FROM online_tests WHERE test_code = ? AND is_published = 1").get(req.params.testCode);
  if (!test) {
    res.status(404).json({ error: "B\xE0i ki\u1EC3m tra kh\xF4ng t\u1ED3n t\u1EA1i ho\u1EB7c ch\u01B0a m\u1EDF." });
    return;
  }
  const rawQuestions = JSON.parse(String(test.questions_json || "[]"));
  const sanitizedQuestions = rawQuestions.map((q) => ({
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    options: q.options || [],
    points: q.points
  }));
  res.json({
    test: {
      id: test.id,
      title: test.title,
      topic: test.topic,
      testCode: test.test_code,
      durationMinutes: test.duration_minutes,
      maxAttempts: test.max_attempts,
      shuffleQuestions: test.shuffle_questions === 1,
      questions: sanitizedQuestions
    }
  });
});
publicAndAuthRouter.post("/public/tests/:testCode/submit", (req, res) => {
  const db = getDb();
  const test = db.prepare("SELECT id, badge_id, max_attempts, questions_json, is_published FROM online_tests WHERE test_code = ? AND is_published = 1").get(req.params.testCode);
  if (!test) {
    res.status(404).json({ error: "B\xE0i ki\u1EC3m tra kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const { studentCode, studentName, unitName, answers } = req.body;
  if (!studentName?.trim()) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp h\u1ECD t\xEAn h\u1ECDc sinh." });
    return;
  }
  const code = (studentCode || "").trim().toUpperCase();
  if (code) {
    const attemptCount = db.prepare("SELECT COUNT(*) as c FROM test_attempts WHERE test_id = ? AND UPPER(student_code) = ?").get(test.id, code).c;
    if (attemptCount >= test.max_attempts) {
      res.status(403).json({ error: `B\u1EA1n \u0111\xE3 h\u1EBFt s\u1ED1 l\u1EA7n l\xE0m b\xE0i t\u1ED1i \u0111a (${test.max_attempts} l\u1EA7n).` });
      return;
    }
  }
  const questions = JSON.parse(test.questions_json || "[]");
  let autoScore = 0;
  let maxScore = 0;
  let hasEssay = false;
  const ans = answers || {};
  for (const q of questions) {
    maxScore += Number(q.points) || 0;
    if (q.type === "essay") {
      hasEssay = true;
    } else if (ans[q.id] && q.answer && String(ans[q.id]).trim() === String(q.answer).trim()) {
      autoScore += Number(q.points) || 0;
    }
  }
  let memberId = null;
  if (code) {
    const m = db.prepare("SELECT id, school_year_id FROM members WHERE UPPER(student_code) = ?").get(code);
    if (m) {
      memberId = m.id;
      if (test.badge_id && !hasEssay && maxScore > 0 && autoScore >= maxScore * 0.5) {
        const score10 = Math.round(autoScore / maxScore * 100) / 10;
        db.prepare(`
          INSERT INTO member_training_records (member_id, badge_id, school_year_id, score, status, completed_at)
          VALUES (?, ?, ?, ?, 'Ho\xE0n th\xE0nh', datetime('now'))
          ON CONFLICT(member_id, badge_id, school_year_id) DO UPDATE SET
            score = MAX(score, excluded.score),
            status = 'Ho\xE0n th\xE0nh',
            completed_at = datetime('now')
        `).run(m.id, test.badge_id, m.school_year_id, score10);
      }
    }
  }
  const status = hasEssay ? "Ch\u1EDD ch\u1EA5m t\u1EF1 lu\u1EADn" : "\u0110\xE3 ch\u1EA5m";
  db.prepare(`
    INSERT INTO test_attempts (test_id, member_id, student_code, student_name, unit_name, answers_json, auto_score, manual_score, total_score, max_score, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(
    test.id,
    memberId,
    code,
    studentName.trim(),
    (unitName || "").trim(),
    JSON.stringify(ans),
    autoScore,
    autoScore,
    maxScore,
    status
  );
  res.json({
    ok: true,
    autoScore,
    maxScore,
    status,
    message: hasEssay ? "\u0110\xE3 n\u1ED9p b\xE0i. Ph\u1EA7n tr\u1EAFc nghi\u1EC7m \u0111\xE3 ch\u1EA5m t\u1EF1 \u0111\u1ED9ng, ph\u1EA7n t\u1EF1 lu\u1EADn ch\u1EDD gi\xE1o vi\xEAn ch\u1EA5m." : `Ho\xE0n th\xE0nh b\xE0i ki\u1EC3m tra! \u0110i\u1EC3m \u0111\u1EA1t \u0111\u01B0\u1EE3c: ${autoScore}/${maxScore}.`
  });
});
publicAndAuthRouter.get("/public/certificates/verify/:code", (req, res) => {
  const db = getDb();
  const cert = db.prepare(`
      SELECT cert_type, recipient_name, recipient_unit, achievement_title, issued_date, verify_code, is_revoked
      FROM certificates WHERE UPPER(verify_code) = ?
    `).get(req.params.code.trim().toUpperCase());
  if (!cert) {
    res.status(404).json({ valid: false, error: "Kh\xF4ng t\xECm th\u1EA5y gi\u1EA5y ch\u1EE9ng nh\u1EADn v\u1EDBi m\xE3 x\xE1c th\u1EF1c n\xE0y." });
    return;
  }
  res.json({ valid: cert.is_revoked !== 1, certificate: cert });
});
publicAndAuthRouter.post("/public/suggestions", (req, res) => {
  const db = getDb();
  const { category, senderName, senderUnit, isAnonymous, content } = req.body;
  if (!content?.trim()) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp n\u1ED9i dung g\xF3p \xFD ho\u1EB7c \u0111\u1EC1 xu\u1EA5t." });
    return;
  }
  const anon = isAnonymous !== false;
  db.prepare(`
    INSERT INTO suggestions (category, sender_name, sender_unit, is_anonymous, content)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    (category || "\u0110\u1EC1 xu\u1EA5t ho\u1EA1t \u0111\u1ED9ng").trim(),
    anon ? "\u1EA8n danh" : (senderName || "H\u1ECDc sinh").trim(),
    anon ? "" : (senderUnit || "").trim(),
    anon ? 1 : 0,
    content.trim().slice(0, 1500)
  );
  res.json({ ok: true, message: "\u0110\xE3 ti\u1EBFp nh\u1EADn g\xF3p \xFD c\u1EE7a b\u1EA1n m\u1ED9t c\xE1ch b\u1EA3o m\u1EADt." });
});
publicAndAuthRouter.post("/public/events/:id/register", (req, res) => {
  const db = getDb();
  const eventId = Number(req.params.id);
  const { fullName, unitName, studentCode } = req.body;
  if (!fullName?.trim() || !unitName?.trim()) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp h\u1ECD t\xEAn v\xE0 Chi \u0111\u1ED9i." });
    return;
  }
  const event = db.prepare("SELECT id, max_participants FROM events WHERE id = ? AND is_public = 1").get(eventId);
  if (!event) {
    res.status(404).json({ error: "S\u1EF1 ki\u1EC7n kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const count = db.prepare("SELECT COUNT(*) as c FROM event_participants WHERE event_id = ? AND status != 'T\u1EEB ch\u1ED1i'").get(eventId).c;
  if (event.max_participants > 0 && count >= event.max_participants) {
    res.status(400).json({ error: "S\u1EF1 ki\u1EC7n \u0111\xE3 \u0111\u1EE7 s\u1ED1 l\u01B0\u1EE3ng \u0111\u0103ng k\xFD." });
    return;
  }
  let memberId = null;
  if (studentCode?.trim()) {
    const m = db.prepare("SELECT id FROM members WHERE student_code = ?").get(studentCode.trim());
    if (m) memberId = m.id;
  }
  const qrToken = generateQrToken("EV");
  db.prepare(`
    INSERT INTO event_participants (event_id, member_id, full_name, unit_name, qr_token, status)
    VALUES (?, ?, ?, ?, ?, 'Ch\u1EDD duy\u1EC7t')
  `).run(eventId, memberId, fullName.trim(), unitName.trim(), qrToken);
  res.json({ ok: true, qrToken, message: "\u0110\xE3 g\u1EEDi \u0111\u0103ng k\xFD tham gia s\u1EF1 ki\u1EC7n." });
});
publicAndAuthRouter.get("/documents/sample/:slug", (req, res) => {
  const slug = req.params.slug;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${slug}.txt"`);
  res.send(
    `LI\xCAN \u0110\u1ED8I TR\u01AF\u1EDCNG THCS H\u1EACU GIANG
T\xC0I LI\u1EC6U: ${slug.toUpperCase()}

1. Th\u1EF1c hi\u1EC7n \u0111\xFAng 7 y\xEAu c\u1EA7u \u0111\u1ED1i v\u1EDBi \u0111\u1ED9i vi\xEAn \u0110\u1ED9i TNTP H\u1ED3 Ch\xED Minh.
2. Ch\u1EA5p h\xE0nh nghi\xEAm t\xFAc n\u1EC1 n\u1EBFp, kh\u0103n qu\xE0ng \u0111\u1ECF v\xE0 c\xE1c phong tr\xE0o thi \u0111ua h\xE0ng tu\u1EA7n.
`
  );
});

// server/routes/coreAdmin.ts
var import_express2 = require("express");
var coreAdminRouter = (0, import_express2.Router)();
coreAdminRouter.use(requireAuth);
coreAdminRouter.get("/dashboard", requirePermission("dashboard", "view"), (req, res) => {
  const db = getDb();
  const currentYear = db.prepare("SELECT * FROM school_years WHERE is_current = 1 LIMIT 1").get();
  const syId = currentYear?.id ?? 1;
  const totalMembers = db.prepare("SELECT COUNT(*) as c FROM members WHERE school_year_id = ? AND status = '\u0110ang sinh ho\u1EA1t'").get(syId).c;
  const maleMembers = db.prepare("SELECT COUNT(*) as c FROM members WHERE school_year_id = ? AND status = '\u0110ang sinh ho\u1EA1t' AND gender = 'Nam'").get(syId).c;
  const femaleMembers = db.prepare("SELECT COUNT(*) as c FROM members WHERE school_year_id = ? AND status = '\u0110ang sinh ho\u1EA1t' AND gender = 'N\u1EEF'").get(syId).c;
  const totalTeams = db.prepare("SELECT COUNT(*) as c FROM teams WHERE school_year_id = ? AND is_archived = 0").get(syId).c;
  const totalUsers = db.prepare("SELECT COUNT(*) as c FROM users").get().c;
  const totalViolations = db.prepare("SELECT COUNT(*) as c FROM violations WHERE school_year_id = ? AND is_cancelled = 0").get(syId).c;
  const totalGoodDeeds = db.prepare("SELECT COUNT(*) as c FROM good_deeds WHERE school_year_id = ? AND status = '\u0110\xE3 duy\u1EC7t'").get(syId).c;
  const totalMovements = db.prepare("SELECT COUNT(*) as c FROM movements WHERE school_year_id = ?").get(syId).c;
  const totalContests = db.prepare("SELECT COUNT(*) as c FROM contests WHERE school_year_id = ?").get(syId).c;
  const activeContests = db.prepare("SELECT COUNT(*) as c FROM contests WHERE school_year_id = ? AND status IN ('\u0110ang m\u1EDF', '\u0110ang thi')").get(syId).c;
  const pendingTasks = db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status IN ('Ch\u01B0a ho\xE0n th\xE0nh', '\u0110ang th\u1EF1c hi\u1EC7n', 'Y\xEAu c\u1EA7u s\u1EEDa')").get().c;
  const pendingContent = db.prepare("SELECT COUNT(*) as c FROM posts WHERE status = 'Ch\u1EDD duy\u1EC7t'").get().c + db.prepare("SELECT COUNT(*) as c FROM congress_wishes WHERE status = 'Ch\u1EDD duy\u1EC7t'").get().c + db.prepare("SELECT COUNT(*) as c FROM contest_candidates WHERE approval_status = 'Ch\u1EDD duy\u1EC7t'").get().c;
  const currentWeek = db.prepare("SELECT * FROM school_weeks WHERE school_year_id = ? AND is_locked = 0 ORDER BY week_number ASC LIMIT 1").get(syId);
  const upcomingEvents = db.prepare("SELECT id, title, event_type, start_at, location FROM events WHERE status != '\u0110\xE3 k\u1EBFt th\xFAc' ORDER BY start_at ASC LIMIT 5").all();
  const latestNotifications = db.prepare("SELECT id, title, body, is_important, created_at FROM notifications ORDER BY id DESC LIMIT 5").all();
  const latestPub = db.prepare("SELECT title, rankings_json FROM emulation_publications WHERE school_year_id = ? AND status = '\u0110\xE3 c\xF4ng b\u1ED1' ORDER BY id DESC LIMIT 1").get(syId);
  const violationsByTeam = db.prepare(`
      SELECT t.name as teamName, COUNT(v.id) as count
      FROM teams t
      LEFT JOIN violations v ON v.team_id = t.id AND v.is_cancelled = 0 AND v.school_year_id = ?
      WHERE t.school_year_id = ? AND t.is_archived = 0
      GROUP BY t.id ORDER BY t.grade ASC, t.name ASC
    `).all(syId, syId);
  const movementStats = db.prepare(`
      SELECT m.title, COUNT(mp.id) as participants
      FROM movements m
      LEFT JOIN movement_participations mp ON mp.movement_id = m.id AND mp.status = '\u0110\xE3 duy\u1EC7t'
      WHERE m.school_year_id = ?
      GROUP BY m.id
    `).all(syId);
  res.json({
    currentYear,
    currentWeek,
    kpis: {
      totalMembers,
      maleMembers,
      femaleMembers,
      totalTeams,
      totalUsers,
      totalViolations,
      totalGoodDeeds,
      totalMovements,
      totalContests,
      activeContests,
      pendingTasks,
      pendingContent
    },
    rankings: latestPub ? JSON.parse(latestPub.rankings_json || "[]") : [],
    rankingTitle: latestPub?.title ?? "",
    upcomingEvents,
    latestNotifications,
    violationsByTeam,
    movementStats
  });
});
coreAdminRouter.get("/roles", requirePermission("accounts", "view"), (_req, res) => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM roles ORDER BY is_system DESC, id ASC").all();
  res.json({
    roles: rows.map((r) => ({ ...r, permissions: JSON.parse(r.permissions_json || "{}") }))
  });
});
coreAdminRouter.post("/roles", requirePermission("accounts", "create"), (req, res) => {
  const db = getDb();
  const { code, name, description, permissions } = req.body;
  const cleanCode = (code || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
  if (!cleanCode || !name?.trim()) {
    res.status(400).json({ error: "M\xE3 vai tr\xF2 v\xE0 t\xEAn vai tr\xF2 l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const existing = db.prepare("SELECT id FROM roles WHERE code = ?").get(cleanCode);
  if (existing) {
    res.status(409).json({ error: "M\xE3 vai tr\xF2 \u0111\xE3 t\u1ED3n t\u1EA1i." });
    return;
  }
  db.prepare("INSERT INTO roles (code, name, description, is_system, permissions_json) VALUES (?, ?, ?, 0, ?)").run(
    cleanCode,
    name.trim(),
    (description || "").trim(),
    JSON.stringify(permissions || {})
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_ROLE", "accounts", cleanCode, `T\u1EA1o vai tr\xF2 ${name}`);
  res.json({ ok: true });
});
coreAdminRouter.put("/roles/:code", requirePermission("accounts", "edit"), (req, res) => {
  const db = getDb();
  const { name, description, permissions } = req.body;
  if (req.params.code === "admin") {
    res.status(400).json({ error: "Kh\xF4ng th\u1EC3 thu h\u1EB9p quy\u1EC1n vai tr\xF2 Qu\u1EA3n tr\u1ECB t\u1ED1i cao." });
    return;
  }
  db.prepare("UPDATE roles SET name = COALESCE(?, name), description = COALESCE(?, description), permissions_json = COALESCE(?, permissions_json) WHERE code = ?").run(
    name?.trim() || null,
    description !== void 0 ? description.trim() : null,
    permissions ? JSON.stringify(permissions) : null,
    req.params.code
  );
  logAudit(db, req.authUser.id, req.authUser.username, "UPDATE_ROLE", "accounts", req.params.code, "C\u1EADp nh\u1EADt ph\xE2n quy\u1EC1n vai tr\xF2");
  res.json({ ok: true });
});
coreAdminRouter.get("/users", requirePermission("accounts", "view"), (_req, res) => {
  const db = getDb();
  const users = db.prepare(`
      SELECT u.id, u.username, u.full_name, u.title, u.email, u.primary_role_code,
             u.extra_roles_json, u.custom_permissions_json, u.assigned_team_id,
             u.assigned_contest_ids_json, u.is_locked, u.must_change_password,
             u.last_login_at, u.created_at, r.name as role_name, t.name as team_name
      FROM users u
      LEFT JOIN roles r ON r.code = u.primary_role_code
      LEFT JOIN teams t ON t.id = u.assigned_team_id
      ORDER BY u.id ASC
    `).all();
  const sessionCounts = db.prepare("SELECT user_id, COUNT(*) as active_sessions FROM sessions WHERE revoked = 0 AND datetime(expires_at) > datetime('now') GROUP BY user_id").all();
  const scMap = new Map(sessionCounts.map((s) => [s.user_id, s.active_sessions]));
  res.json({
    users: users.map((u) => ({
      ...u,
      extraRoles: JSON.parse(String(u.extra_roles_json || "[]")),
      customPermissions: JSON.parse(String(u.custom_permissions_json || "{}")),
      assignedContestIds: JSON.parse(String(u.assigned_contest_ids_json || "[]")),
      activeSessions: scMap.get(Number(u.id)) ?? 0
    }))
  });
});
coreAdminRouter.post("/users", requirePermission("accounts", "create"), (req, res) => {
  const db = getDb();
  const {
    username,
    password,
    fullName,
    title,
    email,
    primaryRoleCode,
    extraRoles,
    customPermissions,
    assignedTeamId,
    assignedContestIds
  } = req.body;
  const uname = (username || "").trim().toLowerCase();
  if (!uname || !password || password.length < 4 || !fullName?.trim() || !primaryRoleCode) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp t\xEAn \u0111\u0103ng nh\u1EADp, m\u1EADt kh\u1EA9u (>=4 k\xFD t\u1EF1), h\u1ECD t\xEAn v\xE0 vai tr\xF2." });
    return;
  }
  const dup = db.prepare("SELECT id FROM users WHERE username = ?").get(uname);
  if (dup) {
    res.status(409).json({ error: `T\xEAn \u0111\u0103ng nh\u1EADp "${uname}" \u0111\xE3 t\u1ED3n t\u1EA1i.` });
    return;
  }
  const resIns = db.prepare(`
      INSERT INTO users (username, password_hash, full_name, title, email, primary_role_code,
                         extra_roles_json, custom_permissions_json, assigned_team_id, assigned_contest_ids_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    uname,
    hashPassword(password),
    fullName.trim(),
    (title || "").trim(),
    (email || "").trim(),
    primaryRoleCode,
    JSON.stringify(extraRoles || []),
    JSON.stringify(customPermissions || {}),
    assignedTeamId || null,
    JSON.stringify(assignedContestIds || [])
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_USER", "accounts", Number(resIns.lastInsertRowid), `T\u1EA1o t\xE0i kho\u1EA3n ${uname} (${primaryRoleCode})`);
  res.json({ ok: true, id: Number(resIns.lastInsertRowid) });
});
coreAdminRouter.post("/users/batch", requirePermission("accounts", "create"), (req, res) => {
  const db = getDb();
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "Danh s\xE1ch t\xE0i kho\u1EA3n tr\u1ED1ng." });
    return;
  }
  let created = 0;
  const skipped = [];
  const stmt = db.prepare(`
    INSERT INTO users (username, password_hash, full_name, title, primary_role_code, assigned_team_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const item of items) {
    const uname = (item.username || "").trim().toLowerCase();
    if (!uname || !item.password || !item.fullName) {
      skipped.push(uname || "(thi\u1EBFu th\xF4ng tin)");
      continue;
    }
    const exists = db.prepare("SELECT id FROM users WHERE username = ?").get(uname);
    if (exists) {
      skipped.push(uname);
      continue;
    }
    stmt.run(
      uname,
      hashPassword(item.password),
      item.fullName.trim(),
      (item.title || "").trim(),
      item.primaryRoleCode || "chidoitruong",
      item.assignedTeamId || null
    );
    created++;
  }
  logAudit(db, req.authUser.id, req.authUser.username, "BATCH_CREATE_USERS", "accounts", "batch", `T\u1EA1o h\xE0ng lo\u1EA1t ${created} t\xE0i kho\u1EA3n`);
  res.json({ ok: true, created, skipped });
});
coreAdminRouter.put("/users/:id", requirePermission("accounts", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const {
    fullName,
    title,
    email,
    primaryRoleCode,
    extraRoles,
    customPermissions,
    assignedTeamId,
    assignedContestIds
  } = req.body;
  db.prepare(`
    UPDATE users SET
      full_name = COALESCE(?, full_name),
      title = COALESCE(?, title),
      email = COALESCE(?, email),
      primary_role_code = COALESCE(?, primary_role_code),
      extra_roles_json = COALESCE(?, extra_roles_json),
      custom_permissions_json = COALESCE(?, custom_permissions_json),
      assigned_team_id = ?,
      assigned_contest_ids_json = COALESCE(?, assigned_contest_ids_json)
    WHERE id = ?
  `).run(
    fullName?.trim() || null,
    title !== void 0 ? title.trim() : null,
    email !== void 0 ? email.trim() : null,
    primaryRoleCode || null,
    extraRoles ? JSON.stringify(extraRoles) : null,
    customPermissions ? JSON.stringify(customPermissions) : null,
    assignedTeamId !== void 0 ? assignedTeamId : null,
    assignedContestIds ? JSON.stringify(assignedContestIds) : null,
    id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "UPDATE_USER", "accounts", id, "C\u1EADp nh\u1EADt th\xF4ng tin & ph\xE2n quy\u1EC1n t\xE0i kho\u1EA3n");
  res.json({ ok: true });
});
coreAdminRouter.post("/users/:id/reset-password", requirePermission("accounts", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 4) {
    res.status(400).json({ error: "M\u1EADt kh\u1EA9u m\u1EDBi t\u1ED1i thi\u1EC3u 4 k\xFD t\u1EF1." });
    return;
  }
  db.prepare("UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?").run(
    hashPassword(newPassword),
    id
  );
  db.prepare("UPDATE sessions SET revoked = 1 WHERE user_id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "RESET_PASSWORD", "accounts", id, "\u0110\u1EB7t l\u1EA1i m\u1EADt kh\u1EA9u & thu h\u1ED3i phi\xEAn");
  res.json({ ok: true });
});
coreAdminRouter.post("/users/:id/lock", requirePermission("accounts", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  if (id === req.authUser.id) {
    res.status(400).json({ error: "Kh\xF4ng th\u1EC3 t\u1EF1 kh\xF3a t\xE0i kho\u1EA3n \u0111ang \u0111\u0103ng nh\u1EADp." });
    return;
  }
  const { locked } = req.body;
  const val = locked ? 1 : 0;
  db.prepare("UPDATE users SET is_locked = ? WHERE id = ?").run(val, id);
  if (val === 1) {
    db.prepare("UPDATE sessions SET revoked = 1 WHERE user_id = ?").run(id);
  }
  logAudit(db, req.authUser.id, req.authUser.username, val ? "LOCK_USER" : "UNLOCK_USER", "accounts", id, val ? "Kh\xF3a t\xE0i kho\u1EA3n" : "M\u1EDF kh\xF3a t\xE0i kho\u1EA3n");
  res.json({ ok: true });
});
coreAdminRouter.post("/users/:id/revoke-sessions", requirePermission("accounts", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare("UPDATE sessions SET revoked = 1 WHERE user_id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "REVOKE_SESSIONS", "accounts", id, "Thu h\u1ED3i to\xE0n b\u1ED9 phi\xEAn \u0111\u0103ng nh\u1EADp");
  res.json({ ok: true });
});
coreAdminRouter.delete("/users/:id", requirePermission("accounts", "delete"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  if (id === req.authUser.id) {
    res.status(400).json({ error: "Kh\xF4ng th\u1EC3 t\u1EF1 x\xF3a ch\xEDnh m\xECnh." });
    return;
  }
  const target = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!target) {
    res.status(404).json({ error: "T\xE0i kho\u1EA3n kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  db.prepare("DELETE FROM users WHERE id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "DELETE_USER", "accounts", id, `X\xF3a t\xE0i kho\u1EA3n ${String(target.username)}`);
  res.json({ ok: true });
});
coreAdminRouter.get("/login-logs", requirePermission("accounts", "view"), (_req, res) => {
  const db = getDb();
  const logs = db.prepare("SELECT * FROM login_logs ORDER BY id DESC LIMIT 100").all();
  res.json({ logs });
});
coreAdminRouter.get("/school-years", (_req, res) => {
  const db = getDb();
  const years = db.prepare("SELECT * FROM school_years ORDER BY is_current DESC, id DESC").all();
  const weeks = db.prepare("SELECT * FROM school_weeks ORDER BY school_year_id DESC, week_number ASC").all();
  res.json({ years, weeks });
});
coreAdminRouter.post("/school-years", requirePermission("school_years", "create"), (req, res) => {
  const db = getDb();
  const { name, theme, startDate, endDate, totalWeeks } = req.body;
  if (!name?.trim() || !startDate || !endDate) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp t\xEAn n\u0103m h\u1ECDc, ng\xE0y khai gi\u1EA3ng v\xE0 b\u1EBF gi\u1EA3ng." });
    return;
  }
  const resIns = db.prepare("INSERT INTO school_years (name, theme, start_date, end_date, is_current, is_archived) VALUES (?, ?, ?, ?, 0, 0)").run(name.trim(), (theme || "").trim(), startDate, endDate);
  const syId = Number(resIns.lastInsertRowid);
  const weeksCount = Math.min(40, Math.max(1, Number(totalWeeks) || 35));
  const base = /* @__PURE__ */ new Date(`${startDate}T00:00:00Z`);
  const insertWeek = db.prepare(`
    INSERT INTO school_weeks (school_year_id, semester, week_number, name, start_date, end_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (let w = 1; w <= weeksCount; w++) {
    const s = new Date(base.getTime() + (w - 1) * 7 * 864e5);
    const e = new Date(s.getTime() + 5 * 864e5);
    insertWeek.run(syId, w <= Math.ceil(weeksCount / 2) ? 1 : 2, w, `Tu\u1EA7n ${w}`, s.toISOString().slice(0, 10), e.toISOString().slice(0, 10));
  }
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_SCHOOL_YEAR", "school_years", syId, `T\u1EA1o n\u0103m h\u1ECDc ${name}`);
  res.json({ ok: true, id: syId });
});
coreAdminRouter.post("/school-years/:id/activate", requirePermission("school_years", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare("UPDATE school_years SET is_current = 0").run();
  db.prepare("UPDATE school_years SET is_current = 1, is_archived = 0 WHERE id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "ACTIVATE_YEAR", "school_years", id, "Ch\u1ECDn n\u0103m h\u1ECDc hi\u1EC7n h\xE0nh");
  res.json({ ok: true });
});
coreAdminRouter.post("/school-weeks/:id/toggle-holiday", requirePermission("school_years", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const week = db.prepare("SELECT is_holiday FROM school_weeks WHERE id = ?").get(id);
  if (!week) {
    res.status(404).json({ error: "Tu\u1EA7n kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  db.prepare("UPDATE school_weeks SET is_holiday = ? WHERE id = ?").run(week.is_holiday ? 0 : 1, id);
  logAudit(db, req.authUser.id, req.authUser.username, "TOGGLE_HOLIDAY", "school_years", id, "\u0110\u1ED5i tr\u1EA1ng th\xE1i tu\u1EA7n ngh\u1EC9 l\u1EC5");
  res.json({ ok: true });
});
coreAdminRouter.get("/teams", (req, res) => {
  const db = getDb();
  const yearId = Number(req.query.schoolYearId) || (db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get()?.id ?? 1);
  const teams = db.prepare(`
      SELECT t.*,
        (SELECT COUNT(*) FROM members m WHERE m.team_id = t.id AND m.status = '\u0110ang sinh ho\u1EA1t') as member_count
      FROM teams t
      WHERE t.school_year_id = ? AND t.is_archived = 0
      ORDER BY t.grade ASC, t.name ASC
    `).all(yearId);
  res.json({ teams });
});
coreAdminRouter.post("/teams", requirePermission("teams", "create"), (req, res) => {
  const db = getDb();
  const { schoolYearId, name, grade, emulationGroup, classType, gvcnName, leaderName, targetSize } = req.body;
  const syId = schoolYearId || db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get().id;
  if (!name?.trim() || !grade) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp t\xEAn Chi \u0111\u1ED9i v\xE0 kh\u1ED1i l\u1EDBp." });
    return;
  }
  const resIns = db.prepare(`
      INSERT INTO teams (school_year_id, name, grade, emulation_group, class_type, gvcn_name, leader_name, target_size)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    syId,
    name.trim(),
    Number(grade),
    emulationGroup || "\u0110\u1EA1i tr\xE0",
    classType || "\u0110\u1EA1i tr\xE0",
    (gvcnName || "").trim(),
    (leaderName || "").trim(),
    Number(targetSize) || 40
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_TEAM", "teams", Number(resIns.lastInsertRowid), `T\u1EA1o Chi \u0111\u1ED9i ${name}`);
  res.json({ ok: true, id: Number(resIns.lastInsertRowid) });
});
coreAdminRouter.put("/teams/:id", requirePermission("teams", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { name, grade, emulationGroup, classType, gvcnName, leaderName, targetSize } = req.body;
  db.prepare(`
    UPDATE teams SET
      name = COALESCE(?, name),
      grade = COALESCE(?, grade),
      emulation_group = COALESCE(?, emulation_group),
      class_type = COALESCE(?, class_type),
      gvcn_name = COALESCE(?, gvcn_name),
      leader_name = COALESCE(?, leader_name),
      target_size = COALESCE(?, target_size)
    WHERE id = ?
  `).run(
    name?.trim() || null,
    grade ? Number(grade) : null,
    emulationGroup || null,
    classType || null,
    gvcnName !== void 0 ? gvcnName.trim() : null,
    leaderName !== void 0 ? leaderName.trim() : null,
    targetSize ? Number(targetSize) : null,
    id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "UPDATE_TEAM", "teams", id, "C\u1EADp nh\u1EADt Chi \u0111\u1ED9i");
  res.json({ ok: true });
});
coreAdminRouter.delete("/teams/:id", requirePermission("teams", "delete"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db.prepare("SELECT * FROM teams WHERE id = ?").get(id);
  if (!row) {
    res.status(404).json({ error: "Chi \u0111\u1ED9i kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  db.prepare("INSERT INTO trash_items (table_name, record_id, label, payload_json, deleted_by) VALUES (?, ?, ?, ?, ?)").run(
    "teams",
    String(id),
    `Chi \u0111\u1ED9i ${String(row.name)}`,
    JSON.stringify(row),
    req.authUser.username
  );
  db.prepare("UPDATE teams SET is_archived = 1 WHERE id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "ARCHIVE_TEAM", "teams", id, `L\u01B0u tr\u1EEF Chi \u0111\u1ED9i ${String(row.name)}`);
  res.json({ ok: true });
});
coreAdminRouter.post("/teams/promote", requirePermission("teams", "edit"), (req, res) => {
  const db = getDb();
  const { fromYearId, toYearId } = req.body;
  if (!fromYearId || !toYearId || fromYearId === toYearId) {
    res.status(400).json({ error: "Vui l\xF2ng ch\u1ECDn n\u0103m h\u1ECDc ngu\u1ED3n v\xE0 n\u0103m h\u1ECDc \u0111\xEDch h\u1EE3p l\u1EC7." });
    return;
  }
  const oldTeams = db.prepare("SELECT * FROM teams WHERE school_year_id = ? AND is_archived = 0").all(fromYearId);
  let promoted = 0;
  let graduated = 0;
  for (const t of oldTeams) {
    if (t.grade >= 9) {
      const r = db.prepare("UPDATE members SET status = '\u0110\xE3 t\u1ED1t nghi\u1EC7p' WHERE team_id = ? AND status = '\u0110ang sinh ho\u1EA1t'").run(t.id);
      graduated += Number(r.changes);
    } else {
      const newGrade = t.grade + 1;
      const newName = t.name.replace(/^[6789]/, String(newGrade));
      const existing = db.prepare("SELECT id FROM teams WHERE school_year_id = ? AND name = ?").get(toYearId, newName);
      const newTeamId = existing ? existing.id : Number(
        db.prepare("INSERT INTO teams (school_year_id, name, grade, emulation_group, class_type) VALUES (?, ?, ?, ?, ?)").run(toYearId, newName, newGrade, t.emulation_group, t.class_type).lastInsertRowid
      );
      const r = db.prepare("UPDATE members SET school_year_id = ?, team_id = ? WHERE team_id = ? AND status = '\u0110ang sinh ho\u1EA1t'").run(toYearId, newTeamId, t.id);
      promoted += Number(r.changes);
    }
  }
  logAudit(db, req.authUser.id, req.authUser.username, "PROMOTE_MEMBERS", "teams", toYearId, `L\xEAn l\u1EDBp ${promoted} \u0111\u1ED9i vi\xEAn, t\u1ED1t nghi\u1EC7p ${graduated}`);
  res.json({ ok: true, promoted, graduated });
});
coreAdminRouter.get("/members", (req, res) => {
  const db = getDb();
  const canViewAll = hasPermission(req.authUser, "members", "view") || hasPermission(req.authUser, "violations_individual", "create") || hasPermission(req.authUser, "contests", "view") || hasPermission(req.authUser, "congress", "view");
  if (!canViewAll && req.authUser?.primaryRoleCode !== "gvcn") {
    res.status(403).json({ error: "Kh\xF4ng c\xF3 quy\u1EC1n xem danh s\xE1ch \u0111\u1ED9i vi\xEAn." });
    return;
  }
  const teamIdFilter = Number(req.query.teamId) || 0;
  const search = String(req.query.q || "").trim().toLowerCase();
  let sql = `
    SELECT m.*, t.name as team_name, t.grade
    FROM members m
    LEFT JOIN teams t ON t.id = m.team_id
    WHERE 1=1
  `;
  const params = [];
  if (!canViewAll && req.authUser?.assignedTeamId) {
    sql += " AND m.team_id = ?";
    params.push(req.authUser.assignedTeamId);
  } else if (teamIdFilter) {
    sql += " AND m.team_id = ?";
    params.push(teamIdFilter);
  }
  if (search) {
    sql += " AND (LOWER(m.full_name) LIKE ? OR LOWER(m.student_code) LIKE ?)";
    params.push(`%${search}%`, `%${search}%`);
  }
  sql += " ORDER BY t.grade ASC, t.name ASC, m.full_name ASC LIMIT 500";
  const members = db.prepare(sql).all(...params);
  res.json({ members });
});
coreAdminRouter.post("/members", requirePermission("members", "create"), (req, res) => {
  const db = getDb();
  const { studentCode, fullName, dob, gender, teamId, position, joinDate, status } = req.body;
  const code = (studentCode || "").trim().toUpperCase();
  if (!code || !fullName?.trim() || !teamId) {
    res.status(400).json({ error: "M\xE3 h\u1ECDc sinh, h\u1ECD t\xEAn v\xE0 Chi \u0111\u1ED9i l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const dup = db.prepare("SELECT id FROM members WHERE UPPER(student_code) = ?").get(code);
  if (dup) {
    res.status(409).json({ error: `Tr\xF9ng m\xE3 h\u1ECDc sinh: ${code} \u0111\xE3 t\u1ED3n t\u1EA1i trong h\u1EC7 th\u1ED1ng.` });
    return;
  }
  const team = db.prepare("SELECT school_year_id FROM teams WHERE id = ?").get(teamId);
  if (!team) {
    res.status(400).json({ error: "Chi \u0111\u1ED9i kh\xF4ng h\u1EE3p l\u1EC7." });
    return;
  }
  const resIns = db.prepare(`
      INSERT INTO members (school_year_id, team_id, student_code, full_name, dob, gender, position, join_date, status, qr_token)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    team.school_year_id,
    teamId,
    code,
    fullName.trim(),
    dob || "",
    gender === "N\u1EEF" ? "N\u1EEF" : "Nam",
    position || "\u0110\u1ED9i vi\xEAn",
    joinDate || "",
    status || "\u0110ang sinh ho\u1EA1t",
    generateQrToken("DV")
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_MEMBER", "members", Number(resIns.lastInsertRowid), `Th\xEAm \u0111\u1ED9i vi\xEAn ${fullName} (${code})`);
  res.json({ ok: true, id: Number(resIns.lastInsertRowid) });
});
coreAdminRouter.post("/members/batch", requirePermission("members", "create"), (req, res) => {
  const db = getDb();
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "D\u1EEF li\u1EC7u nh\u1EADp Excel tr\u1ED1ng." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  const allTeams = db.prepare("SELECT id, name FROM teams WHERE school_year_id = ?").all(sy.id);
  const teamMap = new Map(allTeams.map((t) => [t.name.toUpperCase(), t.id]));
  let imported = 0;
  const duplicates = [];
  const errors = [];
  const insertStmt = db.prepare(`
    INSERT INTO members (school_year_id, team_id, student_code, full_name, dob, gender, position, join_date, status, qr_token)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, '\u0110ang sinh ho\u1EA1t', ?)
  `);
  for (const row of items) {
    const code = String(row.studentCode || "").trim().toUpperCase();
    const name = String(row.fullName || "").trim();
    const tId = teamMap.get(String(row.teamName || "").trim().toUpperCase());
    if (!code || !name || !tId) {
      errors.push(`${code || name}: thi\u1EBFu th\xF4ng tin ho\u1EB7c kh\xF4ng t\xECm th\u1EA5y Chi \u0111\u1ED9i "${row.teamName}"`);
      continue;
    }
    const dup = db.prepare("SELECT id FROM members WHERE UPPER(student_code) = ?").get(code);
    if (dup) {
      duplicates.push(code);
      continue;
    }
    insertStmt.run(
      sy.id,
      tId,
      code,
      name,
      row.dob || "",
      row.gender === "N\u1EEF" ? "N\u1EEF" : "Nam",
      row.position || "\u0110\u1ED9i vi\xEAn",
      row.joinDate || "",
      generateQrToken("DV")
    );
    imported++;
  }
  logAudit(db, req.authUser.id, req.authUser.username, "IMPORT_MEMBERS", "members", "excel", `Nh\u1EADp ${imported} \u0111\u1ED9i vi\xEAn t\u1EEB Excel`);
  res.json({ ok: true, imported, duplicates, errors });
});
coreAdminRouter.put("/members/:id", requirePermission("members", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { fullName, dob, gender, teamId, position, joinDate, status } = req.body;
  db.prepare(`
    UPDATE members SET
      full_name = COALESCE(?, full_name),
      dob = COALESCE(?, dob),
      gender = COALESCE(?, gender),
      team_id = COALESCE(?, team_id),
      position = COALESCE(?, position),
      join_date = COALESCE(?, join_date),
      status = COALESCE(?, status)
    WHERE id = ?
  `).run(
    fullName?.trim() || null,
    dob !== void 0 ? dob : null,
    gender || null,
    teamId || null,
    position || null,
    joinDate !== void 0 ? joinDate : null,
    status || null,
    id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "UPDATE_MEMBER", "members", id, "C\u1EADp nh\u1EADt h\u1ED3 s\u01A1 \u0111\u1ED9i vi\xEAn");
  res.json({ ok: true });
});
coreAdminRouter.delete("/members/:id", requirePermission("members", "delete"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db.prepare("SELECT * FROM members WHERE id = ?").get(id);
  if (!row) {
    res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y \u0111\u1ED9i vi\xEAn." });
    return;
  }
  db.prepare("INSERT INTO trash_items (table_name, record_id, label, payload_json, deleted_by) VALUES (?, ?, ?, ?, ?)").run(
    "members",
    String(id),
    `${String(row.full_name)} (${String(row.student_code)})`,
    JSON.stringify(row),
    req.authUser.username
  );
  db.prepare("DELETE FROM members WHERE id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "DELETE_MEMBER", "members", id, `X\xF3a \u0111\u1ED9i vi\xEAn ${String(row.full_name)}`);
  res.json({ ok: true });
});
coreAdminRouter.get("/members/:id/profile", requirePermission("members", "view"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const member = db.prepare("SELECT m.*, t.name as team_name, t.grade FROM members m LEFT JOIN teams t ON t.id = m.team_id WHERE m.id = ?").get(id);
  if (!member) {
    res.status(404).json({ error: "\u0110\u1ED9i vi\xEAn kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const goodDeeds = db.prepare("SELECT * FROM good_deeds WHERE member_id = ? ORDER BY id DESC").all(id);
  const certificates = db.prepare("SELECT * FROM certificates WHERE member_id = ? AND is_revoked = 0 ORDER BY id DESC").all(id);
  const training = db.prepare(`
      SELECT tr.*, sb.name as badge_name, sb.level
      FROM member_training_records tr
      JOIN specialist_badges sb ON sb.id = tr.badge_id
      WHERE tr.member_id = ?
    `).all(id);
  const contests = db.prepare(`
      SELECT cc.sbd, cc.prize, cc.final_score, c.title as contest_title
      FROM contest_candidates cc
      JOIN contests c ON c.id = cc.contest_id
      WHERE cc.member_id = ?
    `).all(id);
  res.json({ member, goodDeeds, certificates, training, contests });
});
coreAdminRouter.get("/settings", requirePermission("system_config", "view"), (_req, res) => {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM system_settings").all();
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});
coreAdminRouter.put("/settings", requirePermission("system_config", "edit"), (req, res) => {
  const db = getDb();
  const { settings } = req.body;
  if (!settings) {
    res.status(400).json({ error: "Thi\u1EBFu d\u1EEF li\u1EC7u c\u1EA5u h\xECnh." });
    return;
  }
  const stmt = db.prepare(`
    INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  for (const [k, v] of Object.entries(settings)) {
    stmt.run(k, String(v));
  }
  logAudit(db, req.authUser.id, req.authUser.username, "UPDATE_SETTINGS", "system_config", "settings", "C\u1EADp nh\u1EADt c\u1EA5u h\xECnh website & thi \u0111ua");
  res.json({ ok: true });
});
coreAdminRouter.get("/posts", requirePermission("cms_publish", "view"), (_req, res) => {
  const db = getDb();
  res.json({ posts: db.prepare("SELECT * FROM posts ORDER BY id DESC").all() });
});
coreAdminRouter.post("/posts", requirePermission("cms_publish", "create"), (req, res) => {
  const db = getDb();
  const { postType, category, title, summary, content, coverUrl, attachmentUrl, isPinned, status, scheduledAt } = req.body;
  if (!title?.trim() || !content?.trim()) {
    res.status(400).json({ error: "Ti\xEAu \u0111\u1EC1 v\xE0 n\u1ED9i dung l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const st = status || "\u0110\xE3 c\xF4ng b\u1ED1";
  const pubAt = st === "\u0110\xE3 c\xF4ng b\u1ED1" ? (/* @__PURE__ */ new Date()).toISOString() : null;
  const r = db.prepare(`
      INSERT INTO posts (post_type, category, title, summary, content, cover_url, attachment_url, is_pinned, status, scheduled_at, published_at, author_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    postType === "Th\xF4ng b\xE1o" ? "Th\xF4ng b\xE1o" : "Tin t\u1EE9c",
    category || "Ho\u1EA1t \u0111\u1ED9ng Li\xEAn \u0111\u1ED9i",
    title.trim(),
    (summary || "").trim(),
    content.trim(),
    (coverUrl || "").trim(),
    (attachmentUrl || "").trim(),
    isPinned ? 1 : 0,
    st,
    scheduledAt || null,
    pubAt,
    req.authUser.username
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_POST", "cms_publish", Number(r.lastInsertRowid), `T\u1EA1o b\xE0i ${title}`);
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});
coreAdminRouter.put("/posts/:id", requirePermission("cms_publish", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { postType, category, title, summary, content, coverUrl, isPinned, status, scheduledAt } = req.body;
  const pubAt = status === "\u0110\xE3 c\xF4ng b\u1ED1" ? (/* @__PURE__ */ new Date()).toISOString() : null;
  db.prepare(`
    UPDATE posts SET
      post_type = COALESCE(?, post_type),
      category = COALESCE(?, category),
      title = COALESCE(?, title),
      summary = COALESCE(?, summary),
      content = COALESCE(?, content),
      cover_url = COALESCE(?, cover_url),
      is_pinned = COALESCE(?, is_pinned),
      status = COALESCE(?, status),
      scheduled_at = ?,
      published_at = COALESCE(?, published_at)
    WHERE id = ?
  `).run(
    postType || null,
    category || null,
    title?.trim() || null,
    summary !== void 0 ? summary.trim() : null,
    content?.trim() || null,
    coverUrl !== void 0 ? coverUrl.trim() : null,
    isPinned !== void 0 ? isPinned ? 1 : 0 : null,
    status || null,
    scheduledAt || null,
    pubAt,
    id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "UPDATE_POST", "cms_publish", id, `C\u1EADp nh\u1EADt b\xE0i vi\u1EBFt (${status || "edit"})`);
  res.json({ ok: true });
});
coreAdminRouter.delete("/posts/:id", requirePermission("cms_publish", "delete"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare("DELETE FROM posts WHERE id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "DELETE_POST", "cms_publish", id, "X\xF3a b\xE0i vi\u1EBFt");
  res.json({ ok: true });
});
coreAdminRouter.get("/documents", requirePermission("documents", "view"), (_req, res) => {
  const db = getDb();
  res.json({ documents: db.prepare("SELECT * FROM documents ORDER BY id DESC").all() });
});
coreAdminRouter.post("/documents", requirePermission("documents", "create"), (req, res) => {
  const db = getDb();
  const { folder, title, docType, fileUrl, description, visibility } = req.body;
  if (!title?.trim()) {
    res.status(400).json({ error: "T\xEAn t\xE0i li\u1EC7u l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const r = db.prepare("INSERT INTO documents (folder, title, doc_type, file_url, description, visibility, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    folder || "V\u0103n b\u1EA3n Li\xEAn \u0111\u1ED9i",
    title.trim(),
    docType || "PDF",
    fileUrl || "/api/documents/sample/van-ban-doi",
    description || "",
    visibility === "N\u1ED9i b\u1ED9" ? "N\u1ED9i b\u1ED9" : "C\xF4ng khai",
    req.authUser.id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_DOCUMENT", "documents", Number(r.lastInsertRowid), `Th\xEAm t\xE0i li\u1EC7u ${title}`);
  res.json({ ok: true });
});
coreAdminRouter.delete("/documents/:id", requirePermission("documents", "delete"), (req, res) => {
  const db = getDb();
  db.prepare("DELETE FROM documents WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});
coreAdminRouter.post("/media", requirePermission("cms_publish", "create"), (req, res) => {
  const db = getDb();
  const { albumName, mediaType, title, url } = req.body;
  if (!title?.trim() || !url?.trim()) {
    res.status(400).json({ error: "Ti\xEAu \u0111\u1EC1 v\xE0 \u0111\u01B0\u1EDDng d\u1EABn h\xECnh \u1EA3nh/video l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare("INSERT INTO media_items (album_name, media_type, title, url) VALUES (?, ?, ?, ?)").run(
    albumName || "Ho\u1EA1t \u0111\u1ED9ng ti\xEAu bi\u1EC3u",
    mediaType === "video" ? "video" : "image",
    title.trim(),
    url.trim()
  );
  res.json({ ok: true });
});
coreAdminRouter.get("/notifications", (req, res) => {
  const db = getDb();
  const u = req.authUser;
  const all = db.prepare("SELECT * FROM notifications ORDER BY id DESC LIMIT 60").all();
  const reads = new Set(
    db.prepare("SELECT notification_id FROM notification_reads WHERE user_id = ?").all(u.id).map(
      (r) => r.notification_id
    )
  );
  const filtered = all.filter((n) => {
    if (u.primaryRoleCode === "admin") return true;
    if (n.target_scope === "all") return true;
    if (n.target_scope === "role") return n.target_value === u.primaryRoleCode || u.extraRoleCodes.includes(n.target_value);
    if (n.target_scope === "team") return String(u.assignedTeamId ?? "") === n.target_value;
    if (n.target_scope === "user") return String(u.id) === n.target_value;
    return false;
  });
  res.json({
    notifications: filtered.map((n) => ({ ...n, isRead: reads.has(n.id) }))
  });
});
coreAdminRouter.post("/notifications", requirePermission("notifications", "create"), (req, res) => {
  const db = getDb();
  const { title, body, targetScope, targetValue, isImportant } = req.body;
  if (!title?.trim() || !body?.trim()) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp ti\xEAu \u0111\u1EC1 v\xE0 n\u1ED9i dung th\xF4ng b\xE1o." });
    return;
  }
  db.prepare("INSERT INTO notifications (title, body, target_scope, target_value, is_important, created_by) VALUES (?, ?, ?, ?, ?, ?)").run(
    title.trim(),
    body.trim(),
    targetScope || "all",
    targetValue || "",
    isImportant ? 1 : 0,
    req.authUser.id
  );
  res.json({ ok: true });
});
coreAdminRouter.post("/notifications/:id/read", (req, res) => {
  const db = getDb();
  db.prepare("INSERT OR IGNORE INTO notification_reads (notification_id, user_id) VALUES (?, ?)").run(
    Number(req.params.id),
    req.authUser.id
  );
  res.json({ ok: true });
});
coreAdminRouter.get("/audit-logs", requirePermission("backup_logs", "view"), (_req, res) => {
  const db = getDb();
  res.json({ logs: db.prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150").all() });
});
coreAdminRouter.get("/trash", requirePermission("backup_logs", "view"), (_req, res) => {
  const db = getDb();
  res.json({ items: db.prepare("SELECT * FROM trash_items ORDER BY id DESC LIMIT 100").all() });
});
coreAdminRouter.post("/trash/:id/restore", requirePermission("backup_logs", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const item = db.prepare("SELECT * FROM trash_items WHERE id = ?").get(id);
  if (!item) {
    res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y b\u1EA3n ghi trong th\xF9ng r\xE1c." });
    return;
  }
  const payload = JSON.parse(item.payload_json);
  if (item.table_name === "teams") {
    db.prepare("UPDATE teams SET is_archived = 0 WHERE id = ?").run(Number(item.record_id));
  } else if (item.table_name === "members") {
    db.prepare(`
      INSERT OR IGNORE INTO members (id, school_year_id, team_id, student_code, full_name, dob, gender, position, join_date, status, qr_token)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      Number(payload.id),
      Number(payload.school_year_id),
      Number(payload.team_id),
      String(payload.student_code || ""),
      String(payload.full_name || ""),
      String(payload.dob || ""),
      String(payload.gender || "Nam"),
      String(payload.position || "\u0110\u1ED9i vi\xEAn"),
      String(payload.join_date || ""),
      String(payload.status || "\u0110ang sinh ho\u1EA1t"),
      String(payload.qr_token || generateQrToken("DV"))
    );
  }
  db.prepare("DELETE FROM trash_items WHERE id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "RESTORE_TRASH", "backup_logs", item.record_id, `Kh\xF4i ph\u1EE5c ${item.label}`);
  res.json({ ok: true });
});
coreAdminRouter.get("/backup", requirePermission("backup_logs", "export"), (_req, res) => {
  const db = getDb();
  const snapshot = {
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    system_settings: db.prepare("SELECT * FROM system_settings").all(),
    school_years: db.prepare("SELECT * FROM school_years").all(),
    school_weeks: db.prepare("SELECT * FROM school_weeks").all(),
    teams: db.prepare("SELECT * FROM teams").all(),
    members: db.prepare("SELECT * FROM members").all(),
    violation_types: db.prepare("SELECT * FROM violation_types").all(),
    violations: db.prepare("SELECT * FROM violations").all(),
    good_deeds: db.prepare("SELECT * FROM good_deeds").all(),
    movements: db.prepare("SELECT * FROM movements").all(),
    emulation_entries: db.prepare("SELECT * FROM emulation_entries").all(),
    emulation_publications: db.prepare("SELECT * FROM emulation_publications").all(),
    contests: db.prepare("SELECT * FROM contests").all(),
    contest_candidates: db.prepare("SELECT * FROM contest_candidates").all(),
    congresses: db.prepare("SELECT * FROM congresses").all(),
    congress_delegates: db.prepare("SELECT * FROM congress_delegates").all(),
    posts: db.prepare("SELECT * FROM posts").all()
  };
  res.json(snapshot);
});

// server/routes/operations.ts
var import_express3 = require("express");

// src/utils/emulation.ts
var DEFAULT_EMULATION_CONFIG = {
  baseScore: 0,
  soDauBaiWeight: 1,
  violationWeight: 1,
  goodDeedWeight: 1,
  movementWeight: 1,
  flagCount: 3,
  thresholds: {
    xuatSac: 9,
    tot: 7,
    dat: 5
  }
};
function sumDeduplicated(items, getValue) {
  const seen = /* @__PURE__ */ new Set();
  let total = 0;
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    total += Number(getValue(item)) || 0;
  }
  return Math.round(total * 100) / 100;
}
function classifyScore(score, thresholds = DEFAULT_EMULATION_CONFIG.thresholds) {
  if (score >= thresholds.xuatSac) return "Xu\u1EA5t s\u1EAFc";
  if (score >= thresholds.tot) return "T\u1ED1t";
  if (score >= thresholds.dat) return "\u0110\u1EA1t";
  return "Ch\u01B0a \u0111\u1EA1t";
}
function computeWeeklyRankings(inputs, config = DEFAULT_EMULATION_CONFIG) {
  const computed = inputs.map((item) => {
    const groupCfg = config.groupFormulas?.[item.emulationGroup];
    const base = groupCfg ? groupCfg.baseScore : config.baseScore;
    const sdbWeight = groupCfg ? groupCfg.soDauBaiWeight : config.soDauBaiWeight;
    const violationDeduction = sumDeduplicated(item.violationRecords, (v) => v.deductedPoints);
    const goodDeedBonus = sumDeduplicated(item.goodDeedRecords, (g) => g.bonusPoints);
    const movementBonus = sumDeduplicated(item.movementRecords, (m) => m.awardedPoints);
    const rawTotal = base + item.soDauBaiScore * sdbWeight + goodDeedBonus * config.goodDeedWeight + movementBonus * config.movementWeight + item.manualBonus - violationDeduction * config.violationWeight - item.manualDeduction;
    const totalScore = Math.round(rawTotal * 100) / 100;
    const classification = classifyScore(totalScore, config.thresholds);
    return {
      teamId: item.teamId,
      teamName: item.teamName,
      grade: item.grade,
      emulationGroup: item.emulationGroup,
      soDauBaiScore: item.soDauBaiScore,
      totalPeriods: item.totalPeriods,
      violationDeduction,
      goodDeedBonus,
      movementBonus,
      manualBonus: item.manualBonus,
      manualDeduction: item.manualDeduction,
      totalScore,
      classification,
      rank: 1,
      rankDelta: null,
      hasFlag: false,
      previousRank: item.previousRank ?? null
    };
  });
  computed.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (a.violationDeduction !== b.violationDeduction) {
      return a.violationDeduction - b.violationDeduction;
    }
    return a.teamName.localeCompare(b.teamName, "vi");
  });
  let currentRank = 1;
  for (let i = 0; i < computed.length; i++) {
    if (i > 0 && computed[i].totalScore < computed[i - 1].totalScore) {
      currentRank = i + 1;
    }
    computed[i].rank = currentRank;
    computed[i].hasFlag = i < config.flagCount && computed[i].totalScore >= config.thresholds.tot;
    if (computed[i].previousRank !== null && computed[i].previousRank !== void 0) {
      computed[i].rankDelta = computed[i].previousRank - currentRank;
    }
  }
  return computed.map(({ previousRank: _prev, ...rest }) => rest);
}

// server/routes/operations.ts
var operationsRouter = (0, import_express3.Router)();
operationsRouter.use(requireAuth);
function getEmulationConfig() {
  const db = getDb();
  const row = db.prepare("SELECT value FROM system_settings WHERE key = 'emulation_config_json'").get();
  if (!row) return DEFAULT_EMULATION_CONFIG;
  try {
    return { ...DEFAULT_EMULATION_CONFIG, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_EMULATION_CONFIG;
  }
}
operationsRouter.get("/violation-types", (_req, res) => {
  const db = getDb();
  res.json({ types: db.prepare("SELECT * FROM violation_types ORDER BY code ASC").all() });
});
operationsRouter.post("/violation-types", requirePermission("violations", "create"), (req, res) => {
  const db = getDb();
  const { code, name, category, deductionPoints, targetScope } = req.body;
  if (!code?.trim() || !name?.trim()) {
    res.status(400).json({ error: "M\xE3 v\xE0 t\xEAn lo\u1EA1i vi ph\u1EA1m l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare(`
    INSERT INTO violation_types (code, name, category, deduction_points, target_scope, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `).run(
    code.trim().toUpperCase(),
    name.trim(),
    category || "N\u1EC1 n\u1EBFp",
    Number(deductionPoints) || 0.5,
    targetScope || "C\u1EA3 hai"
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_VTYPE", "violations", code, `Th\xEAm lo\u1EA1i vi ph\u1EA1m ${name}`);
  res.json({ ok: true });
});
operationsRouter.put("/violation-types/:id", requirePermission("violations", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { name, category, deductionPoints, targetScope, isActive } = req.body;
  db.prepare(`
    UPDATE violation_types SET
      name = COALESCE(?, name),
      category = COALESCE(?, category),
      deduction_points = COALESCE(?, deduction_points),
      target_scope = COALESCE(?, target_scope),
      is_active = COALESCE(?, is_active)
    WHERE id = ?
  `).run(
    name?.trim() || null,
    category || null,
    deductionPoints !== void 0 ? Number(deductionPoints) : null,
    targetScope || null,
    isActive !== void 0 ? isActive ? 1 : 0 : null,
    id
  );
  res.json({ ok: true });
});
operationsRouter.get("/violations", (req, res) => {
  const db = getDb();
  const u = req.authUser;
  const canViewAll = hasPermission(u, "violations", "view") || hasPermission(u, "emulation", "view");
  if (!canViewAll) {
    res.status(403).json({ error: "Kh\xF4ng c\xF3 quy\u1EC1n xem nh\u1EADt k\xFD vi ph\u1EA1m." });
    return;
  }
  const weekId = Number(req.query.weekId) || 0;
  const teamId = Number(req.query.teamId) || 0;
  let sql = `
    SELECT v.*, t.name as team_name, vt.name as violation_name, vt.code as violation_code,
           m.full_name as member_name, m.student_code, w.name as week_name
    FROM violations v
    JOIN teams t ON t.id = v.team_id
    JOIN violation_types vt ON vt.id = v.violation_type_id
    JOIN school_weeks w ON w.id = v.week_id
    LEFT JOIN members m ON m.id = v.member_id
    WHERE 1=1
  `;
  const params = [];
  if (u.primaryRoleCode === "chidoitruong" && !u.extraRoleCodes.includes("admin") && !u.extraRoleCodes.includes("giamthi")) {
    sql += " AND v.scope = 'T\u1EADp th\u1EC3'";
    if (u.assignedTeamId) {
      sql += " AND v.team_id = ?";
      params.push(u.assignedTeamId);
    }
  } else if (u.primaryRoleCode === "gvcn" && u.assignedTeamId) {
    sql += " AND v.team_id = ?";
    params.push(u.assignedTeamId);
  } else if (u.primaryRoleCode === "giamthi" && !u.extraRoleCodes.includes("admin")) {
    sql += " AND v.recorded_by = ?";
    params.push(u.id);
  }
  if (weekId) {
    sql += " AND v.week_id = ?";
    params.push(weekId);
  }
  if (teamId && u.primaryRoleCode !== "gvcn" && u.primaryRoleCode !== "chidoitruong") {
    sql += " AND v.team_id = ?";
    params.push(teamId);
  }
  sql += " ORDER BY v.id DESC LIMIT 300";
  res.json({ violations: db.prepare(sql).all(...params) });
});
operationsRouter.post("/violations", requirePermission("violations", "create"), (req, res) => {
  const db = getDb();
  const { weekId, teamId, memberId, violationTypeId, scope, occurredDate, occurrences, note, evidenceUrl } = req.body;
  if (!weekId || !teamId || !violationTypeId || !occurredDate) {
    res.status(400).json({ error: "Vui l\xF2ng ch\u1ECDn tu\u1EA7n, Chi \u0111\u1ED9i, lo\u1EA1i vi ph\u1EA1m v\xE0 ng\xE0y x\u1EA3y ra." });
    return;
  }
  const week = db.prepare("SELECT id, school_year_id, is_locked FROM school_weeks WHERE id = ?").get(weekId);
  if (!week) {
    res.status(404).json({ error: "Tu\u1EA7n thi \u0111ua kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  if (week.is_locked === 1) {
    res.status(400).json({ error: "Tu\u1EA7n n\xE0y \u0111\xE3 ch\u1ED1t thi \u0111ua, kh\xF4ng th\u1EC3 ghi nh\u1EADn vi ph\u1EA1m." });
    return;
  }
  const vType = db.prepare("SELECT deduction_points FROM violation_types WHERE id = ?").get(violationTypeId);
  if (!vType) {
    res.status(404).json({ error: "Lo\u1EA1i vi ph\u1EA1m kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const finalScope = scope === "C\xE1 nh\xE2n" ? "C\xE1 nh\xE2n" : "T\u1EADp th\u1EC3";
  if (finalScope === "C\xE1 nh\xE2n" && !memberId) {
    res.status(400).json({ error: "Vi ph\u1EA1m c\xE1 nh\xE2n ph\u1EA3i ch\u1ECDn \u0111\u1ED9i vi\xEAn." });
    return;
  }
  const count = Math.max(1, Number(occurrences) || 1);
  const deducted = Math.round(vType.deduction_points * count * 100) / 100;
  const dup = db.prepare(`
      SELECT id FROM violations
      WHERE week_id = ? AND team_id = ? AND COALESCE(member_id, 0) = COALESCE(?, 0)
        AND violation_type_id = ? AND occurred_date = ? AND is_cancelled = 0
    `).get(weekId, teamId, memberId || null, violationTypeId, occurredDate);
  if (dup) {
    res.status(409).json({ error: "Ph\xE1t hi\u1EC7n b\u1EA3n ghi vi ph\u1EA1m tr\xF9ng l\u1EB7p trong c\xF9ng ng\xE0y." });
    return;
  }
  const recorderRow = db.prepare("SELECT full_name FROM users WHERE id = ?").get(req.authUser.id);
  const r = db.prepare(`
      INSERT INTO violations (school_year_id, week_id, team_id, member_id, violation_type_id, scope,
                              occurred_date, occurrences, deducted_points, note, evidence_url, recorded_by, recorded_by_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    week.school_year_id,
    weekId,
    teamId,
    finalScope === "C\xE1 nh\xE2n" ? memberId ?? null : null,
    violationTypeId,
    finalScope,
    occurredDate,
    count,
    deducted,
    (note || "").trim(),
    (evidenceUrl || "").trim(),
    req.authUser.id,
    recorderRow.full_name
  );
  logAudit(db, req.authUser.id, req.authUser.username, "RECORD_VIOLATION", "violations", Number(r.lastInsertRowid), `Ghi nh\u1EADn vi ph\u1EA1m (-${deducted}\u0111)`);
  res.json({ ok: true, id: Number(r.lastInsertRowid), deductedPoints: deducted });
});
operationsRouter.post("/violations/:id/cancel", requirePermission("violations", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const v = db.prepare("SELECT recorded_by, week_id FROM violations WHERE id = ?").get(id);
  if (!v) {
    res.status(404).json({ error: "B\u1EA3n ghi kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  if (req.authUser.primaryRoleCode !== "admin" && v.recorded_by !== req.authUser.id) {
    res.status(403).json({ error: "Ch\u1EC9 ng\u01B0\u1EDDi ghi nh\u1EADn ho\u1EB7c Admin m\u1EDBi \u0111\u01B0\u1EE3c h\u1EE7y b\u1EA3n ghi n\xE0y." });
    return;
  }
  const week = db.prepare("SELECT is_locked FROM school_weeks WHERE id = ?").get(v.week_id);
  if (week?.is_locked === 1) {
    res.status(400).json({ error: "Tu\u1EA7n \u0111\xE3 ch\u1ED1t, c\u1EA7n m\u1EDF kh\xF3a tu\u1EA7n tr\u01B0\u1EDBc khi \u0111i\u1EC1u ch\u1EC9nh." });
    return;
  }
  db.prepare("UPDATE violations SET is_cancelled = 1 WHERE id = ?").run(id);
  logAudit(db, req.authUser.id, req.authUser.username, "CANCEL_VIOLATION", "violations", id, "H\u1EE7y b\u1EA3n ghi vi ph\u1EA1m");
  res.json({ ok: true });
});
operationsRouter.get("/good-deed-categories", (_req, res) => {
  const db = getDb();
  res.json({ categories: db.prepare("SELECT * FROM good_deed_categories ORDER BY id ASC").all() });
});
operationsRouter.post("/good-deed-categories", requirePermission("good_deeds", "create"), (req, res) => {
  const db = getDb();
  const { name, bonusPoints } = req.body;
  if (!name?.trim()) {
    res.status(400).json({ error: "T\xEAn danh m\u1EE5c vi\u1EC7c t\u1ED1t l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare("INSERT INTO good_deed_categories (name, bonus_points) VALUES (?, ?)").run(name.trim(), Number(bonusPoints) || 1);
  res.json({ ok: true });
});
operationsRouter.get("/good-deeds", requirePermission("good_deeds", "view"), (_req, res) => {
  const db = getDb();
  const rows = db.prepare(`
      SELECT g.*, t.name as team_name, m.full_name as member_name, c.name as category_name, w.name as week_name
      FROM good_deeds g
      JOIN teams t ON t.id = g.team_id
      JOIN good_deed_categories c ON c.id = g.category_id
      JOIN school_weeks w ON w.id = g.week_id
      LEFT JOIN members m ON m.id = g.member_id
      ORDER BY g.id DESC LIMIT 200
    `).all();
  res.json({ goodDeeds: rows });
});
operationsRouter.post("/good-deeds", requirePermission("good_deeds", "create"), (req, res) => {
  const db = getDb();
  const { weekId, teamId, memberId, categoryId, scope, title, recordedDate } = req.body;
  if (!weekId || !teamId || !categoryId || !title?.trim()) {
    res.status(400).json({ error: "Vui l\xF2ng nh\u1EADp \u0111\u1EA7y \u0111\u1EE7 tu\u1EA7n, Chi \u0111\u1ED9i, danh m\u1EE5c v\xE0 n\u1ED9i dung vi\u1EC7c t\u1ED1t." });
    return;
  }
  const week = db.prepare("SELECT school_year_id FROM school_weeks WHERE id = ?").get(weekId);
  const cat = db.prepare("SELECT bonus_points FROM good_deed_categories WHERE id = ?").get(categoryId);
  if (!week || !cat) {
    res.status(404).json({ error: "D\u1EEF li\u1EC7u tu\u1EA7n ho\u1EB7c danh m\u1EE5c kh\xF4ng h\u1EE3p l\u1EC7." });
    return;
  }
  db.prepare(`
    INSERT INTO good_deeds (school_year_id, week_id, team_id, member_id, category_id, scope, title, bonus_points, recorded_date, status, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '\u0110\xE3 duy\u1EC7t', ?)
  `).run(
    week.school_year_id,
    weekId,
    teamId,
    scope === "C\xE1 nh\xE2n" ? memberId || null : null,
    categoryId,
    scope === "C\xE1 nh\xE2n" ? "C\xE1 nh\xE2n" : "T\u1EADp th\u1EC3",
    title.trim(),
    cat.bonus_points,
    recordedDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    req.authUser.id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_GOOD_DEED", "good_deeds", teamId, `Ghi nh\u1EADn vi\u1EC7c t\u1ED1t (+${cat.bonus_points}\u0111)`);
  res.json({ ok: true });
});
operationsRouter.get("/movements", requirePermission("good_deeds", "view"), (_req, res) => {
  const db = getDb();
  const movements = db.prepare("SELECT * FROM movements ORDER BY id DESC").all();
  const participations = db.prepare(`
      SELECT mp.*, t.name as team_name, m.title as movement_title, w.name as week_name
      FROM movement_participations mp
      JOIN teams t ON t.id = mp.team_id
      JOIN movements m ON m.id = mp.movement_id
      LEFT JOIN school_weeks w ON w.id = mp.week_id
      ORDER BY mp.id DESC
    `).all();
  res.json({ movements, participations });
});
operationsRouter.post("/movements", requirePermission("good_deeds", "create"), (req, res) => {
  const db = getDb();
  const { title, description, startDate, endDate, targetMetric, bonusPoints } = req.body;
  if (!title?.trim() || !startDate || !endDate) {
    res.status(400).json({ error: "T\xEAn phong tr\xE0o v\xE0 th\u1EDDi gian b\u1EAFt \u0111\u1EA7u/k\u1EBFt th\xFAc l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  db.prepare(`
    INSERT INTO movements (school_year_id, title, description, start_date, end_date, target_metric, bonus_points, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, '\u0110ang di\u1EC5n ra')
  `).run(sy.id, title.trim(), description || "", startDate, endDate, targetMetric || "", Number(bonusPoints) || 1.5);
  res.json({ ok: true });
});
operationsRouter.post("/movements/:id/participate", requirePermission("good_deeds", "create"), (req, res) => {
  const db = getDb();
  const movementId = Number(req.params.id);
  const { teamId, weekId, resultSummary, evidenceUrl } = req.body;
  if (!teamId) {
    res.status(400).json({ error: "Vui l\xF2ng ch\u1ECDn Chi \u0111\u1ED9i." });
    return;
  }
  const mv = db.prepare("SELECT bonus_points FROM movements WHERE id = ?").get(movementId);
  db.prepare(`
    INSERT INTO movement_participations (movement_id, team_id, week_id, result_summary, evidence_url, awarded_points, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Ch\u1EDD duy\u1EC7t')
  `).run(movementId, teamId, weekId || null, resultSummary || "", evidenceUrl || "", mv?.bonus_points ?? 1);
  res.json({ ok: true });
});
operationsRouter.post("/movement-participations/:id/approve", requirePermission("good_deeds", "approve"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { status, awardedPoints } = req.body;
  db.prepare("UPDATE movement_participations SET status = ?, awarded_points = COALESCE(?, awarded_points) WHERE id = ?").run(
    status === "T\u1EEB ch\u1ED1i" ? "T\u1EEB ch\u1ED1i" : "\u0110\xE3 duy\u1EC7t",
    awardedPoints !== void 0 ? Number(awardedPoints) : null,
    id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "APPROVE_MOVEMENT", "good_deeds", id, `Duy\u1EC7t k\u1EBFt qu\u1EA3 phong tr\xE0o (${status})`);
  res.json({ ok: true });
});
operationsRouter.get("/emulation/week/:weekId", requirePermission("emulation", "view"), (req, res) => {
  const db = getDb();
  const weekId = Number(req.params.weekId);
  const week = db.prepare("SELECT * FROM school_weeks WHERE id = ?").get(weekId);
  if (!week) {
    res.status(404).json({ error: "Tu\u1EA7n thi \u0111ua kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const teams = db.prepare("SELECT * FROM teams WHERE school_year_id = ? AND is_archived = 0 ORDER BY grade ASC, name ASC").all(week.school_year_id);
  const entries = db.prepare("SELECT * FROM emulation_entries WHERE week_id = ?").all(weekId);
  const entryMap = new Map(entries.map((e) => [e.team_id, e]));
  const violations = db.prepare("SELECT id, team_id, deducted_points, scope, note FROM violations WHERE week_id = ? AND is_cancelled = 0").all(weekId);
  const goodDeeds = db.prepare("SELECT id, team_id, bonus_points, title FROM good_deeds WHERE week_id = ? AND status = '\u0110\xE3 duy\u1EC7t'").all(weekId);
  const movementParts = db.prepare("SELECT id, team_id, awarded_points FROM movement_participations WHERE week_id = ? AND status = '\u0110\xE3 duy\u1EC7t'").all(weekId);
  let prevRankMap = /* @__PURE__ */ new Map();
  if (week.week_number > 1) {
    const prevWeek = db.prepare("SELECT name FROM school_weeks WHERE school_year_id = ? AND week_number = ?").get(week.school_year_id, week.week_number - 1);
    if (prevWeek) {
      const prevPub = db.prepare("SELECT rankings_json FROM emulation_publications WHERE school_year_id = ? AND scope_type = 'Tu\u1EA7n' AND scope_ref = ? ORDER BY id DESC LIMIT 1").get(week.school_year_id, prevWeek.name);
      if (prevPub) {
        try {
          const parsed = JSON.parse(prevPub.rankings_json);
          prevRankMap = new Map(parsed.map((r) => [r.teamId, r.rank]));
        } catch {
        }
      }
    }
  }
  const config = getEmulationConfig();
  const inputs = teams.map((t) => {
    const e = entryMap.get(t.id);
    return {
      teamId: t.id,
      teamName: t.name,
      grade: t.grade,
      emulationGroup: t.emulation_group,
      soDauBaiScore: e ? e.so_dau_bai_score : 10,
      totalPeriods: e ? e.total_periods : 25,
      manualBonus: e ? e.manual_bonus : 0,
      manualDeduction: e ? e.manual_deduction : 0,
      violationRecords: violations.filter((v) => v.team_id === t.id).map((v) => ({ id: v.id, deductedPoints: v.deducted_points })),
      goodDeedRecords: goodDeeds.filter((g) => g.team_id === t.id).map((g) => ({ id: g.id, bonusPoints: g.bonus_points })),
      movementRecords: movementParts.filter((m) => m.team_id === t.id).map((m) => ({ id: m.id, awardedPoints: m.awarded_points })),
      previousRank: prevRankMap.get(t.id) ?? null
    };
  });
  const rankings = computeWeeklyRankings(inputs, config);
  const missingEntryTeamIds = teams.filter((t) => !entryMap.has(t.id)).map((t) => t.id);
  const u = req.authUser;
  const isScoped = (u.primaryRoleCode === "gvcn" || u.primaryRoleCode === "chidoitruong") && !u.extraRoleCodes.includes("admin");
  const myTeamDetails = isScoped && u.assignedTeamId ? {
    teamId: u.assignedTeamId,
    goodDeeds: goodDeeds.filter((g) => g.team_id === u.assignedTeamId),
    violations: violations.filter(
      (v) => v.team_id === u.assignedTeamId && (u.primaryRoleCode === "gvcn" || v.scope === "T\u1EADp th\u1EC3")
    )
  } : null;
  res.json({
    week,
    config,
    rankings,
    missingEntryTeamIds,
    myTeamDetails
  });
});
operationsRouter.post("/emulation/score", requirePermission("emulation", "edit"), (req, res) => {
  const db = getDb();
  const { weekId, teamId, soDauBaiScore, totalPeriods, manualBonus, manualDeduction, note } = req.body;
  if (!weekId || !teamId) {
    res.status(400).json({ error: "Thi\u1EBFu tu\u1EA7n ho\u1EB7c Chi \u0111\u1ED9i." });
    return;
  }
  const week = db.prepare("SELECT school_year_id, is_locked FROM school_weeks WHERE id = ?").get(weekId);
  if (!week) {
    res.status(404).json({ error: "Tu\u1EA7n kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  if (week.is_locked === 1) {
    res.status(400).json({ error: "Tu\u1EA7n thi \u0111ua \u0111\xE3 ch\u1ED1t, kh\xF4ng th\u1EC3 ch\u1EC9nh s\u1EEDa." });
    return;
  }
  db.prepare(`
    INSERT INTO emulation_entries (school_year_id, week_id, team_id, so_dau_bai_score, total_periods, manual_bonus, manual_deduction, note, updated_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(week_id, team_id) DO UPDATE SET
      so_dau_bai_score = excluded.so_dau_bai_score,
      total_periods = excluded.total_periods,
      manual_bonus = excluded.manual_bonus,
      manual_deduction = excluded.manual_deduction,
      note = excluded.note,
      updated_by = excluded.updated_by,
      updated_at = datetime('now')
  `).run(
    week.school_year_id,
    weekId,
    teamId,
    Number(soDauBaiScore ?? 10),
    Number(totalPeriods ?? 25),
    Number(manualBonus ?? 0),
    Number(manualDeduction ?? 0),
    (note || "").trim(),
    req.authUser.id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "SCORE_EMULATION", "emulation", `${weekId}:${teamId}`, `C\u1EADp nh\u1EADt \u0111i\u1EC3m thi \u0111ua S\u0110B=${soDauBaiScore}`);
  res.json({ ok: true });
});
operationsRouter.post("/emulation/week/:weekId/lock", requirePermission("emulation", "approve"), (req, res) => {
  const db = getDb();
  const weekId = Number(req.params.weekId);
  db.prepare("UPDATE school_weeks SET is_locked = 1, locked_at = datetime('now'), locked_by = ? WHERE id = ?").run(
    req.authUser.id,
    weekId
  );
  const week = db.prepare("SELECT name FROM school_weeks WHERE id = ?").get(weekId);
  db.prepare("INSERT INTO notifications (title, body, target_scope, is_important, created_by) VALUES (?, ?, 'all', 1, ?)").run(
    `\u0110\xE3 ch\u1ED1t \u0111i\u1EC3m thi \u0111ua ${week?.name || ""}`,
    `B\u1EA3ng \u0111i\u1EC3m thi \u0111ua ${week?.name || ""} \u0111\xE3 \u0111\u01B0\u1EE3c ki\u1EC3m tra v\xE0 ch\u1ED1t s\u1ED1 li\u1EC7u ch\xEDnh th\u1EE9c.`,
    req.authUser.id
  );
  logAudit(db, req.authUser.id, req.authUser.username, "LOCK_WEEK", "emulation", weekId, `Ch\u1ED1t tu\u1EA7n thi \u0111ua ${week?.name}`);
  res.json({ ok: true });
});
operationsRouter.post("/emulation/week/:weekId/unlock", requirePermission("emulation", "approve"), (req, res) => {
  const db = getDb();
  const weekId = Number(req.params.weekId);
  const { reason } = req.body;
  if (!reason?.trim()) {
    res.status(400).json({ error: "B\u1EAFt bu\u1ED9c nh\u1EADp l\xFD do khi m\u1EDF kh\xF3a tu\u1EA7n thi \u0111ua \u0111\xE3 ch\u1ED1t." });
    return;
  }
  if (req.authUser.primaryRoleCode !== "admin" && !req.authUser.extraRoleCodes.includes("admin")) {
    res.status(403).json({ error: "Ch\u1EC9 Admin m\u1EDBi c\xF3 quy\u1EC1n m\u1EDF l\u1EA1i tu\u1EA7n \u0111\xE3 ch\u1ED1t." });
    return;
  }
  db.prepare("UPDATE school_weeks SET is_locked = 0 WHERE id = ?").run(weekId);
  logAudit(db, req.authUser.id, req.authUser.username, "UNLOCK_WEEK", "emulation", weekId, `M\u1EDF kh\xF3a tu\u1EA7n: ${reason.trim()}`);
  res.json({ ok: true });
});
operationsRouter.get("/emulation/publications", requirePermission("emulation", "view"), (_req, res) => {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM emulation_publications ORDER BY id DESC LIMIT 50").all();
  res.json({
    publications: rows.map((p) => ({ ...p, rankings: JSON.parse(String(p.rankings_json || "[]")) }))
  });
});
operationsRouter.post("/emulation/publish", requirePermission("emulation", "publish"), (req, res) => {
  const db = getDb();
  const { schoolYearId, scopeType, scopeRef, title, status, scheduledAt, rankings } = req.body;
  if (!title?.trim() || !scopeRef?.trim() || !Array.isArray(rankings)) {
    res.status(400).json({ error: "Thi\u1EBFu ti\xEAu \u0111\u1EC1, ph\u1EA1m vi ho\u1EB7c b\u1EA3ng x\u1EBFp h\u1EA1ng." });
    return;
  }
  const syId = schoolYearId || db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get().id;
  const st = status || "\u0110\xE3 c\xF4ng b\u1ED1";
  const pubAt = st === "\u0110\xE3 c\xF4ng b\u1ED1" ? (/* @__PURE__ */ new Date()).toISOString() : null;
  const r = db.prepare(`
      INSERT INTO emulation_publications (school_year_id, scope_type, scope_ref, title, status, scheduled_at, published_at, rankings_json, published_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(syId, scopeType || "Tu\u1EA7n", scopeRef.trim(), title.trim(), st, scheduledAt || null, pubAt, JSON.stringify(rankings), req.authUser.id);
  logAudit(db, req.authUser.id, req.authUser.username, "PUBLISH_EMULATION", "emulation", Number(r.lastInsertRowid), `${st}: ${title}`);
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});
operationsRouter.put("/emulation/publications/:id", requirePermission("emulation", "publish"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { status } = req.body;
  if (!status) {
    res.status(400).json({ error: "Thi\u1EBFu tr\u1EA1ng th\xE1i m\u1EDBi." });
    return;
  }
  const pubAt = status === "\u0110\xE3 c\xF4ng b\u1ED1" ? (/* @__PURE__ */ new Date()).toISOString() : null;
  db.prepare("UPDATE emulation_publications SET status = ?, published_at = COALESCE(?, published_at) WHERE id = ?").run(status, pubAt, id);
  logAudit(db, req.authUser.id, req.authUser.username, "UPDATE_EMULATION_PUB", "emulation", id, `\u0110\u1ED5i tr\u1EA1ng th\xE1i c\xF4ng b\u1ED1: ${status}`);
  res.json({ ok: true });
});
operationsRouter.get("/training", requirePermission("training", "view"), (_req, res) => {
  const db = getDb();
  const badges = db.prepare("SELECT * FROM specialist_badges ORDER BY id ASC").all();
  const records = db.prepare(`
      SELECT tr.*, m.full_name as member_name, m.student_code, t.name as team_name, sb.name as badge_name, sb.level
      FROM member_training_records tr
      JOIN members m ON m.id = tr.member_id
      LEFT JOIN teams t ON t.id = m.team_id
      JOIN specialist_badges sb ON sb.id = tr.badge_id
      ORDER BY tr.id DESC
    `).all();
  res.json({ badges, records });
});
operationsRouter.post("/badges", requirePermission("training", "create"), (req, res) => {
  const db = getDb();
  const { name, level, criteria } = req.body;
  if (!name?.trim()) {
    res.status(400).json({ error: "T\xEAn chuy\xEAn hi\u1EC7u l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare("INSERT INTO specialist_badges (name, level, criteria) VALUES (?, ?, ?)").run(
    name.trim(),
    level || "H\u1EA1ng Ba",
    criteria || ""
  );
  res.json({ ok: true });
});
operationsRouter.post("/training-records", requirePermission("training", "create"), (req, res) => {
  const db = getDb();
  const { memberId, badgeId, score, status } = req.body;
  if (!memberId || !badgeId) {
    res.status(400).json({ error: "Vui l\xF2ng ch\u1ECDn \u0111\u1ED9i vi\xEAn v\xE0 chuy\xEAn hi\u1EC7u." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  db.prepare(`
    INSERT INTO member_training_records (member_id, badge_id, school_year_id, score, status, completed_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(member_id, badge_id, school_year_id) DO UPDATE SET
      score = excluded.score,
      status = excluded.status,
      completed_at = excluded.completed_at
  `).run(
    memberId,
    badgeId,
    sy.id,
    Number(score) || 0,
    status === "Ho\xE0n th\xE0nh" ? "Ho\xE0n th\xE0nh" : "\u0110ang r\xE8n luy\u1EC7n",
    status === "Ho\xE0n th\xE0nh" ? (/* @__PURE__ */ new Date()).toISOString() : null
  );
  res.json({ ok: true });
});

// server/routes/eventsAndTools.ts
var import_node_crypto3 = __toESM(require("node:crypto"), 1);
var import_express4 = require("express");
var eventsAndToolsRouter = (0, import_express4.Router)();
eventsAndToolsRouter.use(requireAuth);
eventsAndToolsRouter.get("/contests", (req, res) => {
  const db = getDb();
  const u = req.authUser;
  if (!hasPermission(u, "contests", "view") && !hasPermission(u, "jury_scoring", "view") && !hasPermission(u, "draw_tools", "view")) {
    res.status(403).json({ error: "Kh\xF4ng c\xF3 quy\u1EC1n xem h\u1ED9i thi." });
    return;
  }
  let contests = db.prepare("SELECT * FROM contests ORDER BY id DESC").all();
  if ((u.primaryRoleCode === "bgk" || u.primaryRoleCode === "btc") && !u.extraRoleCodes.includes("admin") && u.assignedContestIds.length > 0) {
    const allowed = new Set(u.assignedContestIds);
    contests = contests.filter((c) => allowed.has(Number(c.id)));
  }
  res.json({
    contests: contests.map((c) => ({
      ...c,
      rounds: JSON.parse(String(c.rounds_json || '["V\xF2ng 1"]'))
    }))
  });
});
eventsAndToolsRouter.post("/contests", requirePermission("contests", "create"), (req, res) => {
  const db = getDb();
  const {
    title,
    category,
    description,
    rules,
    targetAudience,
    mode,
    startDate,
    endDate,
    regOpenAt,
    regCloseAt,
    location,
    bannerUrl,
    rounds,
    scoringAggregation
  } = req.body;
  if (!String(title || "").trim() || !startDate || !endDate) {
    res.status(400).json({ error: "T\xEAn h\u1ED9i thi v\xE0 th\u1EDDi gian t\u1ED5 ch\u1EE9c l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  const r = db.prepare(`
      INSERT INTO contests (school_year_id, title, category, description, rules, target_audience, mode,
                            start_date, end_date, reg_open_at, reg_close_at, location, banner_url, rounds_json, scoring_aggregation)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    sy.id,
    String(title).trim(),
    String(category || "H\u1ED9i thi \u0110\u1ED9i"),
    String(description || ""),
    String(rules || ""),
    String(targetAudience || "\u0110\u1ED9i vi\xEAn kh\u1ED1i 6-9"),
    mode === "T\u1EADp th\u1EC3" ? "T\u1EADp th\u1EC3" : "C\xE1 nh\xE2n",
    String(startDate),
    String(endDate),
    String(regOpenAt || ""),
    String(regCloseAt || ""),
    String(location || ""),
    String(bannerUrl || "/src/assets/images/contest_chihuy_doi_1796967644538.jpg"),
    JSON.stringify(Array.isArray(rounds) && rounds.length ? rounds : ["V\xF2ng 1"]),
    scoringAggregation === "sum" ? "sum" : "average"
  );
  const contestId = Number(r.lastInsertRowid);
  db.prepare("INSERT INTO contest_criteria (contest_id, name, max_score, weight, sort_order) VALUES (?, ?, 10, 1, 1)").run(
    contestId,
    "\u0110i\u1EC3m th\u1EF1c h\xE0nh & k\u1EF9 n\u0103ng chuy\xEAn m\xF4n"
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_CONTEST", "contests", contestId, `T\u1EA1o h\u1ED9i thi ${String(title)}`);
  res.json({ ok: true, id: contestId });
});
eventsAndToolsRouter.get("/contests/:id/detail", (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const contest = db.prepare("SELECT * FROM contests WHERE id = ?").get(contestId);
  if (!contest) {
    res.status(404).json({ error: "H\u1ED9i thi kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const candidates = db.prepare("SELECT * FROM contest_candidates WHERE contest_id = ? ORDER BY id ASC").all(contestId);
  const criteria = db.prepare("SELECT * FROM contest_criteria WHERE contest_id = ? ORDER BY sort_order ASC").all(contestId);
  const scores = db.prepare(`
      SELECT cs.*, u.full_name as judge_name
      FROM contest_scores cs
      JOIN users u ON u.id = cs.judge_user_id
      WHERE cs.contest_id = ?
    `).all(contestId);
  const draws = db.prepare("SELECT * FROM contest_draws WHERE contest_id = ? ORDER BY id DESC").all(contestId);
  res.json({
    contest: { ...contest, rounds: JSON.parse(String(contest.rounds_json || '["V\xF2ng 1"]')) },
    candidates,
    criteria,
    scores,
    draws
  });
});
eventsAndToolsRouter.post("/contests/:id/candidates", requirePermission("contests", "create"), (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { memberId, teamId, sbd, fullName, unitName, groupName, roomName } = req.body;
  if (!fullName?.trim()) {
    res.status(400).json({ error: "T\xEAn th\xED sinh/\u0111\u1ED9i thi l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const count = db.prepare("SELECT COUNT(*) as c FROM contest_candidates WHERE contest_id = ?").get(contestId).c;
  const finalSbd = (sbd || `TS${String(count + 1).padStart(3, "0")}`).trim().toUpperCase();
  const lookupCode = `HG${import_node_crypto3.default.randomBytes(2).toString("hex").toUpperCase()}`;
  const qrToken = generateQrToken("TS");
  const r = db.prepare(`
      INSERT INTO contest_candidates (contest_id, member_id, team_id, sbd, lookup_code, full_name, unit_name, group_name, room_name, qr_token, approval_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '\u0110\xE3 duy\u1EC7t')
    `).run(
    contestId,
    memberId || null,
    teamId || null,
    finalSbd,
    lookupCode,
    fullName.trim(),
    (unitName || "").trim(),
    groupName || "B\u1EA3ng A",
    roomName || "Ph\xF2ng 1",
    qrToken
  );
  logAudit(db, req.authUser.id, req.authUser.username, "ADD_CANDIDATE", "contests", contestId, `Th\xEAm th\xED sinh ${fullName} (${finalSbd})`);
  res.json({ ok: true, id: Number(r.lastInsertRowid), sbd: finalSbd, lookupCode, qrToken });
});
eventsAndToolsRouter.post("/contests/:id/candidates/batch", requirePermission("contests", "create"), (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "Danh s\xE1ch th\xED sinh tr\u1ED1ng." });
    return;
  }
  let count = db.prepare("SELECT COUNT(*) as c FROM contest_candidates WHERE contest_id = ?").get(contestId).c;
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO contest_candidates (contest_id, sbd, lookup_code, full_name, unit_name, group_name, room_name, qr_token, approval_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, '\u0110\xE3 duy\u1EC7t')
  `);
  let added = 0;
  for (const item of items) {
    if (!item.fullName?.trim()) continue;
    count++;
    const sbd = (item.sbd || `TS${String(count).padStart(3, "0")}`).trim().toUpperCase();
    const lookupCode = `HG${import_node_crypto3.default.randomBytes(2).toString("hex").toUpperCase()}`;
    stmt.run(
      contestId,
      sbd,
      lookupCode,
      item.fullName.trim(),
      (item.unitName || "").trim(),
      item.groupName || "B\u1EA3ng A",
      item.roomName || "Ph\xF2ng 1",
      generateQrToken("TS")
    );
    added++;
  }
  res.json({ ok: true, added });
});
eventsAndToolsRouter.put("/contests/:id/candidates/:candId", requirePermission("contests", "edit"), (req, res) => {
  const db = getDb();
  const candId = Number(req.params.candId);
  const { approvalStatus, prize, groupName, roomName, appealNote, finalScore, finalRank } = req.body;
  db.prepare(`
    UPDATE contest_candidates SET
      approval_status = COALESCE(?, approval_status),
      prize = COALESCE(?, prize),
      group_name = COALESCE(?, group_name),
      room_name = COALESCE(?, room_name),
      appeal_note = COALESCE(?, appeal_note),
      final_score = COALESCE(?, final_score),
      final_rank = COALESCE(?, final_rank)
    WHERE id = ?
  `).run(
    approvalStatus ? String(approvalStatus) : null,
    prize !== void 0 ? String(prize) : null,
    groupName ? String(groupName) : null,
    roomName ? String(roomName) : null,
    appealNote !== void 0 ? String(appealNote) : null,
    finalScore !== void 0 ? Number(finalScore) : null,
    finalRank !== void 0 ? Number(finalRank) : null,
    candId
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.delete("/contests/:id/candidates/:candId", requirePermission("contests", "delete"), (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const candId = Number(req.params.candId);
  const cand = db.prepare("SELECT full_name, sbd FROM contest_candidates WHERE id = ? AND contest_id = ?").get(candId, contestId);
  if (!cand) {
    res.status(404).json({ error: "Th\xED sinh kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  db.prepare("DELETE FROM qr_attendance WHERE entity_type = 'contest' AND entity_id = ? AND target_id = ?").run(contestId, candId);
  db.prepare("DELETE FROM contest_candidates WHERE id = ?").run(candId);
  logAudit(db, req.authUser.id, req.authUser.username, "DELETE_CANDIDATE", "contests", contestId, `X\xF3a th\xED sinh ${cand.full_name} (${cand.sbd}) v\xE0 v\xF4 hi\u1EC7u h\xF3a QR`);
  res.json({ ok: true });
});
eventsAndToolsRouter.post("/contests/:id/criteria", requirePermission("contests", "edit"), (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { name, maxScore, weight } = req.body;
  if (!name?.trim()) {
    res.status(400).json({ error: "T\xEAn ti\xEAu ch\xED l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const order = db.prepare("SELECT COUNT(*) as c FROM contest_criteria WHERE contest_id = ?").get(contestId).c + 1;
  db.prepare("INSERT INTO contest_criteria (contest_id, name, max_score, weight, sort_order) VALUES (?, ?, ?, ?, ?)").run(
    contestId,
    name.trim(),
    Number(maxScore) || 10,
    Number(weight) || 1,
    order
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.post("/contests/:id/scores", (req, res) => {
  const db = getDb();
  const u = req.authUser;
  if (!hasPermission(u, "jury_scoring", "score") && !hasPermission(u, "contests", "score")) {
    res.status(403).json({ error: "Kh\xF4ng c\xF3 quy\u1EC1n ch\u1EA5m \u0111i\u1EC3m h\u1ED9i thi." });
    return;
  }
  const contestId = Number(req.params.id);
  if (u.primaryRoleCode === "bgk" && !u.extraRoleCodes.includes("admin") && u.assignedContestIds.length > 0 && !u.assignedContestIds.includes(contestId)) {
    res.status(403).json({ error: "B\u1EA1n kh\xF4ng \u0111\u01B0\u1EE3c ph\xE2n c\xF4ng ch\u1EA5m h\u1ED9i thi n\xE0y." });
    return;
  }
  const { candidateId, roundName, criteriaScores, comment, submit } = req.body;
  if (!candidateId) {
    res.status(400).json({ error: "Thi\u1EBFu th\xED sinh." });
    return;
  }
  const round = roundName || "V\xF2ng 1";
  const existing = db.prepare("SELECT is_submitted FROM contest_scores WHERE contest_id = ? AND candidate_id = ? AND judge_user_id = ? AND round_name = ?").get(contestId, candidateId, u.id, round);
  if (existing?.is_submitted === 1 && u.primaryRoleCode !== "admin") {
    res.status(400).json({ error: "B\u1EA3ng \u0111i\u1EC3m \u0111\xE3 n\u1ED9p v\xE0 kh\xF3a, kh\xF4ng th\u1EC3 s\u1EEDa." });
    return;
  }
  const criteria = db.prepare("SELECT id, weight FROM contest_criteria WHERE contest_id = ?").all(contestId);
  let total = 0;
  const scoresMap = criteriaScores || {};
  for (const c of criteria) {
    total += (Number(scoresMap[String(c.id)]) || 0) * c.weight;
  }
  total = Math.round(total * 100) / 100;
  db.prepare(`
    INSERT INTO contest_scores (contest_id, candidate_id, judge_user_id, round_name, criteria_scores_json, total_score, comment, is_submitted, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(contest_id, candidate_id, judge_user_id, round_name) DO UPDATE SET
      criteria_scores_json = excluded.criteria_scores_json,
      total_score = excluded.total_score,
      comment = excluded.comment,
      is_submitted = excluded.is_submitted,
      updated_at = datetime('now')
  `).run(contestId, candidateId, u.id, round, JSON.stringify(scoresMap), total, (comment || "").trim(), submit ? 1 : 0);
  const contest = db.prepare("SELECT scoring_aggregation FROM contests WHERE id = ?").get(contestId);
  const allCand = db.prepare("SELECT id FROM contest_candidates WHERE contest_id = ?").all(contestId);
  const scoredList = [];
  for (const cand of allCand) {
    const jScores = db.prepare("SELECT total_score FROM contest_scores WHERE contest_id = ? AND candidate_id = ?").all(contestId, cand.id);
    if (jScores.length > 0) {
      const sum = jScores.reduce((acc, s) => acc + s.total_score, 0);
      const agg = contest.scoring_aggregation === "sum" ? sum : sum / jScores.length;
      const rounded = Math.round(agg * 100) / 100;
      scoredList.push({ id: cand.id, score: rounded });
    }
  }
  scoredList.sort((a, b) => b.score - a.score);
  scoredList.forEach((item, idx) => {
    db.prepare("UPDATE contest_candidates SET final_score = ?, final_rank = ? WHERE id = ?").run(item.score, idx + 1, item.id);
  });
  logAudit(db, u.id, u.username, submit ? "SUBMIT_SCORE" : "DRAFT_SCORE", "jury_scoring", `${contestId}:${candidateId}`, `Ch\u1EA5m \u0111i\u1EC3m: ${total}`);
  res.json({ ok: true, totalScore: total });
});
eventsAndToolsRouter.post("/contests/:id/publish-results", requirePermission("contests", "publish"), (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { published, lookupOpen, scheduledAt } = req.body;
  db.prepare(`
    UPDATE contests SET
      results_published = ?,
      lookup_open = ?,
      results_scheduled_at = ?
    WHERE id = ?
  `).run(published ? 1 : 0, lookupOpen !== false ? 1 : 0, scheduledAt || null, contestId);
  logAudit(db, req.authUser.id, req.authUser.username, "PUBLISH_CONTEST_RESULTS", "contests", contestId, `C\xF4ng b\u1ED1 k\u1EBFt qu\u1EA3 h\u1ED9i thi (${published ? "M\u1EDF" : "Thu h\u1ED3i"})`);
  res.json({ ok: true });
});
eventsAndToolsRouter.post("/contests/:id/draws", requirePermission("draw_tools", "create"), (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { drawType, title, data } = req.body;
  db.prepare("INSERT INTO contest_draws (contest_id, draw_type, title, data_json, created_by) VALUES (?, ?, ?, ?, ?)").run(
    contestId || null,
    drawType || "B\u1ED1c th\u0103m",
    title || "K\u1EBFt qu\u1EA3 b\u1ED1c th\u0103m",
    JSON.stringify(data || {}),
    req.authUser.id
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/congresses", requirePermission("congress", "view"), (_req, res) => {
  const db = getDb();
  const congresses = db.prepare("SELECT * FROM congresses ORDER BY is_active DESC, id DESC").all();
  res.json({ congresses });
});
eventsAndToolsRouter.post("/congresses", requirePermission("congress", "create"), (req, res) => {
  const db = getDb();
  const { title, term, theme, eventDate, location, programText } = req.body;
  if (!title?.trim() || !term?.trim() || !eventDate) {
    res.status(400).json({ error: "T\xEAn \u0110\u1EA1i h\u1ED9i, nhi\u1EC7m k\u1EF3 v\xE0 ng\xE0y t\u1ED5 ch\u1EE9c l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  const r = db.prepare(`
      INSERT INTO congresses (school_year_id, title, term, theme, event_date, location, banner_url, program_text, is_active)
      VALUES (?, ?, ?, ?, ?, ?, '/src/assets/images/congress_daihoi_hall_1796967644400.jpg', ?, 1)
    `).run(sy.id, title.trim(), term.trim(), theme || "", eventDate, location || "", programText || "");
  logAudit(db, req.authUser.id, req.authUser.username, "CREATE_CONGRESS", "congress", Number(r.lastInsertRowid), `T\u1EA1o \u0110\u1EA1i h\u1ED9i ${term}`);
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});
eventsAndToolsRouter.put("/congresses/:id", requirePermission("congress", "edit"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { programText, summaryReport, directionText, resolutionText, minutesText, electionResults } = req.body;
  db.prepare(`
    UPDATE congresses SET
      program_text = COALESCE(?, program_text),
      summary_report = COALESCE(?, summary_report),
      direction_text = COALESCE(?, direction_text),
      resolution_text = COALESCE(?, resolution_text),
      minutes_text = COALESCE(?, minutes_text),
      election_results_json = COALESCE(?, election_results_json)
    WHERE id = ?
  `).run(
    programText !== void 0 ? String(programText) : null,
    summaryReport !== void 0 ? String(summaryReport) : null,
    directionText !== void 0 ? String(directionText) : null,
    resolutionText !== void 0 ? String(resolutionText) : null,
    minutesText !== void 0 ? String(minutesText) : null,
    electionResults ? JSON.stringify(electionResults) : null,
    id
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/congresses/:id/detail", requirePermission("congress", "view"), (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const congress = db.prepare("SELECT * FROM congresses WHERE id = ?").get(congressId);
  if (!congress) {
    res.status(404).json({ error: "\u0110\u1EA1i h\u1ED9i kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  const delegates = db.prepare("SELECT * FROM congress_delegates WHERE congress_id = ? ORDER BY id ASC").all(congressId);
  const wishes = db.prepare("SELECT * FROM congress_wishes WHERE congress_id = ? ORDER BY id DESC").all(congressId);
  res.json({ congress, delegates, wishes });
});
eventsAndToolsRouter.post("/congresses/:id/delegates", requirePermission("congress", "edit"), (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const { memberId, teamId, delegateCode, fullName, unitName, category, position } = req.body;
  if (!fullName?.trim()) {
    res.status(400).json({ error: "H\u1ECD t\xEAn \u0111\u1EA1i bi\u1EC3u l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const count = db.prepare("SELECT COUNT(*) as c FROM congress_delegates WHERE congress_id = ?").get(congressId).c;
  const code = (delegateCode || `DB${String(count + 1).padStart(3, "0")}`).trim().toUpperCase();
  const dup = db.prepare("SELECT id FROM congress_delegates WHERE congress_id = ? AND delegate_code = ?").get(congressId, code);
  if (dup) {
    res.status(409).json({ error: `M\xE3 \u0111\u1EA1i bi\u1EC3u ${code} \u0111\xE3 t\u1ED3n t\u1EA1i.` });
    return;
  }
  const qrToken = generateQrToken("DH");
  const r = db.prepare(`
      INSERT INTO congress_delegates (congress_id, member_id, team_id, delegate_code, full_name, unit_name, category, position, qr_token)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    congressId,
    memberId || null,
    teamId || null,
    code,
    fullName.trim(),
    (unitName || "").trim(),
    category || "\u0110\u1EA1i bi\u1EC3u ch\xEDnh th\u1EE9c",
    position || "\u0110\u1EA1i bi\u1EC3u",
    qrToken
  );
  logAudit(db, req.authUser.id, req.authUser.username, "ADD_DELEGATE", "congress", congressId, `Th\xEAm \u0111\u1EA1i bi\u1EC3u ${fullName} (${code})`);
  res.json({ ok: true, id: Number(r.lastInsertRowid), delegateCode: code, qrToken });
});
eventsAndToolsRouter.post("/congresses/:id/delegates/batch", requirePermission("congress", "edit"), (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "Danh s\xE1ch nh\u1EADp tr\u1ED1ng." });
    return;
  }
  let count = db.prepare("SELECT COUNT(*) as c FROM congress_delegates WHERE congress_id = ?").get(congressId).c;
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO congress_delegates (congress_id, delegate_code, full_name, unit_name, category, position, qr_token)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  let added = 0;
  for (const item of items) {
    if (!item.fullName?.trim()) continue;
    count++;
    const code = (item.delegateCode || `DB${String(count).padStart(3, "0")}`).trim().toUpperCase();
    stmt.run(
      congressId,
      code,
      item.fullName.trim(),
      (item.unitName || "").trim(),
      item.category || "\u0110\u1EA1i bi\u1EC3u ch\xEDnh th\u1EE9c",
      item.position || "\u0110\u1EA1i bi\u1EC3u",
      generateQrToken("DH")
    );
    added++;
  }
  res.json({ ok: true, added });
});
eventsAndToolsRouter.post("/congresses/:id/delegates/:delId/regenerate-qr", requirePermission("congress", "edit"), (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const delId = Number(req.params.delId);
  const newToken = generateQrToken("DH");
  db.prepare("UPDATE congress_delegates SET qr_token = ? WHERE id = ? AND congress_id = ?").run(newToken, delId, congressId);
  db.prepare("UPDATE qr_attendance SET qr_token = ? WHERE entity_type = 'congress' AND entity_id = ? AND target_id = ?").run(
    newToken,
    congressId,
    delId
  );
  logAudit(db, req.authUser.id, req.authUser.username, "REGEN_QR", "congress", delId, "T\u1EA1o l\u1EA1i m\xE3 QR \u0111\u1EA1i bi\u1EC3u (m\xE3 c\u0169 \u0111\xE3 v\xF4 hi\u1EC7u)");
  res.json({ ok: true, qrToken: newToken });
});
eventsAndToolsRouter.delete("/congresses/:id/delegates/:delId", requirePermission("congress", "edit"), (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const delId = Number(req.params.delId);
  const del = db.prepare("SELECT full_name, delegate_code FROM congress_delegates WHERE id = ? AND congress_id = ?").get(delId, congressId);
  if (!del) {
    res.status(404).json({ error: "\u0110\u1EA1i bi\u1EC3u kh\xF4ng t\u1ED3n t\u1EA1i." });
    return;
  }
  db.prepare("DELETE FROM qr_attendance WHERE entity_type = 'congress' AND entity_id = ? AND target_id = ?").run(congressId, delId);
  db.prepare("DELETE FROM congress_delegates WHERE id = ?").run(delId);
  logAudit(db, req.authUser.id, req.authUser.username, "DELETE_DELEGATE", "congress", congressId, `X\xF3a \u0111\u1EA1i bi\u1EC3u ${del.full_name} (${del.delegate_code}) v\xE0 v\xF4 hi\u1EC7u h\xF3a QR`);
  res.json({ ok: true });
});
eventsAndToolsRouter.post("/congresses/:id/delegates/bulk-delete", requirePermission("congress", "edit"), (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: "Ch\u01B0a ch\u1ECDn \u0111\u1EA1i bi\u1EC3u \u0111\u1EC3 x\xF3a." });
    return;
  }
  let removed = 0;
  for (const id of ids) {
    const delId = Number(id);
    db.prepare("DELETE FROM qr_attendance WHERE entity_type = 'congress' AND entity_id = ? AND target_id = ?").run(congressId, delId);
    const r = db.prepare("DELETE FROM congress_delegates WHERE id = ? AND congress_id = ?").run(delId, congressId);
    removed += Number(r.changes);
  }
  logAudit(db, req.authUser.id, req.authUser.username, "BULK_DELETE_DELEGATES", "congress", congressId, `X\xF3a ${removed} \u0111\u1EA1i bi\u1EC3u v\xE0 v\xF4 hi\u1EC7u h\xF3a QR`);
  res.json({ ok: true, removed });
});
eventsAndToolsRouter.put("/congresses/:id/wishes/:wishId", requirePermission("congress", "approve"), (req, res) => {
  const db = getDb();
  const wishId = Number(req.params.wishId);
  const { status, message } = req.body;
  db.prepare("UPDATE congress_wishes SET status = COALESCE(?, status), message = COALESCE(?, message) WHERE id = ?").run(
    status || null,
    message !== void 0 ? message.trim() : null,
    wishId
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.delete("/congresses/:id/wishes/:wishId", requirePermission("congress", "delete"), (req, res) => {
  const db = getDb();
  db.prepare("DELETE FROM congress_wishes WHERE id = ?").run(Number(req.params.wishId));
  res.json({ ok: true });
});
function loadAttendanceTargets(entityType, entityId) {
  const db = getDb();
  if (entityType === "contest") {
    return db.prepare(`
        SELECT id, full_name as fullName, unit_name as unitName, sbd as code, qr_token as qrToken, 'Th\xED sinh' as category
        FROM contest_candidates WHERE contest_id = ? AND approval_status = '\u0110\xE3 duy\u1EC7t'
        ORDER BY id ASC
      `).all(entityId);
  }
  if (entityType === "congress") {
    return db.prepare(`
        SELECT id, full_name as fullName, unit_name as unitName, delegate_code as code, qr_token as qrToken, category
        FROM congress_delegates WHERE congress_id = ?
        ORDER BY id ASC
      `).all(entityId);
  }
  if (entityType === "event") {
    return db.prepare(`
        SELECT id, full_name as fullName, unit_name as unitName, ('EV' || id) as code, qr_token as qrToken, status as category
        FROM event_participants WHERE event_id = ? AND status = '\u0110\xE3 duy\u1EC7t'
        ORDER BY id ASC
      `).all(entityId);
  }
  return db.prepare(`
      SELECT id, full_name as fullName, unit_name as unitName, ('CLB' || id) as code, qr_token as qrToken, role as category
      FROM club_members WHERE club_id = ?
      ORDER BY id ASC
    `).all(entityId);
}
eventsAndToolsRouter.get("/qr-attendance/:entityType/:entityId", (req, res) => {
  const db = getDb();
  const entityType = req.params.entityType;
  const entityId = Number(req.params.entityId);
  const sessionLabel = String(req.query.session || "Phi\xEAn ch\xEDnh");
  const targets = loadAttendanceTargets(entityType, entityId);
  const targetIds = new Set(targets.map((t) => t.id));
  const rawRecords = db.prepare("SELECT * FROM qr_attendance WHERE entity_type = ? AND entity_id = ? AND session_label = ?").all(entityType, entityId, sessionLabel);
  const validRecords = rawRecords.filter((r) => targetIds.has(r.target_id));
  const recMap = new Map(validRecords.map((r) => [r.target_id, r]));
  let present = 0;
  let late = 0;
  const byUnit = {};
  const roster = targets.map((t) => {
    const rec = recMap.get(t.id);
    const unit = t.unitName || "Kh\xE1c";
    if (!byUnit[unit]) byUnit[unit] = { total: 0, present: 0 };
    byUnit[unit].total++;
    if (rec) {
      if (rec.status === "C\xF3 m\u1EB7t") {
        present++;
        byUnit[unit].present++;
      } else if (rec.status === "\u0110i tr\u1EC5") {
        late++;
        byUnit[unit].present++;
      }
    }
    return {
      ...t,
      attendanceId: rec?.id ?? null,
      attendanceStatus: rec?.status ?? "Ch\u01B0a \u0111i\u1EC3m danh",
      method: rec?.method ?? null,
      checkedAt: rec?.checked_at ?? null
    };
  });
  res.json({
    sessionLabel,
    stats: {
      total: targets.length,
      present,
      late,
      absent: Math.max(0, targets.length - present - late),
      byUnit
    },
    roster
  });
});
eventsAndToolsRouter.post("/qr-attendance/:entityType/:entityId/scan", (req, res) => {
  const db = getDb();
  const entityType = req.params.entityType;
  const entityId = Number(req.params.entityId);
  const { qrToken, targetId, sessionLabel, status, method } = req.body;
  const session = sessionLabel || "Phi\xEAn ch\xEDnh";
  const targets = loadAttendanceTargets(entityType, entityId);
  const matched = targetId ? targets.find((t) => t.id === Number(targetId)) : targets.find((t) => t.qrToken.toUpperCase() === String(qrToken || "").trim().toUpperCase());
  if (!matched) {
    res.status(404).json({
      error: "M\xE3 QR kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c th\xE0nh vi\xEAn \u0111\xE3 b\u1ECB x\xF3a kh\u1ECFi danh s\xE1ch."
    });
    return;
  }
  const existing = db.prepare("SELECT id, checked_at, status FROM qr_attendance WHERE entity_type = ? AND entity_id = ? AND session_label = ? AND target_id = ?").get(entityType, entityId, session, matched.id);
  if (existing && !targetId) {
    res.status(409).json({
      duplicate: true,
      target: matched,
      error: `\u0110\xE3 \u0111i\u1EC3m danh tr\u01B0\u1EDBc \u0111\xF3 l\xFAc ${existing.checked_at} (${matched.fullName} - ${matched.code}).`
    });
    return;
  }
  const attStatus = status === "\u0110i tr\u1EC5" ? "\u0110i tr\u1EC5" : status === "V\u1EAFng m\u1EB7t" ? "V\u1EAFng m\u1EB7t" : "C\xF3 m\u1EB7t";
  const attMethod = method === "Th\u1EE7 c\xF4ng" ? "Th\u1EE7 c\xF4ng" : "QR";
  db.prepare(`
    INSERT INTO qr_attendance (entity_type, entity_id, session_label, target_id, qr_token, status, method, checked_by, checked_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(entity_type, entity_id, session_label, target_id) DO UPDATE SET
      status = excluded.status,
      method = excluded.method,
      checked_by = excluded.checked_by,
      checked_at = datetime('now')
  `).run(entityType, entityId, session, matched.id, matched.qrToken, attStatus, attMethod, req.authUser.id);
  res.json({
    ok: true,
    target: matched,
    status: attStatus,
    checkedAt: (/* @__PURE__ */ new Date()).toISOString()
  });
});
eventsAndToolsRouter.delete("/qr-attendance/:entityType/:entityId/:targetId", (req, res) => {
  const db = getDb();
  const entityType = req.params.entityType;
  const entityId = Number(req.params.entityId);
  const targetId = Number(req.params.targetId);
  const sessionLabel = String(req.query.session || "Phi\xEAn ch\xEDnh");
  db.prepare("DELETE FROM qr_attendance WHERE entity_type = ? AND entity_id = ? AND session_label = ? AND target_id = ?").run(
    entityType,
    entityId,
    sessionLabel,
    targetId
  );
  logAudit(db, req.authUser.id, req.authUser.username, "CANCEL_ATTENDANCE", entityType, targetId, "H\u1EE7y \u0111i\u1EC3m danh");
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/events", requirePermission("events", "view"), (_req, res) => {
  const db = getDb();
  const events = db.prepare("SELECT * FROM events ORDER BY start_at ASC").all();
  const participants = db.prepare("SELECT * FROM event_participants ORDER BY id DESC").all();
  res.json({ events, participants });
});
eventsAndToolsRouter.post("/events", requirePermission("events", "create"), (req, res) => {
  const db = getDb();
  const { title, eventType, description, startAt, endAt, location, organizer, maxParticipants, isPublic } = req.body;
  if (!String(title || "").trim() || !startAt) {
    res.status(400).json({ error: "T\xEAn s\u1EF1 ki\u1EC7n v\xE0 th\u1EDDi gian l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  const r = db.prepare(`
      INSERT INTO events (school_year_id, title, event_type, description, start_at, end_at, location, organizer, max_participants, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    sy.id,
    String(title).trim(),
    String(eventType || "Sinh ho\u1EA1t \u0110\u1ED9i"),
    String(description || ""),
    String(startAt),
    String(endAt || startAt),
    String(location || ""),
    String(organizer || "Li\xEAn \u0111\u1ED9i"),
    Number(maxParticipants) || 0,
    isPublic === false ? 0 : 1
  );
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});
eventsAndToolsRouter.post("/events/:id/participants", requirePermission("events", "edit"), (req, res) => {
  const db = getDb();
  const eventId = Number(req.params.id);
  const { fullName, unitName } = req.body;
  if (!fullName?.trim()) {
    res.status(400).json({ error: "T\xEAn ng\u01B0\u1EDDi tham gia l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare("INSERT INTO event_participants (event_id, full_name, unit_name, qr_token, status) VALUES (?, ?, ?, ?, '\u0110\xE3 duy\u1EC7t')").run(
    eventId,
    fullName.trim(),
    (unitName || "").trim(),
    generateQrToken("EV")
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.put("/events/:id/participants/:pid", requirePermission("events", "approve"), (req, res) => {
  const db = getDb();
  const { status } = req.body;
  db.prepare("UPDATE event_participants SET status = ? WHERE id = ?").run(status || "\u0110\xE3 duy\u1EC7t", Number(req.params.pid));
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/clubs", requirePermission("clubs", "view"), (_req, res) => {
  const db = getDb();
  const clubs = db.prepare("SELECT * FROM clubs ORDER BY id ASC").all();
  const members = db.prepare("SELECT * FROM club_members ORDER BY id ASC").all();
  res.json({ clubs, members });
});
eventsAndToolsRouter.post("/clubs", requirePermission("clubs", "create"), (req, res) => {
  const db = getDb();
  const { name, description, scheduleText, leadName } = req.body;
  if (!name?.trim()) {
    res.status(400).json({ error: "T\xEAn c\xE2u l\u1EA1c b\u1ED9 l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare("INSERT INTO clubs (name, description, schedule_text, lead_name) VALUES (?, ?, ?, ?)").run(
    name.trim(),
    description || "",
    scheduleText || "",
    leadName || ""
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.post("/clubs/:id/members", requirePermission("clubs", "edit"), (req, res) => {
  const db = getDb();
  const clubId = Number(req.params.id);
  const { fullName, unitName, role } = req.body;
  if (!fullName?.trim()) {
    res.status(400).json({ error: "H\u1ECD t\xEAn th\xE0nh vi\xEAn l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare("INSERT INTO club_members (club_id, full_name, unit_name, role, qr_token) VALUES (?, ?, ?, ?, ?)").run(
    clubId,
    fullName.trim(),
    unitName || "",
    role || "Th\xE0nh vi\xEAn",
    generateQrToken("CLB")
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/duty-tasks", requirePermission("duty_tasks", "view"), (_req, res) => {
  const db = getDb();
  const duties = db.prepare("SELECT * FROM duty_schedules ORDER BY duty_date DESC").all();
  const tasks = db.prepare("SELECT * FROM tasks ORDER BY id DESC").all();
  res.json({ duties, tasks });
});
eventsAndToolsRouter.post("/duty-schedules", requirePermission("duty_tasks", "create"), (req, res) => {
  const db = getDb();
  const { dutyDate, dutyType, area, targetTeams, assignedTo, note } = req.body;
  if (!dutyDate || !assignedTo?.trim()) {
    res.status(400).json({ error: "Ng\xE0y tr\u1EF1c v\xE0 ng\u01B0\u1EDDi ph\u1EE5 tr\xE1ch l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  db.prepare("INSERT INTO duty_schedules (school_year_id, duty_date, duty_type, area, target_teams, assigned_to, note) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    sy.id,
    dutyDate,
    dutyType || "Tr\u1EF1c Sao \u0111\u1ECF",
    area || "",
    targetTeams || "",
    assignedTo.trim(),
    note || ""
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.post("/tasks", requirePermission("duty_tasks", "create"), (req, res) => {
  const db = getDb();
  const { title, description, assignedRoleCode, dueDate } = req.body;
  if (!title?.trim() || !dueDate) {
    res.status(400).json({ error: "T\xEAn nhi\u1EC7m v\u1EE5 v\xE0 th\u1EDDi h\u1EA1n l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare("INSERT INTO tasks (title, description, assigned_role_code, due_date, created_by) VALUES (?, ?, ?, ?, ?)").run(
    title.trim(),
    description || "",
    assignedRoleCode || "bch_liendoi",
    dueDate,
    req.authUser.id
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.put("/tasks/:id", requirePermission("duty_tasks", "edit"), (req, res) => {
  const db = getDb();
  const { status, evidenceNote } = req.body;
  db.prepare("UPDATE tasks SET status = COALESCE(?, status), evidence_note = COALESCE(?, evidence_note) WHERE id = ?").run(
    status || null,
    evidenceNote !== void 0 ? evidenceNote : null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/forms", requirePermission("forms", "view"), (_req, res) => {
  const db = getDb();
  const forms = db.prepare("SELECT * FROM forms ORDER BY id DESC").all();
  const responses = db.prepare("SELECT * FROM form_responses ORDER BY id DESC").all();
  res.json({
    forms: forms.map((f) => ({ ...f, fields: JSON.parse(String(f.fields_json || "[]")) })),
    responses: responses.map((r) => ({ ...r, answers: JSON.parse(String(r.answers_json || "{}")) }))
  });
});
eventsAndToolsRouter.post("/forms", requirePermission("forms", "create"), (req, res) => {
  const db = getDb();
  const { title, formType, description, fields, isAnonymous, targetScope } = req.body;
  if (!String(title || "").trim()) {
    res.status(400).json({ error: "Ti\xEAu \u0111\u1EC1 bi\u1EC3u m\u1EABu l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const shareCode = `BM-${import_node_crypto3.default.randomBytes(3).toString("hex").toUpperCase()}`;
  db.prepare(`
    INSERT INTO forms (title, form_type, description, fields_json, is_anonymous, target_scope, share_code)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(title).trim(),
    String(formType || "Kh\u1EA3o s\xE1t"),
    String(description || ""),
    JSON.stringify(Array.isArray(fields) ? fields : []),
    isAnonymous ? 1 : 0,
    String(targetScope || "T\u1EA5t c\u1EA3"),
    shareCode
  );
  res.json({ ok: true, shareCode });
});
eventsAndToolsRouter.put("/form-responses/:id", requirePermission("forms", "approve"), (req, res) => {
  const db = getDb();
  const { approvalStatus } = req.body;
  db.prepare("UPDATE form_responses SET approval_status = ? WHERE id = ?").run(approvalStatus || "\u0110\xE3 duy\u1EC7t", Number(req.params.id));
  res.json({ ok: true });
});
eventsAndToolsRouter.delete("/forms/:id", requirePermission("forms", "delete"), (req, res) => {
  const db = getDb();
  db.prepare("DELETE FROM forms WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/tests", requirePermission("tests", "view"), (_req, res) => {
  const db = getDb();
  const tests = db.prepare("SELECT * FROM online_tests ORDER BY id DESC").all();
  const attempts = db.prepare("SELECT * FROM test_attempts ORDER BY id DESC LIMIT 200").all();
  res.json({
    tests: tests.map((t) => ({ ...t, questions: JSON.parse(String(t.questions_json || "[]")) })),
    attempts
  });
});
eventsAndToolsRouter.post("/tests", requirePermission("tests", "create"), (req, res) => {
  const db = getDb();
  const { title, topic, badgeId, durationMinutes, maxAttempts, questions } = req.body;
  if (!String(title || "").trim()) {
    res.status(400).json({ error: "T\xEAn b\xE0i ki\u1EC3m tra l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const testCode = `KT-${import_node_crypto3.default.randomBytes(3).toString("hex").toUpperCase()}`;
  db.prepare(`
    INSERT INTO online_tests (title, topic, badge_id, test_code, duration_minutes, max_attempts, questions_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(title).trim(),
    String(topic || "Ki\u1EBFn th\u1EE9c \u0110\u1ED9i"),
    badgeId ? Number(badgeId) : null,
    testCode,
    Number(durationMinutes) || 15,
    Number(maxAttempts) || 2,
    JSON.stringify(Array.isArray(questions) ? questions : [])
  );
  res.json({ ok: true, testCode });
});
eventsAndToolsRouter.put("/test-attempts/:id/grade", requirePermission("tests", "score"), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { manualScore } = req.body;
  const row = db.prepare("SELECT auto_score FROM test_attempts WHERE id = ?").get(id);
  if (!row) {
    res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y b\xE0i l\xE0m." });
    return;
  }
  const mScore = Number(manualScore) || 0;
  db.prepare("UPDATE test_attempts SET manual_score = ?, total_score = ?, status = '\u0110\xE3 ch\u1EA5m' WHERE id = ?").run(
    mScore,
    row.auto_score + mScore,
    id
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/plans", requirePermission("plans_reports", "view"), (_req, res) => {
  const db = getDb();
  res.json({ plans: db.prepare("SELECT * FROM plans_reports ORDER BY id DESC").all() });
});
eventsAndToolsRouter.post("/plans", requirePermission("plans_reports", "create"), (req, res) => {
  const db = getDb();
  const { planType, title, targetValue, progressPct, dueDate, status, notes } = req.body;
  if (!String(title || "").trim()) {
    res.status(400).json({ error: "Ti\xEAu \u0111\u1EC1 k\u1EBF ho\u1EA1ch l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  db.prepare("INSERT INTO plans_reports (school_year_id, plan_type, title, target_value, progress_pct, due_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    sy.id,
    String(planType || "K\u1EBF ho\u1EA1ch th\xE1ng"),
    String(title).trim(),
    String(targetValue || ""),
    Number(progressPct) || 0,
    String(dueDate || ""),
    String(status || "\u0110ang th\u1EF1c hi\u1EC7n"),
    String(notes || "")
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.put("/plans/:id", requirePermission("plans_reports", "edit"), (req, res) => {
  const db = getDb();
  const { progressPct, status } = req.body;
  db.prepare("UPDATE plans_reports SET progress_pct = COALESCE(?, progress_pct), status = COALESCE(?, status) WHERE id = ?").run(
    progressPct !== void 0 ? Number(progressPct) : null,
    status || null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/certificates", requirePermission("achievements", "view"), (_req, res) => {
  const db = getDb();
  res.json({ certificates: db.prepare("SELECT * FROM certificates ORDER BY id DESC").all() });
});
eventsAndToolsRouter.post("/certificates", requirePermission("achievements", "create"), (req, res) => {
  const db = getDb();
  const { certType, recipientName, recipientUnit, memberId, achievementTitle, issuedDate } = req.body;
  if (!String(recipientName || "").trim() || !String(achievementTitle || "").trim()) {
    res.status(400).json({ error: "T\xEAn ng\u01B0\u1EDDi nh\u1EADn v\xE0 n\u1ED9i dung khen th\u01B0\u1EDFng l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  const verifyCode = `CN-${import_node_crypto3.default.randomBytes(3).toString("hex").toUpperCase()}`;
  db.prepare(`
    INSERT INTO certificates (school_year_id, cert_type, recipient_name, recipient_unit, member_id, achievement_title, issued_date, verify_code)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sy.id,
    String(certType || "Gi\u1EA5y ch\u1EE9ng nh\u1EADn"),
    String(recipientName).trim(),
    String(recipientUnit || ""),
    memberId ? Number(memberId) : null,
    String(achievementTitle).trim(),
    String(issuedDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)),
    verifyCode
  );
  logAudit(db, req.authUser.id, req.authUser.username, "ISSUE_CERT", "achievements", verifyCode, `C\u1EA5p gi\u1EA5y ch\u1EE9ng nh\u1EADn cho ${String(recipientName)}`);
  res.json({ ok: true, verifyCode });
});
eventsAndToolsRouter.post("/certificates/:id/revoke", requirePermission("achievements", "edit"), (req, res) => {
  const db = getDb();
  db.prepare("UPDATE certificates SET is_revoked = 1 WHERE id = ?").run(Number(req.params.id));
  logAudit(db, req.authUser.id, req.authUser.username, "REVOKE_CERT", "achievements", req.params.id, "Thu h\u1ED3i gi\u1EA5y ch\u1EE9ng nh\u1EADn");
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/equipment", requirePermission("equipment", "view"), (_req, res) => {
  const db = getDb();
  res.json({ equipment: db.prepare("SELECT * FROM equipment ORDER BY id DESC").all() });
});
eventsAndToolsRouter.post("/equipment", requirePermission("equipment", "create"), (req, res) => {
  const db = getDb();
  const { name, category, quantity, conditionStatus, custodian } = req.body;
  if (!String(name || "").trim()) {
    res.status(400).json({ error: "T\xEAn thi\u1EBFt b\u1ECB l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  db.prepare("INSERT INTO equipment (name, category, quantity, condition_status, custodian) VALUES (?, ?, ?, ?, ?)").run(
    String(name).trim(),
    String(category || "D\u1EE5ng c\u1EE5 \u0110\u1ED9i"),
    Number(quantity) || 1,
    String(conditionStatus || "T\u1ED1t"),
    String(custodian || "")
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.put("/equipment/:id", requirePermission("equipment", "edit"), (req, res) => {
  const db = getDb();
  const { borrowStatus, borrowedBy, conditionStatus } = req.body;
  db.prepare(`
    UPDATE equipment SET
      borrow_status = COALESCE(?, borrow_status),
      borrowed_by = COALESCE(?, borrowed_by),
      condition_status = COALESCE(?, condition_status),
      updated_at = datetime('now')
    WHERE id = ?
  `).run(borrowStatus || null, borrowedBy !== void 0 ? borrowedBy : null, conditionStatus || null, Number(req.params.id));
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/finance", requirePermission("finance", "view"), (_req, res) => {
  const db = getDb();
  const entries = db.prepare("SELECT * FROM finance_entries ORDER BY entry_date DESC, id DESC").all();
  let totalIn = 0;
  let totalOut = 0;
  for (const e of entries) {
    if (e.status === "\u0110\xE3 duy\u1EC7t") {
      if (e.entry_type === "Thu") totalIn += e.amount;
      else totalOut += e.amount;
    }
  }
  res.json({ entries, summary: { totalIn, totalOut, balance: totalIn - totalOut } });
});
eventsAndToolsRouter.post("/finance", requirePermission("finance", "create"), (req, res) => {
  const db = getDb();
  const { entryType, category, title, amount, entryDate, activityName, voucherRef } = req.body;
  if (!String(title || "").trim() || !amount) {
    res.status(400).json({ error: "N\u1ED9i dung v\xE0 s\u1ED1 ti\u1EC1n l\xE0 b\u1EAFt bu\u1ED9c." });
    return;
  }
  const sy = db.prepare("SELECT id FROM school_years WHERE is_current = 1 LIMIT 1").get();
  db.prepare(`
    INSERT INTO finance_entries (school_year_id, entry_type, category, title, amount, entry_date, activity_name, voucher_ref, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sy.id,
    entryType === "Chi" ? "Chi" : "Thu",
    String(category || "Ho\u1EA1t \u0111\u1ED9ng \u0110\u1ED9i"),
    String(title).trim(),
    Math.max(0, Math.round(Number(amount))),
    String(entryDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)),
    String(activityName || ""),
    String(voucherRef || ""),
    req.authUser.id
  );
  res.json({ ok: true });
});
eventsAndToolsRouter.get("/suggestions", requirePermission("suggestions", "view"), (_req, res) => {
  const db = getDb();
  res.json({ suggestions: db.prepare("SELECT * FROM suggestions ORDER BY id DESC").all() });
});
eventsAndToolsRouter.put("/suggestions/:id", requirePermission("suggestions", "edit"), (req, res) => {
  const db = getDb();
  const { replyText, status, assignedTo } = req.body;
  db.prepare("UPDATE suggestions SET reply_text = COALESCE(?, reply_text), status = COALESCE(?, status), assigned_to = COALESCE(?, assigned_to) WHERE id = ?").run(
    replyText !== void 0 ? replyText : null,
    status || null,
    assignedTo || null,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

// server.ts
async function createApp(options = {}) {
  const app = (0, import_express5.default)();
  app.set("trust proxy", true);
  app.use(import_express5.default.json({ limit: "5mb" }));
  getDb();
  app.use("/api", publicAndAuthRouter);
  app.use("/api", coreAdminRouter);
  app.use("/api", operationsRouter);
  app.use("/api", eventsAndToolsRouter);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint kh\xF4ng t\u1ED3n t\u1EA1i." });
  });
  if (options.mountVite !== false && process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_node_path2.default.resolve(process.cwd(), "dist");
    app.use(import_express5.default.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(import_node_path2.default.join(distPath, "index.html"));
    });
  }
  return app;
}
var isMain = typeof process !== "undefined" && process.argv[1] && import_node_path2.default.resolve(process.argv[1]).endsWith("server.ts");
if (isMain) {
  const port = Number(process.env.PORT) || 3e3;
  createApp({ mountVite: process.env.NODE_ENV !== "production" }).then((app) => {
    app.listen(port, "0.0.0.0", () => {
      console.log(`Hau Giang Lien Doi server listening on http://0.0.0.0:${port}`);
    });
  }).catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  createApp
});
