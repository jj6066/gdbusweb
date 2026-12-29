PRAGMA journal_mode=DELETE;
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS staff (
 account TEXT PRIMARY KEY, name TEXT NOT NULL, pwd_hash TEXT NOT NULL,
 dept TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
 role TEXT NOT NULL DEFAULT 'staff' CHECK(role IN ('admin','staff','lead')),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), pwd_reset INTEGER NOT NULL DEFAULT 0 CHECK(pwd_reset IN (0,1)),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK((account='admin' AND role='admin' AND active=1) OR (account<>'admin' AND role IN ('staff','lead')))
);
CREATE TABLE IF NOT EXISTS login_log (
 id INTEGER PRIMARY KEY, account TEXT NOT NULL, action TEXT NOT NULL,
 ok INTEGER NOT NULL CHECK(ok IN(0,1)), reason TEXT NOT NULL DEFAULT '', ip TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS op_log (
 id INTEGER PRIMARY KEY, account TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL,
 module TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '',
 ok INTEGER NOT NULL CHECK(ok IN(0,1)), ip TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notice (
 id INTEGER PRIMARY KEY, title TEXT NOT NULL, type TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', content TEXT NOT NULL,
 image TEXT NOT NULL DEFAULT '', banner INTEGER NOT NULL DEFAULT 0 CHECK(banner IN(0,1)), sort INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN('draft','scheduled','published','offline','archived')),
 pub_at TEXT, start_at TEXT, end_at TEXT, note TEXT NOT NULL DEFAULT '',
 created_by TEXT NOT NULL REFERENCES staff(account), updated_by TEXT NOT NULL REFERENCES staff(account),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK(end_at IS NULL OR start_at IS NULL OR end_at>start_at)
);
CREATE TABLE IF NOT EXISTS notice_file (
 id INTEGER PRIMARY KEY, notice_id INTEGER NOT NULL REFERENCES notice(id) ON DELETE CASCADE,
 name TEXT NOT NULL, path TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS notice_pub ON notice(status,pub_at,start_at,end_at);
CREATE INDEX IF NOT EXISTS login_time ON login_log(created_at);
CREATE INDEX IF NOT EXISTS op_time ON op_log(created_at);
CREATE INDEX IF NOT EXISTS file_notice ON notice_file(notice_id);
CREATE TRIGGER IF NOT EXISTS keep_admin BEFORE DELETE ON staff WHEN old.account='admin' BEGIN SELECT RAISE(ABORT,'admin cannot be deleted'); END;
CREATE TRIGGER IF NOT EXISTS fixed_account BEFORE UPDATE OF account ON staff WHEN old.account<>new.account BEGIN SELECT RAISE(ABORT,'account cannot be changed'); END;

-- Operational master data and independently copied route schedules.
CREATE TABLE IF NOT EXISTS depot (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name))>0), addr TEXT NOT NULL DEFAULT '',
 lng REAL CHECK(lng IS NULL OR lng BETWEEN -180 AND 180), lat REAL CHECK(lat IS NULL OR lat BETWEEN -90 AND 90),
 phone1 TEXT NOT NULL DEFAULT '', phone2 TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)),
 note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stop (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name))>0), addr TEXT NOT NULL DEFAULT '',
 lng REAL CHECK(lng IS NULL OR lng BETWEEN -180 AND 180), lat REAL CHECK(lat IS NULL OR lat BETWEEN -90 AND 90),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)), note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS timetable (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name))>0),
 type TEXT NOT NULL CHECK(type IN('weekday','holiday','special')), dir TEXT NOT NULL CHECK(dir IN('out','back','both')),
 start_on TEXT, end_on TEXT, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)),
 note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK(end_on IS NULL OR start_on IS NULL OR end_on>=start_on)
);
CREATE TABLE IF NOT EXISTS time_slot (
 id INTEGER PRIMARY KEY, tt_id INTEGER NOT NULL REFERENCES timetable(id) ON DELETE CASCADE,
 time TEXT NOT NULL CHECK(time GLOB '[0-2][0-9]:[0-5][0-9]' AND substr(time,1,2)<='23'),
 sort INTEGER NOT NULL CHECK(sort>0), note TEXT NOT NULL DEFAULT '', UNIQUE(tt_id,sort)
);
CREATE TABLE IF NOT EXISTS route (
 id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE CHECK(length(trim(code))>0), name TEXT NOT NULL CHECK(length(trim(name))>0),
 depot_id INTEGER NOT NULL REFERENCES depot(id), start_on TEXT, end_on TEXT,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)), note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK(end_on IS NULL OR start_on IS NULL OR end_on>=start_on)
);
CREATE TABLE IF NOT EXISTS route_stop (
 id INTEGER PRIMARY KEY, route_id INTEGER NOT NULL REFERENCES route(id) ON DELETE CASCADE, stop_id INTEGER NOT NULL REFERENCES stop(id),
 dir TEXT NOT NULL CHECK(dir IN('out','back')), sort INTEGER NOT NULL CHECK(sort>0), note TEXT NOT NULL DEFAULT '', UNIQUE(route_id,dir,sort)
);
CREATE TABLE IF NOT EXISTS route_time (
 id INTEGER PRIMARY KEY, route_id INTEGER NOT NULL REFERENCES route(id) ON DELETE CASCADE,
 type TEXT NOT NULL CHECK(type IN('weekday','holiday','special')), dir TEXT NOT NULL CHECK(dir IN('out','back')),
 date TEXT, time TEXT NOT NULL CHECK(time GLOB '[0-2][0-9]:[0-5][0-9]' AND substr(time,1,2)<='23'),
 sort INTEGER NOT NULL CHECK(sort>0), note TEXT NOT NULL DEFAULT '',
 CHECK((type='special' AND date IS NOT NULL) OR (type IN('weekday','holiday') AND date IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS route_time_order ON route_time(route_id,type,dir,coalesce(date,''),sort);
CREATE INDEX IF NOT EXISTS route_depot ON route(depot_id);
CREATE INDEX IF NOT EXISTS route_stop_stop ON route_stop(stop_id);
CREATE INDEX IF NOT EXISTS slot_table ON time_slot(tt_id);

CREATE TABLE IF NOT EXISTS faq (
 id INTEGER PRIMARY KEY,
 type TEXT NOT NULL CHECK(type IN ('complaint','fare_card','lost_item','bus_service','accessibility')),
 question TEXT NOT NULL CHECK(length(trim(question))>0),
 answer TEXT NOT NULL CHECK(length(trim(answer))>0),
 sort INTEGER NOT NULL DEFAULT 0,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)),
 ref TEXT UNIQUE,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS faq_public ON faq(active,type,sort,id);
