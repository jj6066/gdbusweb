-- 港都客運乘客服務平台 PostgreSQL 16 schema
-- Derived from 港都客運官網_需求說明書_v1.0.  Safe to rerun on an empty gdbus database.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE case_type AS ENUM ('CP', 'LB', 'RF', 'LF');
CREATE TYPE case_status AS ENUM ('RECEIVED', 'IN_PROGRESS', 'WAITING_PASSENGER', 'REPLIED', 'CLOSED', 'CANCELLED');
CREATE TYPE case_priority AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');
CREATE TYPE case_source AS ENUM ('WEB_FORM', 'AI', 'BACK_OFFICE', 'PHONE', 'IMPORT');
CREATE TYPE visibility AS ENUM ('INTERNAL', 'PASSENGER');
CREATE TYPE publication_status AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE lost_item_status AS ENUM ('PENDING_SORT', 'IN_CUSTODY', 'PUBLISHED', 'PENDING_CLAIM', 'CLAIMED', 'EXPIRED', 'DISPOSED');
CREATE TYPE notification_channel AS ENUM ('EMAIL', 'SMS', 'LINE', 'WEB');
CREATE TYPE notification_status AS ENUM ('QUEUED', 'SENT', 'FAILED', 'CANCELLED');

-- Back-office identities and permissions.  Passenger personal data is stored on a case,
-- so a passenger does not need an account to create or track a case.
CREATE TABLE staff_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  login_name text NOT NULL UNIQUE,
  display_name text NOT NULL,
  email text UNIQUE,
  phone text,
  -- bcrypt / Argon2 hash only; never store a plaintext back-office password.
  password_hash text NOT NULL,
  password_updated_at timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  id smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code text NOT NULL UNIQUE CHECK (code IN ('CUSTOMER_SERVICE', 'SUPERVISOR', 'CONTENT_EDITOR', 'SYSTEM_ADMIN')),
  name text NOT NULL,
  description text
);

CREATE TABLE staff_user_roles (
  staff_user_id uuid NOT NULL REFERENCES staff_users(id),
  role_id smallint NOT NULL REFERENCES roles(id),
  granted_by uuid REFERENCES staff_users(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (staff_user_id, role_id)
);

INSERT INTO roles (code, name, description) VALUES
  ('CUSTOMER_SERVICE', '客服人員', '處理被授權的案件'),
  ('SUPERVISOR', '客服主管', '案件分派、SLA 與督導'),
  ('CONTENT_EDITOR', '內容維護人員', '公告、路線與知識內容；不授予案件個資存取'),
  ('SYSTEM_ADMIN', '系統管理員', '帳號、匯入與系統設定')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE service_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  address text,
  phone text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Versioned source imports preserve the original supplier/version and allow a rollback.
CREATE TABLE data_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_type text NOT NULL CHECK (dataset_type IN ('ROUTE', 'STOP', 'FARE', 'TIMETABLE', 'VEHICLE')),
  source_name text NOT NULL,
  source_version text,
  source_uri text,
  checksum text,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'VALIDATED', 'APPLIED', 'REJECTED', 'ROLLED_BACK')),
  validation_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  imported_by uuid REFERENCES staff_users(id),
  imported_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_code text NOT NULL UNIQUE,
  name text NOT NULL,
  operator_name text NOT NULL DEFAULT '港都客運',
  active boolean NOT NULL DEFAULT true,
  effective_from date,
  effective_to date,
  source_import_id uuid REFERENCES data_imports(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from)
);

CREATE TABLE route_directions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES routes(id),
  direction_code text NOT NULL,
  direction_name text NOT NULL,
  origin_name text,
  destination_name text,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (route_id, direction_code)
);

CREATE TABLE stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stop_code text UNIQUE,
  name text NOT NULL,
  latitude numeric(9,6),
  longitude numeric(9,6),
  address text,
  active boolean NOT NULL DEFAULT true,
  source_import_id uuid REFERENCES data_imports(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)
);

CREATE INDEX stops_name_idx ON stops USING gin (to_tsvector('simple', name));

CREATE TABLE route_stops (
  route_direction_id uuid NOT NULL REFERENCES route_directions(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES stops(id),
  stop_sequence integer NOT NULL CHECK (stop_sequence > 0),
  is_conditional_stop boolean NOT NULL DEFAULT false,
  note text,
  PRIMARY KEY (route_direction_id, stop_sequence),
  UNIQUE (route_direction_id, stop_id)
);

CREATE TABLE vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fleet_no text NOT NULL UNIQUE,
  plate_no text UNIQUE,
  accessible boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  source_import_id uuid REFERENCES data_imports(id)
);

