# Material Authorization

## 1. Document information

| Field | Value |
|---|---|
| Project | Aula Nativa |
| Stage | G3-F2 |
| Ownership | AULA |
| Last updated | 2026-12-02 |
| Implementation status | LOCALLY VALIDATED |
| Remote deployment | PENDING |
| Production readiness | NOT READY |

## 2. Purpose

This document establishes the material authorization contract and records the incremental database security remediation implemented during G3-F2.

Material authorization extends the application identity and role foundations established during G3-F1.

The contract applies to material metadata, educational relationships, document access, processing operations and retrieval-augmented generation (RAG).

The implemented G3-F2 scope covers database metadata authorization and material-group integrity. Storage and privileged backend authorization remain subject to subsequent remediation.

## 3. Ownership model

The authoritative material owner is identified by `materials.owner_id`.

The historical `teacher_id` attribute is retained temporarily for application compatibility.

New client-created materials must satisfy the following attribution requirements:

| Owner membership | owner_id | teacher_id |
|---|---|---|
| Student | Current identity | NULL |
| Teacher | Current identity | Current identity |
| External identity | Creation denied | Not applicable |

Material ownership must not be inferred from authentication metadata, historical profile roles or teacher attribution.

Direct clients cannot modify material ownership after creation.

Privileged backend operations must independently enforce the ownership contract.

## 4. Visibility model

Four material visibility levels are supported.

| Visibility | Authorized audience |
|---|---|
| private | Active material owner |
| grade | Owner and related students with a matching academic grade |
| group | Owner and students belonging to explicitly associated learning groups |
| community | Active Aula Nativa members |

Private visibility remains the default.

Community visibility does not represent anonymous or public Internet access.

An authenticated identity without an Aula Nativa membership cannot access materials through the application authorization contract.

All non-owner access requires an active teacher membership for the material owner.

## 5. Publication eligibility

| Visibility | Student | Teacher |
|---|---|---|
| private | Allowed | Allowed |
| grade | Denied | Allowed |
| group | Denied | Allowed |
| community | Denied | Allowed |

Student publication beyond private visibility is deferred until appropriate moderation, privacy and intellectual property safeguards are established.

Publication eligibility does not establish ownership or authorize arbitrary material modifications.

## 6. Material authorization contract

| ID | Requirement |
|---|---|
| MAT-01 | Material access requires a valid Aula Nativa membership. |
| MAT-02 | Material ownership is determined by owner_id. |
| MAT-03 | Direct clients cannot reassign material ownership. |
| MAT-04 | Private visibility is the default. |
| MAT-05 | Publication eligibility depends on authoritative application membership. |
| MAT-06 | Grade visibility requires a matching student grade and an explicit educational relationship with the material owner. |
| MAT-07 | Group visibility requires explicit material-group association and student group membership. |
| MAT-08 | Associated materials and learning groups must belong to the same owner. |
| MAT-09 | Community visibility is restricted to active Aula Nativa members. |
| MAT-10 | Backend material operations and RAG retrieval must enforce equivalent authorization requirements. |
| MAT-11 | Storage access must enforce equivalent material authorization requirements. |
| MAT-12 | Material authorization is independent of processing availability. |
| MAT-13 | Membership revocation removes access without automatically deleting educational resources. |
| MAT-14 | Authorization must not depend on authentication metadata or historical profile roles. |
| MAT-15 | Future authorized ownership transfer must preserve educational continuity without bypassing authorization boundaries. |

MAT-10, MAT-11 and MAT-15 are not fully implemented by G3-F2.

## 7. Educational relationships

### 7.1 Grade visibility

Non-owner grade access requires:

- An active student membership.
- An active teacher membership for the material owner.
- A student academic record with a matching grade.
- Membership in at least one learning group owned by the material owner.

Grade equality alone does not establish authorization.

The existing academic grade range of 3 through 11 is preserved.

A material with grade visibility must specify an academic grade.

Other visibility levels may use a NULL grade.

### 7.2 Group visibility

Non-owner group access requires:

- An active student membership.
- An active teacher membership for the material owner.
- An explicit material-group association.
- Membership in the associated learning group.
- Matching material and learning group ownership.

Group visibility does not require matching academic grades.

A group-visible material without group associations remains accessible only to its authorized owner.

### 7.3 Community visibility

Community materials may be accessed by active Aula Nativa students and teachers.

An educational relationship or matching academic grade is not required.

Community visibility does not grant direct access to internal embedding or group association tables.

## 8. Authorization functions

