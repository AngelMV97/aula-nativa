# Shared Infrastructure

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Related application | Kuneo |
| Stage | G3-E4-B03 |
| Reference date | 2026-11-29 |
| Scope | Shared Supabase infrastructure |
| Status | Inventoried and partially validated in isolation |

## 2. Purpose

This document defines the infrastructure boundaries between Aula Nativa, Kuneo and the Supabase platform.

Its purpose is to prevent application-specific database changes from unintentionally modifying shared services or affecting the other application.

## 3. Architectural boundaries

Aula Nativa and Kuneo share a Supabase project while maintaining separate application-level data models.

```mermaid
flowchart TD
    A[Aula Nativa] --> P[public application objects]
    K[Kuneo] --> Q[kuneo schema]
    A --> AU[Shared Supabase Auth]
    K --> AU
    A --> ST[Shared Supabase Storage]
    K -. Shared infrastructure dependency .-> ST
    K --> R[Kuneo-facing public RPC wrappers]
    R --> Q
    P --> AU
    Q --> AU
```

The architecture distinguishes:

- Authentication identity.
- Application membership.
- Application authorization.
- Application-owned data.
- Shared platform infrastructure.

These concepts must not be treated as interchangeable.

## 4. Infrastructure ownership classification

| Component | Classification |
|---|---|
| Aula Nativa application tables | Aula Nativa |
| Aula Nativa membership functions | Aula Nativa |
| Aula Nativa application policies | Aula Nativa |
| `kuneo` schema | Kuneo |
| Kuneo-facing public RPC wrappers | Kuneo |
| `auth.users` | Shared platform infrastructure |
| Shared authentication trigger | Shared infrastructure |
| Storage service and storage schemas | Shared platform infrastructure |
| Existing storage policies | Shared infrastructure |
| Database extensions | Shared project dependencies |
| Project-wide roles and settings | Shared platform infrastructure |

The `public` schema contains objects from more than one ownership category.

Schema location alone is insufficient to establish application ownership.

## 5. Shared authentication

### 5.1 Authentication identity

Both applications use Supabase Auth.

A single authentication identity may be associated with Aula Nativa, Kuneo or both applications.

The existence of an authentication identity must not automatically establish membership in either application.

### 5.2 Aula Nativa membership

Aula Nativa uses:

`public.aula_memberships`

This relation establishes explicit application membership and role.

The membership interface includes:

- `public.aula_get_my_membership`
- `public.aula_join_as_student`

Application authorization should distinguish between an authenticated identity and an authorized Aula Nativa member.

Existing baseline policies do not consistently enforce this distinction. The associated observations are documented separately.

### 5.3 Kuneo membership and profile data

Kuneo maintains its own application-specific profile and learning data within the `kuneo` schema.

A Kuneo profile must not implicitly establish Aula Nativa membership.

Likewise, Aula Nativa membership must not implicitly create Kuneo application data.

### 5.4 Shared authentication handler

The inventoried shared authentication components are:

| Component | Definition |
|---|---|
| Function | `public.handle_new_user()` |
| Trigger | `on_auth_user_created` |
| Trigger relation | `auth.users` |
| Trigger timing | AFTER INSERT |
| Function security mode | SECURITY INVOKER |

The reconstructed handler returns the newly created authentication record without automatically provisioning application-specific profiles or memberships.

This neutral behavior prevents automatic cross-application enrollment through the shared authentication trigger.

The handler and trigger are maintained outside the Aula Nativa application migrations.

### 5.5 Identity deletion

The inventory identified:

- 12 foreign keys from Aula Nativa application tables to `auth.users`.
- 13 foreign keys from Kuneo application tables to `auth.users`.

These relationships use cascading deletion.

Deleting a shared authentication identity can therefore affect both applications.

Application-specific account removal must not automatically be implemented as deletion of the shared authentication identity.

A separate identity lifecycle and account deletion strategy is required.

## 6. Shared storage

### 6.1 Bucket inventory

| Bucket | Visibility | Inventory object count |
|---|---|---:|
| `course-materials` | Public | 203 |
| `materials` | Private | 33 |

These counts describe the inventory reference state.

The operational ownership and dependencies of all existing storage objects have not been fully established.