CREATE TABLE fare_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid REFERENCES routes(id),
  fare_type text NOT NULL,
  amount numeric(8,2) NOT NULL CHECK (amount >= 0),
  currency char(3) NOT NULL DEFAULT 'TWD',
  description text,
  effective_from date NOT NULL,
  effective_to date,
  source_import_id uuid REFERENCES data_imports(id),
  CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

CREATE INDEX fare_rules_route_effective_idx ON fare_rules (route_id, effective_from DESC);

-- Binary files belong in object storage.  This table stores metadata and an opaque object key,
-- never a public permanent URL.
CREATE TABLE stored_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key text NOT NULL UNIQUE,
  original_name text NOT NULL,
  content_type text NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size > 0),
  sha256 char(64),
  classification text NOT NULL DEFAULT 'PRIVATE' CHECK (classification IN ('PUBLIC', 'PRIVATE', 'SENSITIVE')),
  uploaded_by_staff_id uuid REFERENCES staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- Content / CMS
CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  category text NOT NULL CHECK (category IN ('TEMPORARY_DIVERSION', 'RECURRING_DIVERSION', 'EVENT', 'SERVICE', 'GENERAL')),
  summary text,
  content text NOT NULL,
  alternative_plan text,
  status publication_status NOT NULL DEFAULT 'DRAFT',
  is_home_pinned boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  effective_from timestamptz,
  effective_to timestamptz,
  created_by uuid REFERENCES staff_users(id),
  reviewed_by uuid REFERENCES staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from)
);

CREATE INDEX announcements_current_idx ON announcements (status, effective_from, effective_to) WHERE status = 'PUBLISHED';

CREATE TABLE announcement_routes (
  announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  route_id uuid NOT NULL REFERENCES routes(id),
  PRIMARY KEY (announcement_id, route_id)
);
CREATE TABLE announcement_stops (
  announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  stop_id uuid NOT NULL REFERENCES stops(id),
  impact_note text,
  PRIMARY KEY (announcement_id, stop_id)
);
CREATE TABLE announcement_files (
  announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES stored_files(id),
  PRIMARY KEY (announcement_id, file_id)
);

CREATE TABLE knowledge_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  title text NOT NULL,
  question text,
  answer_markdown text NOT NULL,
  source_name text,
  source_url text,
  source_updated_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  status publication_status NOT NULL DEFAULT 'DRAFT',
  effective_from timestamptz,
  effective_to timestamptz,
  created_by uuid REFERENCES staff_users(id),
  reviewed_by uuid REFERENCES staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from)
);
CREATE INDEX knowledge_articles_search_idx ON knowledge_articles USING gin (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(question,'') || ' ' || coalesce(answer_markdown,'')));

-- One row is the common lifecycle of every CP/LB/RF/LF case.
CREATE TABLE service_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_no text NOT NULL UNIQUE,
  case_type case_type NOT NULL,
  source case_source NOT NULL,
  status case_status NOT NULL DEFAULT 'RECEIVED',
  priority case_priority NOT NULL DEFAULT 'NORMAL',
  subject text NOT NULL,
  description text NOT NULL,
  passenger_name text NOT NULL,
  passenger_phone text,
  passenger_email text,
  preferred_contact_channel notification_channel,
  route_id uuid REFERENCES routes(id),
  route_direction_id uuid REFERENCES route_directions(id),
  occurred_at timestamptz,
  due_at timestamptz,
  first_replied_at timestamptz,
  closed_at timestamptz,
  assigned_staff_id uuid REFERENCES staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (passenger_phone IS NOT NULL OR passenger_email IS NOT NULL),
  CHECK (closed_at IS NULL OR closed_at >= created_at)
);
CREATE INDEX service_cases_queue_idx ON service_cases (status, priority DESC, due_at, created_at);
CREATE INDEX service_cases_search_idx ON service_cases (case_type, route_id, occurred_at DESC);
CREATE INDEX service_cases_phone_idx ON service_cases (passenger_phone) WHERE passenger_phone IS NOT NULL;

-- CP: public-transport service issue / complaint.
CREATE TABLE case_complaints (
  case_id uuid PRIMARY KEY REFERENCES service_cases(id) ON DELETE CASCADE,
  issue_category text NOT NULL,
  vehicle_id uuid REFERENCES vehicles(id),
  vehicle_no_entered text,
  stop_id uuid REFERENCES stops(id),
  event_location text
);

-- LB: accessible / low-floor boarding request.
CREATE TABLE case_accessibility_requests (
  case_id uuid PRIMARY KEY REFERENCES service_cases(id) ON DELETE CASCADE,
  planned_boarding_at timestamptz NOT NULL,
  boarding_stop_id uuid NOT NULL REFERENCES stops(id),
  alighting_stop_id uuid NOT NULL REFERENCES stops(id),
  mobility_aid_type text,
  ramp_required boolean NOT NULL DEFAULT false,
  companion_count smallint NOT NULL DEFAULT 0 CHECK (companion_count >= 0),
  arrangement_status text NOT NULL DEFAULT 'PENDING' CHECK (arrangement_status IN ('PENDING', 'CONTACTED', 'ARRANGED', 'UNAVAILABLE', 'CANCELLED')),
  arranged_vehicle_id uuid REFERENCES vehicles(id),
  arranged_at timestamptz,
  note text
);