| Function | Execution context | Responsibility |
|---|---|---|
| aula_can_publish_material(text) | SECURITY INVOKER | Role-based publication eligibility |
| aula_can_manage_material(uuid) | SECURITY DEFINER | Active membership and ownership |
| aula_can_read_material(uuid) | SECURITY DEFINER | Membership, ownership and visibility authorization |

All three functions are STABLE, owned by postgres and configured with an empty search_path.

Execution is granted explicitly to authenticated and service_role.

Anonymous and PUBLIC execution privileges are removed.

The functions use the current authenticated identity rather than accepting an arbitrary requester identifier.

A service-role operation without an authenticated user identity does not automatically satisfy these authorization helpers.

## 9. Material row-level security

Four authenticated material policies replace the historical policies.

| Operation | Authorization boundary |
|---|---|
| SELECT | Active ownership or authorized shared access |
| INSERT | Active membership, current ownership, publication eligibility and valid teacher attribution |
| UPDATE | Existing ownership, active membership, authorized publication and protected attributes |
| DELETE | Active membership and ownership |

Owner read authorization is evaluated directly against the candidate row.

Shared read authorization delegates to `aula_can_read_material(uuid)`.

This distinction supports INSERT RETURNING without requiring the newly inserted row to be visible to a secondary query within the same statement.

The database policies do not automatically protect service-role operations.

## 10. Material integrity

### 10.1 Ownership and filename uniqueness

The historical uniqueness constraint based on teacher_id and file_name is replaced with uniqueness based on owner_id and file_name.

Different owners may register materials with the same filename.

Historical ownership conflicts and duplicate non-NULL filenames must be resolved explicitly before deployment.

The migration does not silently rewrite conflicting records.

### 10.2 Protected attributes

Direct client updates cannot modify:

- id
- owner_id
- teacher_id
- status
- storage_path
- file_path
- uploaded_at

Client-created materials must initially have processing status and a NULL file_path.

Authorized owners may modify permitted metadata, including filename, subject, grade and visibility.

The initial storage_path, identifier and upload timestamp remain provisionally client-supplied.

Storage reference validation and trusted upload workflows remain outstanding.

### 10.3 Processing availability

Material authorization does not depend on processing status.

An authorized user may read material metadata while processing is pending or unsuccessful.

RAG retrieval must additionally require trusted processing availability and authorized document fragments.

Privileged processing operations remain responsible for establishing valid processing state.

## 11. Material-group integrity

New or modified material-group associations require:

- Existing material and learning group records.
- Matching ownership.
- Group visibility.
- Active teacher membership for the owner.

Material and group ownership transfers are blocked while relevant material-group associations exist.

Changing material visibility away from group removes existing material-group associations.

Returning to group visibility does not automatically restore previous associations.

Membership revocation preserves existing associations while disabling access through the authorization contract.

Recovery of the relevant teacher membership may restore access according to current educational relationships.

## 12. Privilege management

Direct authenticated access to materials is restricted to SELECT, INSERT, UPDATE and DELETE.

Anonymous relation privileges are removed.

TRUNCATE, REFERENCES, TRIGGER and MAINTAIN are not granted to direct authenticated clients.

The material-specific privilege reduction is implemented during G3-F2 rather than deferred entirely to G3-F4.

Internal membership, embedding, learning group and material-group association relations remain inaccessible through direct client relation privileges.

Service-role privileges are preserved.

Global default privileges and unrelated relation privileges remain outside the implemented scope.

## 13. Membership lifecycle and educational continuity

Membership removal revokes material authorization without automatically deleting material records or educational associations.

This behavior supports temporary suspension and subsequent authorized membership recovery.

Permanent departure and educational continuity require a future controlled transfer workflow.

MAT-15 remains deferred.

Direct ownership reassignment is not an acceptable substitute for an authorized transfer process.

Future institutional ownership may require an extended ownership model.

## 14. Application dependency observations

| ID | Observation | Status |
|---|---|---|
| MAT-OBS01 | Historical unrestricted authenticated material reads | LOCALLY MITIGATED |
| MAT-OBS02 | Historical material writes based on teacher_id | LOCALLY MITIGATED |
| MAT-OBS03 | Incomplete material visibility enforcement | LOCALLY MITIGATED |
| MAT-OBS04 | Filename uniqueness based on historical teacher attribution | LOCALLY MITIGATED |
| MAT-OBS05 | Missing direct client ownership reassignment protection | LOCALLY MITIGATED |
| MAT-OBS06 | Privileged material endpoints require equivalent authorization | OPEN |
| MAT-OBS07 | Assistant RAG retrieval requires authorized material selection | OPEN |
| MAT-OBS08 | Practice generation requires authorized material retrieval | OPEN |
| MAT-OBS09 | Upload workflow may leave orphaned Storage objects | PARTIALLY MITIGATED |
| MAT-OBS10 | Signed URL creation and document access require Storage authorization | PARTIALLY MITIGATED |
| MAT-OBS11 | Client-controlled material processing status | LOCALLY MITIGATED |
| MAT-OBS12 | Historical foreign key and ownership lifecycle requirements | OPEN |
| MAT-OBS13 | Educational continuity after permanent teacher departure | DEFERRED |
| MAT-OBS14 | Student enrollment grade range differs from the intended Aula grade range | OPEN |

