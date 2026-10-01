# 03 — Field-level data model

This is the target authoring dictionary. It does not instruct the assistant to run copied Atomic DDL. Generate SQLAlchemy model declarations with column labels/descriptions, then use the `metatables migrations` CLI. Every `source` annotation identifies a mapping, not a requirement to keep the original framework.

**18 tables**, plus the SDK-owned Alembic registry root. No CRM authentication tables.

## workspace
One configured CRM dataset, not an identity tenant or user store.

Physical name example: `mainsequence_crm__workspace`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `name` | `varchar(255)` | no | name |
| `default_currency` | `char(3)` | no | Required configured currency; never inferred from amount. |
| `timezone` | `varchar(100)` | no / "Europe/Vienna" | timezone |
| `configuration` | `jsonb` | no / {} | Versioned task types, contact statuses, sectors and deal categories; no theme or credentials. |
| `configuration_version` | `bigint` | no / 1 | configuration version |
| `mutation_epoch` | `bigint` | no / 0 | CAS fence for all domain writes. |
| `export_fence_job_uid` | `uuid` | yes | export fence job uid |
| `export_fence_expires_at` | `timestamptz` | yes | export fence expires at |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |

**Uniqueness:** primary key only.
**Indexes:** primary/unique indexes.
**Checks:** default_currency matches ^[A-Z]{3}$; mutation_epoch >= 0; configuration_version > 0; export fence owner and expiry are both null or both non-null.

## pipeline
One sales pipeline; v1 creates one default pipeline.

Physical name example: `mainsequence_crm__pipeline`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `name` | `varchar(255)` | no | name |
| `is_default` | `boolean` | no / true | is default |
| `board_version` | `bigint` | no / 1 | board version |

**Uniqueness:** workspace_uid, uid.
**Indexes:** unique partial index (workspace_uid) WHERE is_default.
**Checks:** board_version > 0; version > 0.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

Additional pipeline index: `UNIQUE (workspace_uid) WHERE is_default = true AND archived_at IS NULL`.

## stage
One ordered stage in a workspace pipeline.

Physical name example: `mainsequence_crm__stage`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `pipeline_uid` | `uuid` | no | pipeline uid |
| `key` | `varchar(100)` | no | Stable machine key; label changes do not change identity. |
| `label` | `varchar(255)` | no | label |
| `position` | `integer` | no | position |
| `outcome` | `varchar(10)` | no / "open" | open, won or lost; delayed defaults to open. |
| `is_active` | `boolean` | no / true | is active |