-- RF: ticket-card / fare issue.  Store only the explicitly approved partial identity fields.
CREATE TABLE case_fare_issues (
  case_id uuid PRIMARY KEY REFERENCES service_cases(id) ON DELETE CASCADE,
  issue_category text NOT NULL CHECK (issue_category IN ('DUPLICATE_CHARGE', 'AMOUNT_INCORRECT', 'CARD_READ_FAILED', 'FARE_QUESTION', 'OTHER')),
  card_type text,
  card_visible_number text,
  registered_card boolean,
  identity_last4 char(4) CHECK (identity_last4 IS NULL OR identity_last4 ~ '^[0-9]{4}$'),
  birthdate_last4 char(4) CHECK (birthdate_last4 IS NULL OR birthdate_last4 ~ '^[0-9]{4}$'),
  boarding_stop_id uuid REFERENCES stops(id),
  alighting_stop_id uuid REFERENCES stops(id),
  charged_amount numeric(8,2) CHECK (charged_amount IS NULL OR charged_amount >= 0),
  preliminary_fare_note text,
  CHECK (identity_last4 IS NULL OR length(identity_last4) = 4),
  CHECK (birthdate_last4 IS NULL OR length(birthdate_last4) = 4)
);

-- LF: passenger lost-property report.  Found objects are managed separately below.
CREATE TABLE case_lost_property_reports (
  case_id uuid PRIMARY KEY REFERENCES service_cases(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  item_category text,
  probable_location text,
  distinguishing_features text,
  lost_at timestamptz
);

CREATE TABLE case_files (
  case_id uuid NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES stored_files(id),
  visibility visibility NOT NULL DEFAULT 'INTERNAL',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (case_id, file_id)
);

CREATE TABLE case_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  visibility visibility NOT NULL,
  message text NOT NULL,
  author_staff_id uuid REFERENCES staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((visibility = 'INTERNAL' AND author_staff_id IS NOT NULL) OR visibility = 'PASSENGER')
);
CREATE INDEX case_messages_case_idx ON case_messages (case_id, created_at);

CREATE TABLE case_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES service_cases(id) ON DELETE CASCADE,
  assigned_staff_id uuid REFERENCES staff_users(id),
  assigned_by uuid REFERENCES staff_users(id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  unassigned_at timestamptz,
  note text
);
CREATE INDEX case_assignments_active_idx ON case_assignments (assigned_staff_id, assigned_at DESC) WHERE unassigned_at IS NULL;

-- Lost-and-found public data and claim verification remain explicitly separate.
CREATE TABLE lost_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_category text NOT NULL,
  public_description text NOT NULL,
  internal_features text NOT NULL,
  found_at timestamptz NOT NULL,
  route_id uuid REFERENCES routes(id),
  vehicle_id uuid REFERENCES vehicles(id),
  custody_location_id uuid REFERENCES service_locations(id),
  status lost_item_status NOT NULL DEFAULT 'PENDING_SORT',
  public_at timestamptz,
  custody_expires_on date NOT NULL,
  claimed_at timestamptz,
  linked_report_case_id uuid REFERENCES service_cases(id),
  created_by uuid REFERENCES staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (custody_expires_on >= found_at::date)
);
CREATE INDEX lost_items_public_idx ON lost_items (status, found_at DESC) WHERE status IN ('PUBLISHED', 'PENDING_CLAIM');

CREATE TABLE lost_item_files (
  lost_item_id uuid NOT NULL REFERENCES lost_items(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES stored_files(id),
  is_public boolean NOT NULL DEFAULT false,
  PRIMARY KEY (lost_item_id, file_id)
);

CREATE TABLE lost_item_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id uuid NOT NULL REFERENCES lost_items(id),
  case_id uuid REFERENCES service_cases(id),
  claimant_name text NOT NULL,
  claimant_phone text,
  verification_notes text NOT NULL,
  verified_by uuid REFERENCES staff_users(id),
  verified_at timestamptz,
  result text NOT NULL DEFAULT 'PENDING' CHECK (result IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Notifications and route subscriptions are provider-independent; provider response is retained for troubleshooting.
CREATE TABLE notification_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel notification_channel NOT NULL,
  destination text NOT NULL,
  route_id uuid REFERENCES routes(id),
  enabled boolean NOT NULL DEFAULT true,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel, destination, route_id)
);