Local mitigation does not establish remote remediation.

## 15. Incremental migrations

| Migration | Responsibility |
|---|---|
| 20261202000100_aula_material_authorization_helpers.sql | Material authorization functions |
| 20261202000200_aula_material_ownership_visibility.sql | Ownership, visibility, RLS and material-specific privileges |
| 20261202000300_aula_material_group_integrity.sql | Association validation, ownership guards and visibility cleanup |
| 20261202000400_aula_material_read_policy_consistency.sql | Candidate-row owner authorization during INSERT RETURNING |

All four migrations were applied successfully to the isolated validation database.

The historical baseline and G3-F1 migration files remain the preceding migration sequence.

## 16. Validation evidence

| Validation block | Result |
|---|---|
| F2-C authorization helpers | 16/16 PASS |
| F2-D structural validation | 10/10 PASS |
| E01 effective material reads | 8/8 PASS |
| E02 material writes | 8/8 PASS |
| E03 protected attributes and constraints | 7/7 PASS |
| E04 material-group integrity | 7/7 PASS |
| E05 membership lifecycle | 5/5 PASS |
| E06 preservation and restoration | 5/5 PASS |
| Combined result | 66/66 PASS |

Auxiliary assertions and diagnostic executions are excluded from the combined scenario count.

## 17. Corrective migration observation

The initial material SELECT policy delegated all read authorization to aula_can_read_material(uuid).

During the integrated regression, an authorized student INSERT RETURNING operation failed with SQLSTATE 42501.

A targeted diagnostic established that:

- Student membership and private publication eligibility were valid.
- INSERT without RETURNING succeeded.
- INSERT with RETURNING failed.
- A subsequent read of the inserted material succeeded.
- Diagnostic fixture restoration succeeded.

The observed behavior was consistent with statement snapshot visibility during secondary material lookup.

The corrective migration introduced direct candidate-row owner authorization while preserving shared authorization through the existing helper.

The original integrated regression was rerun without weakening its acceptance criteria.

All 40 integrated regression scenarios passed.

## 18. Scope and validation limitations

G3-F2 does not establish:

- Remote database remediation.
- Complete privileged backend endpoint authorization.
- Complete Storage confidentiality or upload integrity.
- Authorized RAG and practice retrieval.
- Trusted processing status transitions for privileged operations.
- Complete relation-level or default privilege remediation.
- Concurrent association integrity across independent database connections.
- Complete ownership transfer or account deletion lifecycle.
- Complete mobile or web application compatibility.
- Functional Kuneo regression.
- Supabase CLI migration lifecycle or remote migration history reconciliation.

The validation environment contains synthetic application identities rather than a complete Kuneo installation.

No Storage policy, shared Auth or Kuneo schema changes are introduced by the four G3-F2 migrations.

## 19. Implementation status

G3-F2 establishes and validates the local database material metadata authorization foundation.

G3-F3 subsequently established local material Storage
reference integrity and object authorization.

The adapted G3-F2 integrated regression completed
40/40 scenarios successfully under the new Storage
reference requirements.

See [Storage authorization](STORAGE_AUTHORIZATION.md)
for the subsequent implementation and validation evidence.

Production release remains blocked by remote deployment,
privileged backend authorization, authorized material
retrieval, application compatibility, privilege management
and trusted data integrity requirements.

Remote deployment requires explicit authorization, compatibility review, migration history reconciliation and post-deployment verification.

## 20. Related documentation

- [Database authorization](DATABASE_AUTHORIZATION.md)
- [Database security findings](DATABASE_SECURITY_FINDINGS.md)
- [Database validation](DATABASE_VALIDATION.md)
- [Database inventory](DATABASE_INVENTORY.md)
- [Database baseline](DATABASE_BASELINE.md)
- [Shared infrastructure](SHARED_INFRASTRUCTURE.md)
- [Migration strategy](MIGRATION_STRATEGY.md)
- [Storage authorization](STORAGE_AUTHORIZATION.md)