**Uniqueness:** workspace_uid, uid; workspace_uid, pipeline_uid, key; workspace_uid, pipeline_uid, uid.
**Indexes:** (workspace_uid, pipeline_uid, position, uid).
**Checks:** outcome IN (open,won,lost); position >= 0.
Relationship: `(workspace_uid, pipeline_uid)` → `pipeline(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## company
One organization being tracked.

Physical name example: `mainsequence_crm__company`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `owner_uid` | `uuid` | yes | owner uid Source: Company.sales_id → explicit owner map. |
| `name` | `varchar(255)` | no | name Source: Company.name. |
| `sector_key` | `varchar(100)` | yes | sector key Source: Company.sector. |
| `size_category` | `smallint` | yes | size category Source: Company.size. |
| `linkedin_url` | `text` | yes | linkedin url Source: Company.linkedin_url. |
| `website` | `text` | yes | website Source: Company.website. |
| `normalized_domain` | `varchar(255)` | yes | Search/duplicate candidate only; never a unique identity. |
| `phone_number` | `varchar(100)` | yes | phone number Source: Company.phone_number. |
| `address` | `text` | yes | address Source: Company.address. |
| `zipcode` | `varchar(40)` | yes | zipcode Source: Company.zipcode. |
| `city` | `varchar(255)` | yes | city Source: Company.city. |
| `state_abbr` | `varchar(100)` | yes | state abbr Source: Company.state_abbr. |
| `country` | `varchar(255)` | yes | country Source: Company.country. |
| `description` | `text` | yes | description Source: Company.description. |
| `revenue_text` | `text` | yes | revenue text Source: Company.revenue (free text, not a parsed money field). |
| `tax_identifier` | `varchar(255)` | yes | tax identifier Source: Company.tax_identifier. |
| `context_links` | `jsonb` | no / [] | context links Source: Company.context_links. |
| `logo_ref` | `jsonb` | yes | logo ref Source: Company.logo. |
| `source_created_at` | `timestamptz` | yes | source created at Source: Company.created_at. |
| `source_updated_at` | `timestamptz` | yes | source updated at |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, archived_at, name, uid); (workspace_uid, owner_uid); (workspace_uid, normalized_domain).
**Checks:** trim(name) is not empty; size_category is null or in (1,10,50,250,500).
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## contact
One tracked person, with typed email/phone arrays.

Physical name example: `mainsequence_crm__contact`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `owner_uid` | `uuid` | yes | owner uid Source: Contact.sales_id → owner map. |
| `company_uid` | `uuid` | yes | company uid Source: Contact.company_id. |
| `first_name` | `varchar(255)` | yes | first name Source: Contact.first_name. |
| `last_name` | `varchar(255)` | yes | last name Source: Contact.last_name. |
| `title` | `varchar(255)` | yes | title Source: Contact.title. |
| `gender` | `varchar(100)` | yes | gender Source: Contact.gender; preserve source string, optional UI field. |
| `background` | `text` | yes | background Source: Contact.background. |
| `avatar_ref` | `jsonb` | yes | avatar ref Source: Contact.avatar. |
| `linkedin_url` | `text` | yes | linkedin url Source: Contact.linkedin_url. |
| `emails` | `jsonb` | no / [] | emails Source: Contact.email_jsonb or legacy JSON emails. |
| `phones` | `jsonb` | no / [] | phones Source: Contact.phone_jsonb or legacy JSON phones. |
| `first_seen` | `timestamptz` | yes | first seen Source: Contact.first_seen / legacy created_at. |
| `last_seen` | `timestamptz` | yes | last seen Source: Contact.last_seen / legacy updated_at. |
| `has_newsletter` | `boolean` | yes | Preserved source flag, not proof of consent or permission to send mail. Source: Contact.has_newsletter. |
| `status_key` | `varchar(100)` | yes | status key Source: Contact.status. |
| `source_created_at` | `timestamptz` | yes | source created at |
| `source_updated_at` | `timestamptz` | yes | source updated at |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, archived_at, last_seen DESC NULLS LAST, uid); (workspace_uid, company_uid); (workspace_uid, owner_uid); GIN emails/phones only after verifying supported index and search expression.
**Checks:** version > 0; emails and phones are JSON arrays; at least one of first_name, last_name or a usable email is present; invalid legacy rows require mapping rather than invented names.
Relationship: `(workspace_uid, company_uid)` → `company(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## tag
One reusable contact label.

Physical name example: `mainsequence_crm__tag`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `name` | `varchar(100)` | no | name |
| `normalized_name` | `varchar(100)` | no | NFKC + casefold + whitespace normalization for same-workspace uniqueness. |
| `tone` | `varchar(20)` | no / "neutral" | neutral,info,success,warning,danger mapped to SDK tokens. |
| `legacy_color` | `varchar(100)` | yes | Preserved imported color; not injected as authored UI CSS. Source: Tag.color. |

**Uniqueness:** workspace_uid, uid; workspace_uid, normalized_name.
**Indexes:** primary/unique indexes.
**Checks:** trim(name) is not empty.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## contact_tag
One contact-to-tag association.

Physical name example: `mainsequence_crm__contact_tag`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `contact_uid` | `uuid` | no | contact uid |
| `tag_uid` | `uuid` | no | tag uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |

**Uniqueness:** workspace_uid, uid; workspace_uid, contact_uid, tag_uid.
**Indexes:** (workspace_uid, tag_uid, contact_uid).
**Checks:** global workspace, type and nullability rules.
Relationship: `(workspace_uid, contact_uid)` → `contact(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, tag_uid)` → `tag(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## deal
One sales opportunity in one pipeline stage.

Physical name example: `mainsequence_crm__deal`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `owner_uid` | `uuid` | yes | owner uid Source: Deal.sales_id → owner map. |
| `company_uid` | `uuid` | yes | company uid Source: Deal.company_id. |
| `pipeline_uid` | `uuid` | no | pipeline uid |
| `stage_uid` | `uuid` | no | stage uid Source: Deal.stage → explicit stable stage map. |
| `name` | `varchar(255)` | no | name Source: Deal.name. |
| `category_key` | `varchar(100)` | yes | category key Source: Deal.category. |
| `description` | `text` | yes | description Source: Deal.description. |
| `amount` | `numeric(20,4)` | yes | Exact decimal; API uses string. Never parse via float or silently round. Source: Deal.amount bigint / CSV amount. |
| `currency` | `char(3)` | no | Source configured currency or an explicit operator selection. |
| `expected_closing_date` | `date` | yes | expected closing date Source: Deal.expected_closing_date. |
| `position` | `bigint` | no / 0 | position Source: Deal.index remapped into stage ordering. |
| `source_created_at` | `timestamptz` | yes | source created at Source: Deal.created_at. |
| `source_updated_at` | `timestamptz` | yes | source updated at Source: Deal.updated_at. |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, pipeline_uid, stage_uid, archived_at, position, uid); (workspace_uid, company_uid); (workspace_uid, owner_uid, expected_closing_date).
**Checks:** trim(name) is not empty; amount is null or amount >= 0; currency matches ^[A-Z]{3}$; position >= 0.
Relationship: `(workspace_uid, company_uid)` → `company(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, pipeline_uid)` → `pipeline(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, pipeline_uid, stage_uid)` → `stage(workspace_uid, pipeline_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## deal_contact
One deal-to-contact association.

Physical name example: `mainsequence_crm__deal_contact`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `deal_uid` | `uuid` | no | deal uid |
| `contact_uid` | `uuid` | no | contact uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |

**Uniqueness:** workspace_uid, uid; workspace_uid, deal_uid, contact_uid.
**Indexes:** (workspace_uid, contact_uid, deal_uid).
**Checks:** global workspace, type and nullability rules.
Relationship: `(workspace_uid, deal_uid)` → `deal(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, contact_uid)` → `contact(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## note
One note attached to exactly one contact or deal.

Physical name example: `mainsequence_crm__note`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `contact_uid` | `uuid` | yes | contact uid Source: ContactNote.contact_id. |
| `deal_uid` | `uuid` | yes | deal uid Source: DealNote.deal_id. |
| `author_uid` | `uuid` | yes | author uid Source: sales_id → verified author mapping. |
| `source_author_label` | `varchar(255)` | yes | Historic unresolved attribution, rendered as imported source attribution. |
| `text` | `text` | no | text Source: ContactNote.text / DealNote.text. |
| `occurred_at` | `timestamptz` | no | occurred at Source: note.date. |
| `status_key` | `varchar(100)` | yes | status key Source: ContactNote.status. |
| `legacy_type` | `varchar(100)` | yes | legacy type Source: Physical deal_notes.type. |
| `attachment_refs` | `jsonb` | no / [] | attachment refs Source: note.attachments; metadata/links preserved only in v1. |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, contact_uid, occurred_at DESC, uid); (workspace_uid, deal_uid, occurred_at DESC, uid).
**Checks:** exactly one parent UID is non-null; trim(text) is not empty; attachment_refs is JSON array.
Relationship: `(workspace_uid, contact_uid)` → `contact(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid, deal_uid)` → `deal(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## task
One follow-up belonging to a contact.

Physical name example: `mainsequence_crm__task`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `archived_at` | `timestamptz` | yes | Archive marker, not a hard-delete request. |
| `contact_uid` | `uuid` | no | contact uid Source: Task.contact_id. |
| `owner_uid` | `uuid` | yes | owner uid Source: Task.sales_id. |
| `type_key` | `varchar(100)` | no / "none" | type key Source: Task.type. |
| `text` | `text` | no | text Source: Task.text. |
| `due_at` | `timestamptz` | yes | due at Source: Task.due_date. |
| `completed_at` | `timestamptz` | yes | completed at Source: Task.done_date. |
| `completed_by_uid` | `uuid` | yes | Live completing user or explicit mapped historical attribution; do not invent. |
| `source_created_at` | `timestamptz` | yes | source created at |
| `source_updated_at` | `timestamptz` | yes | source updated at |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, contact_uid); (workspace_uid, owner_uid, due_at, uid) WHERE completed_at IS NULL AND archived_at IS NULL.
**Checks:** trim(text) is not empty.
Relationship: `(workspace_uid, contact_uid)` → `contact(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## activity_event
One immutable successful domain mutation or imported-history observation.

Physical name example: `mainsequence_crm__activity_event`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `entity_type` | `varchar(30)` | no | entity type |
| `entity_uid` | `uuid` | no | No FK: original entity identity survives merge/archive. |
| `kind` | `varchar(100)` | no | kind |
| `occurred_at` | `timestamptz` | no | occurred at |
| `recorded_at` | `timestamptz` | no / "server_now" | recorded at |
| `actor_uid` | `uuid` | yes | actor uid |
| `origin` | `varchar(20)` | no | live,import,system; never fabricate historical editing activity. |
| `command_uid` | `uuid` | no | command uid |
| `summary` | `text` | no | summary |
| `changes` | `jsonb` | no / {} | Allowlisted before/after values subject to configured retention; no credentials. |
| `source_attribution` | `jsonb` | yes | source attribution |

**Uniqueness:** workspace_uid, uid; workspace_uid, command_uid, entity_type, entity_uid, kind.
**Indexes:** (workspace_uid, occurred_at DESC, uid); (workspace_uid, entity_type, entity_uid, occurred_at DESC, uid).
**Checks:** origin IN (live,import,system).
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## entity_redirect
One retired public identity pointing to a surviving entity after a merge.

Physical name example: `mainsequence_crm__entity_redirect`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `entity_type` | `varchar(30)` | no | entity type |
| `from_uid` | `uuid` | no | from uid |
| `to_uid` | `uuid` | no | to uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `command_uid` | `uuid` | no | command uid |

**Uniqueness:** workspace_uid, uid; workspace_uid, entity_type, from_uid.
**Indexes:** (workspace_uid, entity_type, to_uid).
**Checks:** from_uid <> to_uid; service rejects cycles and enforces bounded resolution.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## source_connection
One named external CRM/source-account identity, not OAuth credentials.

Physical name example: `mainsequence_crm__source_connection`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `name` | `varchar(255)` | no | name |
| `adapter_id` | `varchar(100)` | no | adapter id |
| `source_account_key` | `varchar(255)` | no | source account key |
| `configuration` | `jsonb` | no / {} | Nonsecret mapping defaults only. |

**Uniqueness:** workspace_uid, uid; workspace_uid, adapter_id, source_account_key.
**Indexes:** primary/unique indexes.
**Checks:** global workspace, type and nullability rules.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## source_identity
One permanent source key mapped to one current target record.

Physical name example: `mainsequence_crm__source_identity`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `source_connection_uid` | `uuid` | no | source connection uid |
| `entity_type` | `varchar(30)` | no | entity type |
| `external_id` | `text` | no | Opaque original ID string; source account/type disambiguate it. |
| `target_uid` | `uuid` | no | Polymorphic target validated by service; merge redirects it. |
| `source_payload_hash` | `char(64)` | no | source payload hash |
| `source_updated_at` | `timestamptz` | yes | source updated at |
| `last_imported_target_version` | `bigint` | yes | last imported target version |
| `last_import_job_uid` | `uuid` | no | last import job uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |

**Uniqueness:** workspace_uid, uid; workspace_uid, source_connection_uid, entity_type, external_id.
**Indexes:** (workspace_uid, entity_type, target_uid).
**Checks:** global workspace, type and nullability rules.
Relationship: `(workspace_uid, source_connection_uid)` → `source_connection(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## transfer_job
One durable import/export execution and its immutable accepted plan.

Physical name example: `mainsequence_crm__transfer_job`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | Stable application record UUID; never an Atomic bigint. |
| `workspace_uid` | `uuid` | no | Trusted CRM workspace scope; part of every relationship. |
| `created_at` | `timestamptz` | no / "server_now" | Creation time in this application; source dates are preserved separately where needed. |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |
| `created_by_uid` | `uuid` | yes | Existing platform user UID, nullable only for preserved historical/system origin. |
| `updated_by_uid` | `uuid` | yes | updated by uid |
| `version` | `bigint` | no / 1 | Optimistic entity version, positive and incremented by each successful edit. |
| `direction` | `varchar(10)` | no | direction |
| `adapter_id` | `varchar(100)` | no | adapter id |
| `source_connection_uid` | `uuid` | yes | source connection uid |
| `initiator_uid` | `uuid` | no | initiator uid |
| `status` | `varchar(30)` | no | status |
| `input_manifest` | `jsonb` | no / {} | input manifest |
| `mapping` | `jsonb` | no / {} | mapping |
| `mapping_revision` | `integer` | no / 1 | mapping revision |
| `plan_hash` | `char(64)` | yes | plan hash |
| `validation_report` | `jsonb` | no / {} | validation report |
| `cancel_requested` | `boolean` | no / false | cancel requested |
| `lease_holder` | `varchar(255)` | yes | lease holder |
| `lease_epoch` | `bigint` | no / 0 | lease epoch |
| `lease_expires_at` | `timestamptz` | yes | lease expires at |
| `error_summary` | `jsonb` | yes | error summary |
| `expires_at` | `timestamptz` | yes | expires at |
| `output_manifest` | `jsonb` | yes | output manifest |

**Uniqueness:** workspace_uid, uid.
**Indexes:** (workspace_uid, status, created_at, uid).
**Checks:** direction IN (import,export); status uses contracts/transfer_states.json.
Relationship: `(workspace_uid, source_connection_uid)` → `source_connection(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## transfer_row
One staged input row or staged export row, with resumable outcome.

Physical name example: `mainsequence_crm__transfer_row`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `job_uid` | `uuid` | no | job uid |
| `entity_type` | `varchar(30)` | no | entity type |
| `ordinal` | `bigint` | no | ordinal |
| `external_id` | `text` | yes | external id |
| `raw_payload` | `jsonb` | no | raw payload |
| `raw_hash` | `char(64)` | no | raw hash |
| `normalized_payload` | `jsonb` | yes | normalized payload |
| `normalized_hash` | `char(64)` | yes | normalized hash |
| `target_uid` | `uuid` | yes | target uid |
| `state` | `varchar(20)` | no | state |
| `decision` | `varchar(20)` | yes | create,update,skip,conflict,blocked |
| `errors` | `jsonb` | no / [] | errors |
| `warnings` | `jsonb` | no / [] | warnings |
| `attempts` | `integer` | no / 0 | attempts |
| `committed_command_uid` | `uuid` | yes | committed command uid |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `updated_at` | `timestamptz` | no / "server_now" | updated at |

**Uniqueness:** workspace_uid, uid; workspace_uid, job_uid, entity_type, ordinal.
**Indexes:** (workspace_uid, job_uid, state, ordinal, uid).
**Checks:** ordinal >= 0; state IN (staged,valid,blocked,committed,skipped,failed).
Relationship: `(workspace_uid, job_uid)` → `transfer_job(workspace_uid, uid)`, ON DELETE RESTRICT.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## command_receipt
One immutable committed command outcome used for safe retries.

Physical name example: `mainsequence_crm__command_receipt`. Primary key: `uid`.

| Column | SQL type | Nullable / default | Meaning / source |
|---|---|---|---|
| `uid` | `uuid` | no | uid |
| `workspace_uid` | `uuid` | no | workspace uid |
| `actor_uid` | `uuid` | no | actor uid |
| `operation_key` | `varchar(255)` | no | operation key |
| `key_hash` | `char(64)` | no | key hash |
| `request_hash` | `char(64)` | no | request hash |
| `http_status` | `smallint` | no | http status |
| `response_json` | `jsonb` | no | response json |
| `created_at` | `timestamptz` | no / "server_now" | created at |
| `expires_at` | `timestamptz` | no | expires at |

**Uniqueness:** workspace_uid, uid; workspace_uid, actor_uid, operation_key, key_hash.
**Indexes:** (expires_at).
**Checks:** http_status >= 200 AND http_status < 300.
Relationship: `(workspace_uid)` → `workspace(uid)`, ON DELETE RESTRICT.

## Projection-only fields
Never store mutable counters copied from Atomic. Contact detail/list computes display_name, company_name, open_task_count and tag summaries from scoped queries. Company computes active contact/deal counts. Board totals are grouped by currency and stage. Counts and list rows must use the same permission and archive predicates.

## Source preservation
Persist every unrecognized source field in transfer raw_payload and warnings. Do not silently add arbitrary source fields to the public API or discard them. Keep original URLs, source author labels and source timestamps as explicitly unverified historical data. A successful migration report states what was preserved as metadata but not operationalized.