CREATE TABLE notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid REFERENCES service_cases(id) ON DELETE CASCADE,
  announcement_id uuid REFERENCES announcements(id) ON DELETE CASCADE,
  channel notification_channel NOT NULL,
  destination text NOT NULL,
  template_code text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status notification_status NOT NULL DEFAULT 'QUEUED',
  provider_message_id text,
  error_message text,
  queued_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  CHECK (case_id IS NOT NULL OR announcement_id IS NOT NULL)
);
CREATE INDEX notification_deliveries_pending_idx ON notification_deliveries (status, queued_at) WHERE status = 'QUEUED';

-- AI stays traceable to its source knowledge and can produce exactly the same service case as a form.
CREATE TABLE ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_hash char(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  handoff_case_id uuid REFERENCES service_cases(id)
);
CREATE INDEX ai_conversations_session_idx ON ai_conversations (session_hash, created_at DESC);

CREATE TABLE ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('USER', 'ASSISTANT', 'SYSTEM', 'TOOL')),
  content text NOT NULL,
  confidence numeric(4,3) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  requires_handoff boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ai_message_knowledge_sources (
  ai_message_id uuid NOT NULL REFERENCES ai_messages(id) ON DELETE CASCADE,
  knowledge_article_id uuid NOT NULL REFERENCES knowledge_articles(id),
  PRIMARY KEY (ai_message_id, knowledge_article_id)
);

-- Audit events must be append-only for ordinary app roles.  Application code logs file reads,
-- authentication and OTP rate-limit events here; the trigger below logs case state changes.
CREATE TABLE audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_staff_id uuid REFERENCES staff_users(id),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  case_id uuid REFERENCES service_cases(id) ON DELETE SET NULL,
  before_data jsonb,
  after_data jsonb,
  request_id uuid,
  ip_address inet,
  user_agent text
);
CREATE INDEX audit_events_entity_idx ON audit_events (entity_type, entity_id, occurred_at DESC);
CREATE INDEX audit_events_case_idx ON audit_events (case_id, occurred_at DESC);

CREATE TABLE case_lookup_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  ip_address inet,
  case_no text,
  contact_hash char(64),
  result text NOT NULL CHECK (result IN ('SUCCESS', 'NOT_FOUND', 'VERIFICATION_FAILED', 'RATE_LIMITED'))
);
CREATE INDEX case_lookup_attempts_rate_idx ON case_lookup_attempts (ip_address, attempted_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION assign_case_number()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  candidate text;
BEGIN
  IF NEW.case_no IS NULL OR NEW.case_no = '' THEN
    candidate := 'GD-' || to_char(CURRENT_DATE, 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    NEW.case_no := candidate;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION audit_case_change()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  change_action text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    change_action := 'CASE_CREATED';
    INSERT INTO audit_events(action, entity_type, entity_id, case_id, after_data)
    VALUES (change_action, 'service_cases', NEW.id, NEW.id, to_jsonb(NEW));
    RETURN NEW;
  END IF;
  IF OLD.status IS DISTINCT FROM NEW.status OR OLD.assigned_staff_id IS DISTINCT FROM NEW.assigned_staff_id THEN
    change_action := CASE WHEN OLD.status IS DISTINCT FROM NEW.status THEN 'CASE_STATUS_CHANGED' ELSE 'CASE_REASSIGNED' END;
    INSERT INTO audit_events(action, entity_type, entity_id, case_id, before_data, after_data)
    VALUES (change_action, 'service_cases', NEW.id, NEW.id, to_jsonb(OLD), to_jsonb(NEW));
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER staff_users_updated_at BEFORE UPDATE ON staff_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER routes_updated_at BEFORE UPDATE ON routes FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER announcements_updated_at BEFORE UPDATE ON announcements FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER knowledge_articles_updated_at BEFORE UPDATE ON knowledge_articles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER service_cases_updated_at BEFORE UPDATE ON service_cases FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER lost_items_updated_at BEFORE UPDATE ON lost_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER service_cases_assign_number BEFORE INSERT ON service_cases FOR EACH ROW EXECUTE FUNCTION assign_case_number();
CREATE TRIGGER service_cases_audit AFTER INSERT OR UPDATE ON service_cases FOR EACH ROW EXECUTE FUNCTION audit_case_change();

-- Public queries must use this view (not lost_items directly); it deliberately excludes internal features.
CREATE VIEW public_lost_items AS
SELECT li.id, li.item_category, li.public_description, li.found_at::date AS found_date,
       sl.name AS custody_location, li.status, li.custody_expires_on
FROM lost_items li
LEFT JOIN service_locations sl ON sl.id = li.custody_location_id
WHERE li.status IN ('PUBLISHED', 'PENDING_CLAIM');

COMMIT;