### 6.2 Storage authorization

Storage access depends on multiple configuration layers:

- Bucket visibility.
- Storage service behavior.
- Row Level Security policies.
- Database privileges.
- Application-level authorization.
- Object ownership and application-specific access rules.

Bucket visibility alone is insufficient to establish effective access protection.

The reconstructed baseline preserves four existing storage policies.

The policy definitions are maintained in:

`supabase/shared-infrastructure/02_shared_storage_policies.sql`

The baseline storage configuration has known authorization deficiencies and must not be considered suitable for unrestricted production use.

### 6.3 Storage ownership boundaries

Before changing existing storage policies or bucket configuration, the following must be established:

- Which application creates and consumes the relevant objects.
- Whether the objects are intentionally public.
- Whether authenticated access is application-specific.
- Whether access depends on ownership, learning groups or another authorization relationship.
- Whether a proposed change could affect Kuneo.

The `course-materials` bucket must not be assumed to belong exclusively to Aula Nativa.

### 6.4 Object lifecycle

Storage objects should be created and removed through supported Storage service operations.

Direct deletion of storage metadata is not equivalent to deletion of the underlying stored object.

Application-specific deletion procedures must preserve consistency between material metadata, embeddings and stored files.

## 7. Shared database extensions

The database extensions are project-level dependencies.

Changes to extension versions or installation schemas may affect more than one application.

The inventoried pgvector installation is:

- Version: 0.8.0.
- Schema: `public`.

The isolated Aula Nativa validation environment used pgvector 0.8.2.

This local adaptation does not authorize an extension upgrade or schema relocation in the shared remote project.

Extension changes require separate compatibility assessment.

## 8. Shared infrastructure files

```text
supabase/shared-infrastructure/
├── 00_preflight.sql
├── 01_shared_auth.sql
├── 02_shared_storage_policies.sql
└── README.md
```

| File | Responsibility |
|---|---|
| `00_preflight.sql` | Inspect shared infrastructure prerequisites |
| `01_shared_auth.sql` | Reconstruct the shared authentication handler and trigger |
| `02_shared_storage_policies.sql` | Reconstruct the inventoried storage policies |
| `README.md` | Describe shared infrastructure reconstruction requirements |

These files are intentionally separated from `supabase/migrations/`.

They must not be treated as automatically applicable Aula Nativa migrations.

Bucket creation was performed separately through Supabase Studio during isolated validation.

## 9. Isolated validation scope

The isolated environment reproduced:

- Supabase authentication infrastructure.
- The neutral shared authentication handler.
- The shared authentication trigger.
- Two storage buckets.
- Four storage policies.
- The Aula Nativa application baseline.

The isolated environment intentionally excluded:

- The `kuneo` application schema.
- Kuneo application data.
- Kuneo-facing public RPC wrappers.
- Existing remote storage objects.
- Real user identities.

Synthetic identities were used to represent application membership and non-membership scenarios.

The identity representing a Kuneo-only user was an authentication-level test fixture. It was not a complete reconstruction of a Kuneo account.

Consequently, the completed validation does not establish full Kuneo compatibility.

## 10. Shared infrastructure change requirements

A proposed change affecting shared infrastructure should include:

1. Identification of the affected objects.
2. Classification of their ownership.
3. Analysis of Aula Nativa dependencies.
4. Analysis of Kuneo dependencies.
5. An isolated validation plan.
6. Application-specific regression tests.
7. A deployment and recovery strategy.
8. Explicit authorization before remote application.

Changes affecting shared Auth, Storage, extensions, database roles or project settings must receive additional review.

## 11. Outstanding considerations

The following areas require further work:

- Complete storage ownership classification.
- Application-specific storage authorization.
- Consistent membership-based database authorization.
- Shared identity deletion and retention procedures.
- Kuneo regression testing.
- Extension compatibility assessment.
- Future controlled interoperability between applications.

Future interoperability must be implemented through explicit authorization and data-sharing contracts rather than implicit access to another application's data.

## 12. Related documentation

- [Database inventory](DATABASE_INVENTORY.md)
- [Database baseline](DATABASE_BASELINE.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Migration strategy](MIGRATION_STRATEGY.md)